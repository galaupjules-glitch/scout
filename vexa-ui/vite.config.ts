import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'

// Un seul fichier HTML : s'ouvre tel quel, se charge tel quel dans Electron.
export default defineConfig({ base: './', plugins: [react(), viteSingleFile()] })
