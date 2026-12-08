import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'cloudflare-pages-functions-dev',
        apply: 'serve',
        configureServer(server) {
          server.middlewares.use('/api/generate', async (req, res, next) => {
            if (req.method !== 'POST') {
              next();
              return;
            }
            try {
              const chunks: Buffer[] = [];
              for await (const chunk of req) {
                chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
              }
              const rawBody = Buffer.concat(chunks);
              const origin = `http://${req.headers.host || 'localhost:3000'}`;
              const headers = new Headers();
              for (const [key, value] of Object.entries(req.headers)) {
                if (typeof value === 'string') {
                  headers.set(key, value);
                } else if (Array.isArray(value)) {
                  for (const item of value) {
                    headers.append(key, item);
                  }
                }
              }

              const webRequest = new Request(new URL('/api/generate', origin), {
                method: 'POST',
                headers,
                body: rawBody,
              });

              const mod = await server.ssrLoadModule('/functions/api/generate.ts');
              const webResponse: Response = await mod.onRequestPost({
                request: webRequest,
                functionPath: '/api/generate',
                waitUntil: () => {},
                passThroughOnException: () => {},
                next: async () => new Response('Not Found', { status: 404 }),
                env: {},
                params: {},
                data: {},
              });

              res.statusCode = webResponse.status;
              webResponse.headers.forEach((value, key) => {
                res.setHeader(key, value);
              });
              const arrayBuffer = await webResponse.arrayBuffer();
              res.end(Buffer.from(arrayBuffer));
            } catch (err) {
              next(err);
            }
          });
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
