import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': { target: 'http://localhost:5090', changeOrigin: true },
      '/avatars': { target: 'http://localhost:5090', changeOrigin: true },
      '/proofs':  { target: 'http://localhost:5090', changeOrigin: true }
    }
  }
})
