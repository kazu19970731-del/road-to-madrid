import { globSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const publicDir = fileURLToPath(new URL('public/', import.meta.url))
const artFiles = globSync('assets/{events,backgrounds}/*.webp', { cwd: publicDir })

export default defineConfig({
  plugins: [react()],
  define: { __RTM_ART_FILES__: JSON.stringify(artFiles.map(file => '/' + file.replaceAll('\\', '/'))) },
})
