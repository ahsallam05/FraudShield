import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      // Only proxy real API paths; a plain '/api' prefix also swallowed the
      // frontend '/api-docs' route.
      '^/api(/|$)': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
    },
  },
})
