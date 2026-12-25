import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const file = new URL('../conflict-view-backend/src/main/resources/catalog.json', import.meta.url)
const proxy = { '/api': { target: 'http://127.0.0.1:8091' } }

export default defineConfig({
  plugins: [react()],
  define: { __CATALOG__: readFileSync(file, 'utf8') },
  server: { port: 5180, strictPort: true, proxy },
  preview: { port: 4180, strictPort: true, proxy },
  build: {
    rollupOptions: {
      output: {
        manualChunks: { geography: ['d3-geo', 'world-atlas/countries-110m.json', 'topojson-client'] },
      },
    },
  },
})
