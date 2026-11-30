// Bundles the production server (server/start.ts) into one self-contained file: dist-server/start.js
// Run after "npm run build". Start it with "npm start".
import { build } from 'vite'

await build({
  configFile: false,
  publicDir: false,
  logLevel: 'warn',
  ssr: { noExternal: true },
  build: {
    ssr: 'server/start.ts',
    outDir: 'dist-server',
    emptyOutDir: true,
    target: 'node20',
    minify: false,
    rollupOptions: { output: { format: 'esm', entryFileNames: 'start.js' } },
  },
})
console.log('Built dist-server/start.js')
