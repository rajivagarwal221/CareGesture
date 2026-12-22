const fs = require('node:fs')
const path = require('node:path')
process.chdir(__dirname)
let builder
try { builder = require('esbuild') }
catch { builder = require('../AAhar/node_modules/esbuild') }
const vision = path.dirname(require.resolve('@mediapipe/tasks-vision'))
fs.cpSync(path.join(vision, 'wasm'), 'web/wasm', { recursive: true })
builder.buildSync({ entryPoints: ['src/app.tsx'], bundle: true, minify: true, outdir: 'web', format: 'esm', splitting: true })
if (process.argv.includes('--checks')) {
  fs.mkdirSync('review', { recursive: true })
  builder.buildSync({ entryPoints: ['src/browserSession.ts'], bundle: true, platform: 'node', format: 'cjs', outfile: 'review/compare.cjs' })
  builder.buildSync({ entryPoints: ['src/viewer.ts'], bundle: true, minify: true, format: 'esm', outfile: 'web/check.js' })
}
