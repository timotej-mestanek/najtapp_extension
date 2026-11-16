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
      },
      build: {
        fileName: 'twitch-mod.user.js',
      },
    }),
  ],
})
