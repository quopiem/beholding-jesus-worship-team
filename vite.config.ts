import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export default defineConfig({
  plugins: [react(), {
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
  }],
  server: {
    port: 5173,
    host: true,
  },
});
