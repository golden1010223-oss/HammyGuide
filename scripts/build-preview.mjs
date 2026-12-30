// Run at repository root after npm ci. No remote resources are used at runtime.
import fs from 'node:fs'
import path from 'node:path'
import {build} from 'esbuild'
const props='client/public/models/v3/props/'
const encoded=Object.fromEntries(fs.readdirSync(props).filter(f=>f.endsWith('.glb')).map(f=>[f.slice(0,-4),fs.readFileSync(props+f,'base64')]))
const html=fs.readFileSync('scripts/preview.html','utf8')
const app=await build({
  entryPoints:['scripts/preview.js'],write:false,minify:true,bundle:true,format:'iife',
  alias:{'@shared':path.resolve('shared')},
  plugins:[{name:'offline-catalog',setup(builder){
    builder.onLoad({filter:/habitat[\\/]assets\.js$/},args=>({contents:fs.readFileSync(args.path,'utf8')+`
      export async function initGallery(T,load) {
        THREE=T
        await Promise.all(PROP_IDS.map(async id=>models.set(id,await load(id))))
        ready=true
      }`}))
  }}],
  define:{GALLERY_JSON:JSON.stringify(encoded)}
})
const script=app.outputFiles[0].text.replace(/<\/script/ig,'<\\/script')
const license=fs.readFileSync('node_modules/three/LICENSE','utf8')
fs.writeFileSync(process.argv[2]||'Preview.html',html.replace('/*bundle*/',()=>script+'\n/*\n'+license+'\n*/\n'))
