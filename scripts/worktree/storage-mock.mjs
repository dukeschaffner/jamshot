#!/usr/bin/env node
/**
 * Minimal S3-compatible object store for worktree testing (stands in for Cloudflare R2).
 *
 *   node scripts/worktree/storage-mock.mjs --port 6004 --dir <worktree>/.wt/storage [--public-path /cdn-cgi/local/r2/public]
 *
 * Supports the subset of the S3 API the app uses with path-style addressing
 * (the AWS SDK uses path-style automatically for an IP endpoint such as http://127.0.0.1:PORT):
 * PutObject (incl. aws-chunked bodies and presigned browser PUTs), GetObject/HeadObject with Range,
 * CopyObject, DeleteObject, DeleteObjects, ListObjectsV2.
 * Public reads: GET <public-path>/<key> serves objects from --bucket (default sterio-wt), mirroring R2_PUBLIC_URL.
 * Signatures are not verified: this server only listens on 127.0.0.1.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const args = Object.fromEntries(
  process.argv.slice(2).reduce((pairs, arg, i, all) => {
    if (arg.startsWith('--')) pairs.push([arg.slice(2), all[i + 1]]);
    return pairs;
  }, [])
);

const PORT = Number(args.port);
const DATA_DIR = path.resolve(args.dir || '.wt/storage');
const PUBLIC_PATH = (args['public-path'] || '/cdn-cgi/local/r2/public').replace(/\/$/, '');
const PUBLIC_BUCKET = args.bucket || 'sterio-wt';
const OBJECTS_DIR = path.join(DATA_DIR, 'objects');
const META_DIR = path.join(DATA_DIR, 'meta');

if (!PORT) {
  console.error('--port is required');
  process.exit(1);
}

const CONTENT_TYPES = {
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.m4a': 'audio/mp4',
  '.ogg': 'audio/ogg',
  '.flac': 'audio/flac',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.mp4': 'video/mp4',
  '.mov': 'video/quicktime',
};

function xmlEscape(value) {
  return String(value).replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c]);
}

function objectPaths(bucket, key) {
  const file = path.resolve(OBJECTS_DIR, bucket, key);
  const meta = path.resolve(META_DIR, bucket, `${key}.json`);
  if (!file.startsWith(path.join(OBJECTS_DIR, bucket) + path.sep) || !meta.startsWith(META_DIR + path.sep)) {
    throw Object.assign(new Error('Invalid key'), { status: 400, code: 'InvalidArgument' });
  }
  return { file, meta };
}

function readMeta(bucket, key) {
  const { file, meta } = objectPaths(bucket, key);
  if (!fs.existsSync(file)) return null;
  const stat = fs.statSync(file);
  const stored = fs.existsSync(meta) ? JSON.parse(fs.readFileSync(meta, 'utf8')) : {};
  return {
    file,
    size: stat.size,
    lastModified: stat.mtime,
    etag: stored.etag || `"${crypto.createHash('md5').update(fs.readFileSync(file)).digest('hex')}"`,
    contentType: stored.contentType || CONTENT_TYPES[path.extname(key).toLowerCase()] || 'application/octet-stream',
    userMetadata: stored.userMetadata || {},
  };
}

function writeObject(bucket, key, body, { contentType, userMetadata }) {
  const { file, meta } = objectPaths(bucket, key);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.mkdirSync(path.dirname(meta), { recursive: true });
  fs.writeFileSync(file, body);
  const etag = `"${crypto.createHash('md5').update(body).digest('hex')}"`;
  const typeFromKey = CONTENT_TYPES[path.extname(key).toLowerCase()];
  const resolvedType = !contentType || contentType.endsWith('/*') ? typeFromKey || 'application/octet-stream' : contentType;
  fs.writeFileSync(meta, JSON.stringify({ etag, contentType: resolvedType, userMetadata }));
  return etag;
}

function deleteObject(bucket, key) {
  const { file, meta } = objectPaths(bucket, key);
  fs.rmSync(file, { force: true });
  fs.rmSync(meta, { force: true });
}

function listKeys(bucket) {
  const root = path.join(OBJECTS_DIR, bucket);
  if (!fs.existsSync(root)) return [];
  const keys = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else keys.push(path.relative(root, full).split(path.sep).join('/'));
    }
  };
  walk(root);
  return keys.sort();
}

/** Decode an aws-chunked body: <hex>[;ext]\r\n<data>\r\n ... 0[;ext]\r\n[trailers]\r\n\r\n */
function decodeAwsChunked(buffer) {
  const parts = [];
  let offset = 0;
  while (offset < buffer.length) {
    const lineEnd = buffer.indexOf('\r\n', offset);
    if (lineEnd === -1) break;
    const size = parseInt(buffer.subarray(offset, lineEnd).toString('latin1').split(';')[0], 16);
    if (!Number.isFinite(size) || size === 0) break;
    const start = lineEnd + 2;
    parts.push(buffer.subarray(start, start + size));
    offset = start + size + 2;
  }
  return Buffer.concat(parts);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function setCors(req, res) {
  res.setHeader('Access-Control-Allow-Origin', req.headers.origin || '*');
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, PUT, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', req.headers['access-control-request-headers'] || '*');
  res.setHeader('Access-Control-Expose-Headers', 'ETag, Content-Length, Content-Range, Accept-Ranges');
  res.setHeader('Access-Control-Max-Age', '600');
}

function sendXml(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/xml' });
  res.end(`<?xml version="1.0" encoding="UTF-8"?>\n${body}`);
}

function sendError(res, status, code, message, key) {
  sendXml(
    res,
    status,
    `<Error><Code>${code}</Code><Message>${xmlEscape(message)}</Message>${key ? `<Key>${xmlEscape(key)}</Key>` : ''}</Error>`
  );
}

function serveObject(req, res, bucket, key) {
  const meta = readMeta(bucket, key);
  if (!meta) {
    if (req.method === 'HEAD') {
      res.writeHead(404);
      res.end();
    } else {
      sendError(res, 404, 'NoSuchKey', 'The specified key does not exist.', key);
    }
    return;
  }

  const headers = {
    'Content-Type': meta.contentType,
    ETag: meta.etag,
    'Last-Modified': meta.lastModified.toUTCString(),
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'no-cache',
  };
  for (const [name, value] of Object.entries(meta.userMetadata)) {
    headers[`x-amz-meta-${name}`] = value;
  }

  let start = 0;
  let end = meta.size - 1;
  let status = 200;
  const range = req.headers.range?.match(/^bytes=(\d*)-(\d*)$/);
  if (range && meta.size > 0) {
    if (range[1] === '') {
      start = Math.max(0, meta.size - Number(range[2]));
    } else {
      start = Number(range[1]);
      if (range[2] !== '') end = Math.min(end, Number(range[2]));
    }
    if (start > end || start >= meta.size) {
      res.writeHead(416, { 'Content-Range': `bytes */${meta.size}` });
      res.end();
      return;
    }
    status = 206;
    headers['Content-Range'] = `bytes ${start}-${end}/${meta.size}`;
  }
  headers['Content-Length'] = meta.size === 0 ? 0 : end - start + 1;
  res.writeHead(status, headers);
  if (req.method === 'HEAD' || meta.size === 0) {
    res.end();
    return;
  }
  fs.createReadStream(meta.file, { start, end }).pipe(res);
}

async function handlePut(req, res, bucket, key) {
  const copySource = req.headers['x-amz-copy-source'];
  if (copySource) {
    const decoded = decodeURIComponent(String(copySource).split('?')[0]).replace(/^\//, '');
    const [sourceBucket, ...rest] = decoded.split('/');
    const sourceKey = rest.join('/');
    const source = readMeta(sourceBucket, sourceKey);
    if (!source) {
      sendError(res, 404, 'NoSuchKey', 'The specified copy source does not exist.', sourceKey);
      return;
    }
    const etag = writeObject(bucket, key, fs.readFileSync(source.file), {
      contentType: source.contentType,
      userMetadata: source.userMetadata,
    });
    sendXml(
      res,
      200,
      `<CopyObjectResult><LastModified>${new Date().toISOString()}</LastModified><ETag>${xmlEscape(etag)}</ETag></CopyObjectResult>`
    );
    return;
  }

  let body = await readBody(req);
  const sha = String(req.headers['x-amz-content-sha256'] || '');
  const encoding = String(req.headers['content-encoding'] || '');
  if (sha.startsWith('STREAMING-') || encoding.includes('aws-chunked')) {
    body = decodeAwsChunked(body);
  }
  const userMetadata = {};
  for (const [name, value] of Object.entries(req.headers)) {
    if (name.startsWith('x-amz-meta-')) userMetadata[name.slice('x-amz-meta-'.length)] = value;
  }
  const etag = writeObject(bucket, key, body, { contentType: req.headers['content-type'], userMetadata });
  res.writeHead(200, { ETag: etag });
  res.end();
}

async function handleDeleteObjects(req, res, bucket) {
  const xml = (await readBody(req)).toString('utf8');
  const keys = [...xml.matchAll(/<Key>([\s\S]*?)<\/Key>/g)].map((match) =>
    match[1].replace(/&lt;|&gt;|&amp;|&apos;|&quot;/g, (e) => ({ '&lt;': '<', '&gt;': '>', '&amp;': '&', '&apos;': "'", '&quot;': '"' })[e])
  );
  for (const key of keys) deleteObject(bucket, key);
  const quiet = /<Quiet>true<\/Quiet>/i.test(xml);
  const deleted = quiet ? '' : keys.map((key) => `<Deleted><Key>${xmlEscape(key)}</Key></Deleted>`).join('');
  sendXml(res, 200, `<DeleteResult>${deleted}</DeleteResult>`);
}

function handleList(res, bucket, query) {
  const prefix = query.get('prefix') || '';
  const maxKeys = Math.min(Number(query.get('max-keys') || 1000), 1000);
  const startIndex = Number(query.get('continuation-token') || 0);
  const matching = listKeys(bucket).filter((key) => key.startsWith(prefix));
  const page = matching.slice(startIndex, startIndex + maxKeys);
  const truncated = startIndex + maxKeys < matching.length;
  const contents = page
    .map((key) => {
      const meta = readMeta(bucket, key);
      return `<Contents><Key>${xmlEscape(key)}</Key><LastModified>${meta.lastModified.toISOString()}</LastModified><ETag>${xmlEscape(meta.etag)}</ETag><Size>${meta.size}</Size><StorageClass>STANDARD</StorageClass></Contents>`;
    })
    .join('');
  sendXml(
    res,
    200,
    `<ListBucketResult><Name>${xmlEscape(bucket)}</Name><Prefix>${xmlEscape(prefix)}</Prefix><KeyCount>${page.length}</KeyCount><MaxKeys>${maxKeys}</MaxKeys><IsTruncated>${truncated}</IsTruncated>${
      truncated ? `<NextContinuationToken>${startIndex + maxKeys}</NextContinuationToken>` : ''
    }${contents}</ListBucketResult>`
  );
}

const server = http.createServer(async (req, res) => {
  setCors(req, res);
  try {
    const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
    const pathname = decodeURIComponent(url.pathname);

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }
    if (pathname === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, dir: DATA_DIR, objects: listKeys(PUBLIC_BUCKET).length }));
      return;
    }
    if (pathname.startsWith(`${PUBLIC_PATH}/`)) {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        sendError(res, 405, 'MethodNotAllowed', 'Public URLs are read-only.');
        return;
      }
      serveObject(req, res, PUBLIC_BUCKET, pathname.slice(PUBLIC_PATH.length + 1));
      return;
    }

    const [, bucket, ...keyParts] = pathname.split('/');
    const key = keyParts.join('/');
    if (!bucket) {
      sendError(res, 400, 'InvalidBucketName', 'Path-style bucket required.');
      return;
    }

    if (!key) {
      if (req.method === 'GET' && url.searchParams.get('list-type') === '2') {
        handleList(res, bucket, url.searchParams);
      } else if (req.method === 'POST' && url.searchParams.has('delete')) {
        await handleDeleteObjects(req, res, bucket);
      } else if (req.method === 'HEAD' || req.method === 'PUT') {
        res.writeHead(200);
        res.end();
      } else {
        sendError(res, 501, 'NotImplemented', `${req.method} on bucket is not supported by the mock.`);
      }
      return;
    }

    switch (req.method) {
      case 'GET':
      case 'HEAD':
        serveObject(req, res, bucket, key);
        return;
      case 'PUT':
        await handlePut(req, res, bucket, key);
        return;
      case 'DELETE':
        deleteObject(bucket, key);
        res.writeHead(204);
        res.end();
        return;
      default:
        sendError(res, 501, 'NotImplemented', `${req.method} is not supported by the mock.`);
    }
  } catch (err) {
    sendError(res, err.status || 500, err.code || 'InternalError', err.message);
  }
});

fs.mkdirSync(OBJECTS_DIR, { recursive: true });
fs.mkdirSync(META_DIR, { recursive: true });
server.listen(PORT, '127.0.0.1', () => {
  console.log(`[storage-mock] listening on http://127.0.0.1:${PORT} (data: ${DATA_DIR}, public: ${PUBLIC_PATH} -> ${PUBLIC_BUCKET})`);
});
