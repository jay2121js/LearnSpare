import { defineConfig, loadEnv } from 'vite'
import { cwd } from 'node:process'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { visualizer } from 'rollup-plugin-visualizer'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, cwd(), 'VITE_')
  const target = (env.VITE_BACKEND_URI || 'http://localhost:8080').replace(/\/+$/, '')
  return {
    plugins: [
      react(),
      tailwindcss(),
      mode === 'analyze' && visualizer({
        filename: 'reports/stats.html',
        open: false,
        gzipSize: true,
        brotliSize: true,
      }),
    ],
    server: {
      port: 3000,
      strictPort: true,
      // The browser uses a single origin for sign-in, session checks and course requests.
      proxy: {
        '/api/': {
          target,
          changeOrigin: true,
          rewrite: path => path.slice('/api'.length),
        },
      },
    },
    build: { outDir: 'dist' },
  }
})
