import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  for (const [k, v] of Object.entries(env)) {
    if (process.env[k] === undefined) process.env[k] = v;
  }

  return {
    plugins: [
      react(),
      {
        name: 'worship-dev-push-api',
        apply: 'serve',
        configureServer(server) {
          server.middlewares.use('/api/send-push', async (req, res) => {
            const freshEnv = loadEnv(mode, process.cwd(), '');
            for (const [k, v] of Object.entries(freshEnv)) {
              if (!process.env[k]) process.env[k] = v;
            }

            let rawBody = '';
            if (req.method === 'POST') {
              await new Promise<void>((resolve, reject) => {
                req.on('data', (chunk) => {
                  rawBody += chunk;
                });
                req.on('end', () => resolve());
                req.on('error', reject);
              });
            }

            const vercelReq = Object.assign(req, {
              body: rawBody || undefined,
            });
            const vercelRes = Object.assign(res, {
              status(code: number) {
                res.statusCode = code;
                return vercelRes;
              },
              json(payload: unknown) {
                if (!res.getHeader('Content-Type')) {
                  res.setHeader('Content-Type', 'application/json; charset=utf-8');
                }
                res.end(JSON.stringify(payload));
                return vercelRes;
              },
            });

            const mod = await server.ssrLoadModule('/api/send-push.ts');
            await mod.default(vercelReq, vercelRes);
          });
        },
      },
      {
        name: 'worship-offline',
        apply: 'build',
        writeBundle({ dir = 'dist' }, bundle) {
          // Include Vite's hashed chunks and app artwork, excluding preview screenshots.
          const files = [
            ...Object.keys(bundle).filter(file => file === 'index.html' || file.startsWith('assets/')),
            'manifest.json', 'apple-touch-icon.png', 'pwa-192x192.png', 'pwa-512x512.png',
            ...readdirSync(join(dir, 'images')).map(file => 'images/' + file),
          ].sort();
          const worker = readFileSync('public/sw.js', 'utf8');
          const hash = createHash('sha256').update(worker);
          for (const file of files) hash.update(file).update(readFileSync(join(dir, file)));
          const manifest = { version: hash.digest('hex').slice(0, 16), urls: files.map(file => '/' + file) };
          writeFileSync(join(dir, 'sw.js'), `self.offlineBuild = ${JSON.stringify(manifest)};\n${worker}`);
        },
      },
    ],
    server: {
      port: 5173,
      host: true,
    },
  };
});
