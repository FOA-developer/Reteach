import { cpSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { APP_NAME } from './src/config.js'

export default defineConfig(({ mode }) => ({
  define: { __PRACTICE_AI__: JSON.stringify(mode === 'practice') },
  plugins: [
    react(),
    tailwindcss(),
    { name: 'app-name-in-html', transformIndexHtml: (html) => html.replaceAll('__APP_NAME__', APP_NAME) },
    {
      // Fonts and decoders the PDF viewer loads when a page needs them.
      name: 'pdf-assets',
      config() { for (const dir of ['cmaps', 'standard_fonts', 'wasm', 'iccs']) cpSync(`node_modules/pdfjs-dist/${dir}`, `public/pdfjs/${dir}`, { recursive: true }) },
    },
    {
      name: 'local-api',
      apply: 'serve',
      async configureServer(server) {
        await import('./server/env.js')
        if (mode === 'practice') process.env.FAKE_AI = '1'
        const { handleApi } = await import('./server/api.js')
        server.middlewares.use((req, res, next) => (req.url.startsWith('/api/') ? void handleApi(req, res) : next()))
      },
    },
  ],
}))
