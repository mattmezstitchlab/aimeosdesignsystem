import { defineConfig } from 'vite'
import { existsSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Le dépôt n’inclut pas sa propre archive. Le bouton de remise n’existe que
// dans la référence qui contient effectivement le fichier téléchargeable.
export default defineConfig(({mode})=>({
  plugins: [react(), tailwindcss()],
  define: {
    'import.meta.env.VITE_ARCHIVE_LOCALE': JSON.stringify(mode!=='livraison'&&existsSync('public/aime-atelier.zip')?'oui':'non'),
    'import.meta.env.VITE_PUBLICATIONS': JSON.stringify(mode!=='livraison'&&process.env.VERCEL==='1'?'oui':'non'),
    ...(mode==='livraison'?{'import.meta.env.VITE_PORTAIL':'"inactif"','import.meta.env.VITE_POINT_ZERO':'"inactif"'}:{}),
  },
}))
