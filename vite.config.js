import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { APP_NAME } from './src/config.js'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'app-name-in-html',
      transformIndexHtml: (html) => html.replaceAll('__APP_NAME__', APP_NAME),
    },
  ],
})
