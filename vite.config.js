import path from 'node:path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// In production Vercel runs the files in /api as serverless functions.
// While developing, this plugin runs the very same files inside the Vite dev server,
// so `npm run dev` behaves like the deployed site and the key never reaches the browser.
function devApi(mode) {
  const here = process.cwd();
  // Reads .env in this folder; also the parent folder, which is where the key lived before this project was split out.
  for (const dir of [here, path.resolve(here, '..')]) {
    for (const [k, v] of Object.entries(loadEnv(mode, dir, ['GEMINI_']))) if (!(k in process.env)) process.env[k] = v;
  }
  return {
    name: 'provisio-dev-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const route = /^\/api\/([a-z-]+)(?:\?.*)?$/.exec(req.url || '');
        if (!route) return next();
        res.status = (code) => { res.statusCode = code; return res; };
        res.json = (data) => { res.setHeader('content-type', 'application/json; charset=utf-8'); res.end(JSON.stringify(data)); };
        try {
          const chunks = [];
          for await (const c of req) chunks.push(c);
          const raw = Buffer.concat(chunks).toString('utf8');
          if (String(req.headers['content-type']).startsWith('application/json')) { try { req.body = raw ? JSON.parse(raw) : {}; } catch { req.body = undefined; } }
          const mod = await server.ssrLoadModule(`/api/${route[1]}.js`).catch(() => null);
          if (!mod?.default) return res.status(404).json({ error: 'Not found.' });
          await mod.default(req, res);
        } catch (e) {
          console.error(e);
          if (!res.writableEnded) res.status(500).json({ error: 'Something went wrong.' });
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => ({ plugins: [react(), devApi(mode)] }));
