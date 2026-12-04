import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig, loadEnv, Plugin} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

function emitVersionJsonPlugin(meta: {
  version: string;
  commit: string;
  repo: string;
}): Plugin {
  let outDir = 'dist';
  return {
    name: 'emit-version-json',
    configResolved(config) {
      outDir = config.build.outDir;
    },
    writeBundle() {
      const payload = {
        version: meta.version,
        commit: meta.commit,
        repo: meta.repo,
        builtAt: new Date().toISOString(),
        apkUrl: meta.repo
          ? `https://github.com/${meta.repo}/releases/download/latest/geosigma-latest.apk`
          : '',
      };
      const targetPath = path.resolve(outDir, 'version.json');
      fs.mkdirSync(path.dirname(targetPath), {recursive: true});
      fs.writeFileSync(targetPath, JSON.stringify(payload, null, 2), 'utf8');
    },
  };
}

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, '.', '');
  const appVersion = process.env.VITE_APP_VERSION || env.VITE_APP_VERSION || '1.0.0';
  const appCommit = process.env.VITE_APP_COMMIT || env.VITE_APP_COMMIT || '';
  const githubRepo = process.env.VITE_GITHUB_REPO || env.VITE_GITHUB_REPO || '';

  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [
          'icon.svg',
          'icon.png',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
        ],
        manifest: {
          id: './',
          name: 'GeoSigma - Global Tectonic Monitor',
          short_name: 'GeoSigma',
          description:
            'Global Tectonic Activity Monitor providing real-time seismic insights and risk assessment.',
          theme_color: '#050911',
          background_color: '#050911',
          display: 'standalone',
          start_url: './',
          scope: './',
          icons: [
            {
              src: 'pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: 'pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: 'pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
          globIgnores: ['**/version.json'],
          runtimeCaching: [
            {
              urlPattern: /\/version\.json(\?.*)?$/i,
              handler: 'NetworkOnly',
            },
          ],
        },
        devOptions: {
          enabled: true,
          type: 'module',
        },
      }),
      emitVersionJsonPlugin({
        version: appVersion,
        commit: appCommit,
        repo: githubRepo,
      }),
    ],
    define: {
      'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY),
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
    },
  };
});
