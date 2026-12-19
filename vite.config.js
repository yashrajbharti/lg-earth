import { defineConfig } from 'vite';
import { resolve } from 'path';
import { createLgWebRigController } from './server/lgwebHandler.mjs';

/**
 * Vite plugin mounting the LGWeb Drop-In Liquid Galaxy HTTP REST API + WebSocket
 * receiver right onto the dev server (`npm run dev`), so incoming `curl`/Flutter/AI
 * calls to `/api/lg-connection/*` work immediately with zero proxy hops!
 */
function lgwebRigDevPlugin() {
  return {
    name: 'lgweb-rig-api',
    configureServer(server) {
      const rig = createLgWebRigController();
      server.middlewares.use((req, res, next) => {
        rig
          .handleHttp(req, res)
          .then((handled) => {
            if (!handled) next();
          })
          .catch(next);
      });
      if (server.httpServer) {
        rig.attachWebSocket(server.httpServer, '/lgws');
      }
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [lgwebRigDevPlugin()],
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        rig: resolve(__dirname, 'rig.html'),
      },
    },
  },
  server: {
    port: 5173,
    strictPort: false,
    allowedHosts: ['.ngrok-free.app', '.ngrok-free.dev', '.ngrok.io'],
  },
});
