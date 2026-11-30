import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const knowledgeToken = env.VITE_KNOWLEDGE_API_TOKEN

  return {
    plugins: [
      tailwindcss(),
      react(),
    ],
    server: {
      port: 5173,
      proxy: {
        '/api/v1': {
          target: 'http://127.0.0.1:8000',
          changeOrigin: true,
        },
        '/api': {
          target: 'http://127.0.0.1:8001',
          changeOrigin: true,
          ...(knowledgeToken
            ? { headers: { 'x-knowledge-token': knowledgeToken } }
            : {}),
        },
      },
    },
  }
})
