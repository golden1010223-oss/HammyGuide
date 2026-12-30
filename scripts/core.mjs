import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync,rmSync} from 'node:fs'
const out='rust/habitat.wasm'
execFileSync('rustc',['--edition=2021','rust/habitat.rs','--crate-type=cdylib','--target=wasm32-unknown-unknown','-C','opt-level=z','-C','panic=abort','-C','strip=symbols','-o',out])
const data=readFileSync(out)
writeFileSync('shared/habitat/core.js',`// Generated with node scripts/core.mjs from rust/habitat.rs
const bytes=Uint8Array.from(atob('${data.toString('base64')}'),c=>c.charCodeAt(0))
export const core=new WebAssembly.Instance(new WebAssembly.Module(bytes)).exports
`)
console.log(data.length+' bytes')
rmSync(out)
