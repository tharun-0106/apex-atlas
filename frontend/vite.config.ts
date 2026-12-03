import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// In development, /api requests are proxied to the FastAPI backend.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '')
  return {
    // Sub-path hosting such as GitHub Pages (/apex-atlas/) sets VITE_BASE
    base: env.VITE_BASE || '/',
    plugins: [react()],
    server: {
      port: 5173,
      proxy: {
        '/api': {
          target: env.VITE_BACKEND_URL || 'http://localhost:8000',
          changeOrigin: true,
        },
      },
    },
  }
})
