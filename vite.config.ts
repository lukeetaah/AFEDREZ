import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '')
  return {
    // Vercel serves the app from `/`. GitHub Pages can opt into the repository
    // subpath with `VITE_BASE_PATH=/AFEDREZ/` in its build command.
    base: env.VITE_BASE_PATH ?? '/',
    plugins: [react()],
    build: { target: 'es2020' },
  }
})
