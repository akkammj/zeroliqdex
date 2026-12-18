import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    host: '172.17.0.1',
    port: 5173,
    allowedHosts: ['.trycloudflare.com', 'zeroliqdex.com'],
  },
})
