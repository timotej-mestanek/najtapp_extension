import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import monkey from 'vite-plugin-monkey'
import packageJson from './package.json' with { type: 'json' }

export default defineConfig({
  plugins: [
    react(),
    monkey({
      entry: 'src/main.tsx',
      userscript: {
        name: packageJson.name,
        version: packageJson.version,
        match: ['https://www.twitch.tv/n4jtik*'],
        updateURL:
          'https://github.com/timotej-mestanek/najtapp_extension/releases/latest/download/twitch-mod.user.js',
        downloadURL:
          'https://github.com/timotej-mestanek/najtapp_extension/releases/latest/download/twitch-mod.user.js',
      },
      build: {
        fileName: 'twitch-mod.user.js',
      },
    }),
  ],
})
