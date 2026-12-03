import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// base './' permite hospedar o build em qualquer subpasta (ex.: GitHub Pages)
export default defineConfig({
  base: './',
  plugins: [react()],
})
