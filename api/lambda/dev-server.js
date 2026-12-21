

import '@sterio/dev-env/config';
import honoApp from './src/hono-api.js';
import expressApp from './src/express-api.js';
import { serve } from '@hono/node-server'

const PORT = Number(process.env.PORT || 5001);
const AUTH_PORT = Number(process.env.AUTH_PORT || 5002);


serve({
  fetch: honoApp.fetch,
  port: AUTH_PORT,
});

expressApp.listen(PORT, () => {
  console.log(`Express server running on port ${PORT} (auth on ${AUTH_PORT})`);
});


// Handle graceful shutdown
process.on('SIGINT', () => {
  console.log('\n🛑 Shutting down server...');
  server.close(() => {
    console.log('✅ Server closed');
    process.exit(0);
  });
});

process.on('SIGTERM', () => {
  console.log('\n🛑 Shutting down server...');
  server.close(() => {
    console.log('✅ Server closed');
    process.exit(0);
  });
});
