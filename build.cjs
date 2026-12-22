const fs=require('fs')
let builder
try{builder=require('esbuild')}catch{builder=require('../AAhar/node_modules/esbuild')}
fs.cpSync('node_modules/@mediapipe/tasks-vision/wasm'.replace(/^node_modules/,fs.existsSync('node_modules/@mediapipe/tasks-vision')?'node_modules':'../node_modules'),'web/wasm',{recursive:true})
builder.buildSync({entryPoints:['app.tsx'],bundle:true,minify:true,outdir:'web',format:'esm',splitting:true})
