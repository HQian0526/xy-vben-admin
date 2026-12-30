import { defineConfig } from '@vben/vite-config';

import ElementPlus from 'unplugin-element-plus/vite';

const buildId = `${Date.now()}`;

function versionFilePlugin() {
  const body = JSON.stringify({ version: buildId });
  return {
    name: 'xy-version-file',
    configureServer(server: { middlewares: { use: (fn: any) => void } }) {
      server.middlewares.use((req: any, res: any, next: () => void) => {
        if (!String(req.url || '').startsWith('/version.json')) {
          next();
          return;
        }
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.end(body);
      });
    },
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'version.json',
        source: body,
      });
    },
  };
}

export default defineConfig(async () => {
  return {
    application: {},
    vite: {
      plugins: [
        ElementPlus({
          format: 'esm',
        }),
        versionFilePlugin(),
      ],
      server: {
        proxy: {
          '/api': {
            changeOrigin: true,
            rewrite: (path) => path.replace(/^\/api/, ''),
            // mock代理目标地址
            target: 'http://localhost:8080/api',
            // target: 'https://api.gzstarfly.com/api',
            ws: true,
          },
        },
      },
    },
  };
});
