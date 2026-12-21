import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';

// The page may only talk to GitHub (and RightFile's own site for the catalog). Added on build only: Vite's dev server needs inline scripts.
const CSP = ["default-src 'self'", "connect-src 'self' https://api.github.com https://rightfile.achuth.co.in ipc: http://ipc.localhost",
  "img-src 'self' data: https://avatars.githubusercontent.com https://camo.githubusercontent.com https://raw.githubusercontent.com https://user-images.githubusercontent.com https://private-user-images.githubusercontent.com https://objects.githubusercontent.com https://github-production-user-asset-6210df.s3.amazonaws.com https://github.com",
  "font-src 'self'", "script-src 'self'", "style-src 'self'", "base-uri 'none'"].join('; ');
const csp = (): Plugin => ({ name: 'csp', apply: 'build',
  transformIndexHtml: html => html.replace('<meta charset="utf-8">', `<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="${CSP}">`) });

export default defineConfig({
  base: './', // the same files run on Pages and inside the Tauri apps
  plugins: [react(), tailwindcss(), csp()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  build: { outDir: 'dist', emptyOutDir: true },
  clearScreen: false,
});
