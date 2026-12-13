import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  base: '/AFEDREZ/',
  plugins: [react()],
  build: { target: 'es2020' },
})
