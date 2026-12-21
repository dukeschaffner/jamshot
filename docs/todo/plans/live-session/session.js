const $ = selector => document.querySelector(selector);
const tracks = {};
const mixes = {};
const events = [];
const queue = ['haze', 'tide', 'blue'];
const following = new Set();
const votes = new Set();
const layers = ids => ids.map(id => ({id, gain: 80, mute: false, solo: false}));
const copy = mix => mix.map(layer => ({...layer}));
const item = id => tracks[id] || mixes[id];
const audible = mix => mix.filter(l => l.gain && !l.mute && (!mix.some(m => m.solo) || l.solo));
const esc = value => value.replaceAll('&', '&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');

function track(id, title, artist, kind, parent, variant = 0) {
  const mix = [...(parent ? copy(tracks[parent].mix) : []), ...layers([id])];
  tracks[id] = {id, title, artist, kind, parent, mix};
  audio.register(id, synth(kind, variant));
}
track('gtr', 'Sunset guitar', 'kai', 'Guitar');
track('drum', 'Pocket drums', 'mal', 'Drums', 'gtr');
track('bass', 'Warm bass', 'noa', 'Bass', 'drum');
track('keys', 'Velvet keys', 'june', 'Keys', 'bass');
track('lead', 'Slide guitar', 'eli', 'Guitar', 'gtr', 1);
track('pad', 'Cloud chords', 'liv', 'Keys', 'gtr', 1);
track('bounce', 'Disco drums', 'sam', 'Drums', 'pad', 1);
track('synth', 'Neon lead', 'ari', 'Synth', 'drum', 1);
track('sub', 'Rolling bass', 'mal', 'Bass', 'lead', 1);
track('air', 'Airwaves', 'june', 'Synth');
function saved(id, title, artist, ids, score) {
  mixes[id] = {id, title, artist, mix: layers(ids), score};
}
saved('haze', 'Golden hour', 'ari', ['pad','drum','bass','lead'], 24);
saved('blue', 'Blue Sunday', 'sam', ['gtr','synth','sub'], 12);
saved('tide', 'High tide', 'liv', ['keys','bounce','sub'], 18);
saved('slow', 'Slow burn', 'eli', ['pad','lead'], 7);
let live = 'keys', mode = 'session', origin = live, mine = copy(item(live).mix);
let preview = null, activeTab = 'Collabs', branch = 'gtr', category = 'All', social = 'Activity';
let undoMix, lastVolume = .62, toastTimer;
const current = () => mode === 'mine' ? mine : item(selection()).mix;
const listening = () => preview ? preview.mix : current();
const clock = t => `0:${String(Math.floor(t)).padStart(2,'0')}`;
const button = (action, content, cls = 'circle', label = '', id = '') =>
  `<button type="button" class="${cls}" data-act="${action}" data-id="${id}" ${label ? `aria-label="${esc(label)}"` : ''}>${content}</button>`;
const bio = id => button('profile', face(id, 24) + names[id], 'person row', '', id);
const actions = {};

function message(text, undo = false) {
  clearTimeout(toastTimer);
  $('#toast').innerHTML = esc(text) + (undo ? button('undo', 'Undo', 'text') : '');
  toastTimer = setTimeout(() => $('#toast').replaceChildren(), 4500);
}
function modal(heading, html) {
  const d = $('#dialog');
  d.innerHTML = `<div class="row"><h2 class="grow" id="heading">${esc(heading)}</h2>${button('close', icon('x'), 'circle', 'Close')}</div>${html}`;
  if (!d.open) d.showModal();
}
actions.close = () => $('#dialog').close();
actions.help = () => modal('How to join in', `
  <p><b>${views[view].label}</b> · ${views[view].guide}</p>
  <p><b>My mix</b> is your private copy. Change a layer, adjust its level or use M to mute and S to solo. Switching views keeps your edits.</p>
  <p><b>Explore</b> branches by clicking a collab name. Play previews without changing your mix. Use + to add just the new layer.</p>
  <p><b>Collab</b> adds your own part. ${mixAction()} shares your selection without recording anything.</p>
  <p class="muted">Offline demo · All people and activity are simulated. Reload to reset.</p>`);
actions.share = () => modal('Share session', `<p>Pacific Afterglow · ${view === 'session' ? 'Created' : 'Hosted'} by Kai Rivers</p>
  <input readonly aria-label="Local demo link" value="${esc(location.href)}">
  <p class="muted">Local preview only. This link works where the prototype files are available.</p>
  ${button('copy', 'Copy link', 'pill green')}`);
actions.copy = async () => {
  $('#dialog input').select();
  try { await navigator.clipboard.writeText(location.href); actions.close(); message('Local link copied'); }
  catch { $('#dialog p.muted').textContent = 'Press ⌘C or Ctrl+C to copy the selected link.'; }
};
actions.profile = id => {
  const parts = [...Object.values(tracks), ...Object.values(mixes)].filter(t => t.artist === id);
  modal(names[id], `<div class="row profile">${face(id, 64)}<div class="grow">@${names[id].toLowerCase().replace(' ','')}</div>
    ${id === 'me' ? '' : button('follow', following.has(id) ? 'Following' : 'Follow', 'pill green', '', id)}</div>
    <h3>In this session</h3>${parts.map(t => `<div class="row choice">${previewButton(t.id)}<strong>${esc(t.title)}</strong><span class="muted">${t.kind || 'Mix'}</span></div>`).join('') || '<p>No published mixes or collabs yet.</p>'}`);
};
actions.follow = id => {
  if (following.has(id)) following.delete(id); else following.add(id);
  actions.profile(id);
};
actions.panel = panel => {
  $('.workspace').dataset.panel = panel;
  $('#mobile').innerHTML = [['listen','Player'], ['browse','Explore'], ['activity','Activity']].map(([id,name]) =>
    button('panel', name, id === panel ? 'selected' : '', '', id)).join('');
  drawDock();
};

function drawDeck() {
  const personal = mode === 'mine';
  const source = item(selection());
  const mix = current();
  const enabled = audible(mix);
  $('#deck').innerHTML = `
    <div class="row bar">
      <div class="grow"><h2>${personal ? 'My mix' : 'Now playing'}</h2>
        ${!personal && (!isLive() || mixes[source.id]) ? `<small class="playing-name">${esc(source.title)} · ${names[source.artist]}</small>` : ''}
      </div>
      <div class="switch row">
        ${button('mode', icon(views[view].icon,16)+views[view].label, personal ? '' : 'on', '', 'session')}
        ${button('mode', icon('mix',16)+'My mix', personal ? 'on' : '', '', 'mine')}
      </div>
    </div>
    <div class="tracks ${personal ? 'editing' : ''}">
      ${mix.map(l => {
        const t = tracks[l.id];
        return `<div class="stem ${enabled.includes(l) ? '' : 'quiet'}" style="--part:${shapes[t.kind]}">
          ${button('profile', face(t.artist, 40) + `<span><b>${esc(t.title)}</b><small>${names[t.artist]}</small></span>`, 'credit', `View ${names[t.artist]}`, t.artist)}
          <div class="wave">${audio.wave(t.id)}${audio.wave(t.id)}
            <input type="range" min="0" max="${duration}" step=".01" class="seek" aria-label="Seek loop on ${esc(t.title)}"></div>
          ${personal ? `<div class="tools row">
            ${button('mute', 'M', l.mute ? 'lit' : '', `Mute ${t.title}`, t.id)}
            ${button('solo', 'S', l.solo ? 'lit' : '', `Solo ${t.title}`, t.id)}
            <input type="range" class="gain" data-id="${t.id}" min="0" max="120" value="${l.gain}" aria-label="${esc(t.title)} gain">
            ${button('swap', icon('swap',16),'',`Swap ${t.title}`,t.id)}
            ${button('remove', icon('x',16),'',`Remove ${t.title}`,t.id)}</div>`
            : button('part', icon('more',22), 'circle', `${t.title} options`, t.id)}
        </div>`;
      }).join('')}
      ${mix.length ? '<span class="cursor"></span>' : ''}
    </div>
    ${personal ? `<div class="row editbar">${button('swap', icon('plus',16)+'Add layer','text')}
      <div class="grow"></div>${button('reset', icon('undo',15)+'Restore original', 'text')}</div>` : ''}
    <div class="row transport">
      ${button('play', '', 'play', 'Play loop')}
      <div class="row time"><b class="elapsed"></b> / 0:20 ${icon('loop',16)}</div>
      <div class="row volume">${button('sound',icon(audio.volume ? 'volume':'silent'), 'circle','Toggle sound')}
        <input type="range" aria-label="Master volume" id="volume" value="${audio.volume*100}" min="0" max="100"></div>
      <div class="grow"></div>
      ${personal ? button('submit',icon('share',16)+mixAction(),'pill green') : button('load',icon('mix',16)+'Edit mix','pill','',source.id)}
      ${button('studio',icon('mic',17)+'Collab','pill pink')}
    </div>`;
  $('#deck .play').disabled = !mix.length;
  $('#deck [data-act=studio]').disabled = !enabled.length;
  if (personal) $('#deck [data-act=submit]').disabled = !enabled.length;
  transport();
}
function transport() {
  const playing = audio.playing && !preview;
  const btn = $('#deck .play');
  btn.innerHTML = icon(playing ? 'pause':'play', 21);
  btn.setAttribute('aria-label', playing ? 'Pause loop':'Play loop');
  drawDock();
  updateClock();
}
function updateClock() {
  const pos = preview ? preview.position : audio.time();
  $('#deck').style.setProperty('--progress', `${pos/duration*100}%`);
  $('#deck').style.setProperty('--progress-num', pos/duration);
  $('.elapsed').textContent = clock(pos);
  document.querySelectorAll('.seek').forEach(el => el.value = pos);
}
function drawDock() {
  $('#dock').innerHTML = preview ?
    `<div class="row audition">${button('stop',icon('stop'),'play','End preview')}<div class="grow"><small>Previewing ${preview.single ? 'layer' : 'mix'}</small><b>${esc(item(preview.id).title)}</b></div>
    ${button('stop','Return','pill')}</div>` :
    `<div class="mobile mini row">${button('play', icon(audio.playing ? 'pause':'play'),'play','Play or pause')}
      <b class="grow">${mode === 'mine' ? `My mix · ${mine.length} layers` : views[view].label}</b>
      ${button('panel','Open player','pill','','listen')}</div>`;
}
function endPreview() {
  if (!preview) return;
  const { resumed, position } = preview;
  preview = null;
  audio.pause();
  audio.seek(current(), position);
  if (resumed) audio.play(current());
}
actions.stop = () => { endPreview(); draw(); };
actions.play = () => {
  const wasPreview = !!preview;
  endPreview();
  if (!current().length) { draw(); return message('Add a layer first'); }
  if (audio.playing && !wasPreview) audio.pause(); else audio.play(current());
  if (wasPreview) draw(); else transport();
};
actions.sound = () => {
  if (audio.volume) { lastVolume = audio.volume; audio.volume = 0; }
  else audio.volume = lastVolume;
  drawDeck();
};
actions.mode = next => {
  endPreview();
  mode = next;
  audio.sync(current());
  draw();
};
function changeMix(next, newOrigin = origin) {
  endPreview();
  undoMix = {mine: copy(mine), origin, mode};
  mine = next;
  origin = newOrigin;
  mode = 'mine';
  if (!mine.length) audio.pause();
  audio.sync(mine);
  draw();
  message(mine.length ? 'My mix updated' : 'All layers removed', true);
}
// The session tab is read-only. Explicitly opening another mix is different from
// resuming the user's private workspace through the My mix tab.
let pendingMix;
function openCopy(next, source) {
  const original = JSON.stringify(item(origin).mix);
  if (JSON.stringify(mine) !== original && JSON.stringify(mine) !== JSON.stringify(next)) {
    pendingMix = {next, source};
    modal('Replace My mix?', `<p>Your personal mix has edits. Replace it with this selection or keep working on your current mix?</p>
      <div class="row end">${button('keep','Keep my mix','pill')}${button('replace','Replace mix','pill green')}</div>`);
    return;
  }
  changeMix(next, source);
  showPlayer();
}
function showPlayer() {
  actions.panel('listen');
  $('#deck').scrollIntoView({block:'nearest'});
}
actions.keep = () => { actions.close(); actions.mode('mine'); showPlayer(); };
actions.replace = () => { actions.close(); changeMix(pendingMix.next, pendingMix.source); showPlayer(); };
actions.undo = () => {
  endPreview();
  ({mine, origin, mode} = undoMix);
  audio.sync(current());
  $('#toast').replaceChildren();
  draw();
};
actions.remove = id => changeMix(mine.filter(l => l.id !== id));
actions.reset = () => changeMix(copy(item(origin).mix));
for (const key of ['mute','solo']) {
  actions[key] = id => {
    endPreview();
    const layer = mine.find(l => l.id === id);
    layer[key] = !layer[key];
    audio.sync(mine);
    draw();
  };
}
actions.part = id => modal(tracks[id].title, `
  <div class="row profile">${bio(tracks[id].artist)}</div>
  ${button('single',icon('headphones')+'Preview just this layer','option','',id)}
  ${button('swap',icon('swap')+'Swap in My mix','option','',id)}
  ${button('without',icon('x')+'Copy mix without this layer','option','',id)}
  ${button('branch',icon('branch')+'Explore collabs','option','',id)}`);
actions.without = id => { actions.close(); openCopy(copy(current().filter(l => l.id !== id)), selection()); };
let replacing;
actions.swap = id => {
  replacing = id;
  const base = id ? current() : mine;
  modal(id ? `Swap ${tracks[id].title}` : 'Add a layer', `
    <p>${id && mode === 'session' ? 'This opens a copy of the selection in My mix.' : 'Choose a contribution from anywhere in the session.'}</p>
    ${Object.values(tracks).filter(t => !base.some(l => l.id === t.id)).map(t =>
      button('choose', `${face(t.artist)}<span class="grow">${esc(t.title)}<small>${names[t.artist]}</small></span>${icon(id ? 'swap' : 'plus')}`, 'option','',t.id)
    ).join('') || '<p>Every layer is already in your mix.</p>'}`);
};
actions.choose = id => {
  actions.close();
  if (!replacing) return actions.add(id);
  const next = copy(current()).map(l => l.id === replacing ? layers([id])[0] : l);
  if (mode === 'session') openCopy(next, selection());
  else changeMix(next);
};
document.addEventListener('click', e => {
  const btn = e.target.closest('button[data-act]');
  if (btn) actions[btn.dataset.act](btn.dataset.id);
  if (e.target === $('#dialog') && !e.target.closest('button')) {
    const box = e.target.getBoundingClientRect();
    if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) actions.close();
  }
});
document.addEventListener('input', e => {
  const el = e.target;
  if (el.id === 'volume') {
    audio.volume = el.value / 100;
    $('[data-act=sound]').innerHTML = icon(audio.volume ? 'volume':'silent');
  } else if (el.matches('.gain')) {
    mine.find(l => l.id === el.dataset.id).gain = +el.value;
    audio.sync(listening());
  } else if (el.matches('.seek')) {
    if (preview) preview.position = +el.value;
    else audio.seek(current(), +el.value);
    updateClock();
  }
});
document.addEventListener('change', e => { if (e.target.matches('.gain')) drawDeck(); });
function draw() { drawHeader(); drawDeck(); drawExplore(); drawFeed(); }
window.addEventListener('DOMContentLoaded', () => {
  $('#share').innerHTML = icon('share',17)+'Share';
  $('#user').innerHTML = face('me', 36);
  $('[data-act=help]').innerHTML = icon('help',21);
  $('#specs').innerHTML = `${icon('beat')}96 BPM<i></i>${icon('note')}F minor<i></i>4/4<i></i>${icon('loop')}8 bars`;
  $('#lens').innerHTML = icon('search',16);
  switchView();
  setInterval(() => { if (audio.playing) updateClock(); }, 50);
});
