import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ mode }) => {
  const emitSourcemaps = mode === 'development'
  const host = '0.0.0.0'
  const port = parseInt(process.env.PORT || '8443')

  return {
    base: './',
    build: {
      sourcemap: emitSourcemaps ? 'inline' : false,
      minify: !emitSourcemaps,
    },
    plugins: [react(), tailwindcss()],
    server: {
      host,
      port,
      strictPort: true,
    },
    preview: {
      host,
      port,
    },
  }
})
