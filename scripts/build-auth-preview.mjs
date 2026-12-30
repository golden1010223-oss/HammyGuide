// Offline interaction study. Render the same login form with local, stateless responses.
import fs from 'node:fs'
import {build} from 'esbuild'
import {parse,compileScript,compileStyle} from 'vue/compiler-sfc'
const filename='client/src/views/LoginView.vue'
const {descriptor}=parse(fs.readFileSync(filename,'utf8'),{filename})
const id='data-v-hgpreview'
const form=compileScript(descriptor,{id,inlineTemplate:true}).content
  .replace(/^import .* from ['"](?:vue-router|@\/).*$/gm,'')
  .replace("import.meta.env.VITE_VISITOR_PREVIEW","'no'")
  .replace('export default','const Page=')
const app=await build({
  stdin:{resolveDir:process.cwd(),contents:`
    import {createApp,h} from 'vue'
    const useUi=()=>({loginOpen:false}), AccountCenter={}
    function demo(){
      const p=new Promise(resolve=>setTimeout(resolve,650))
      return p
    }
    const useAccount=()=>({login:demo,register:demo})
    const useRouter=()=>({currentRoute:{value:1},push(){cycle.value++}})
    ${form}
    const cycle=ref(0)
    Page.__scopeId='${id}'
    createApp({render:()=>h(Page,{key:cycle.value})}).mount('#app')
  `},write:false,minify:true,bundle:true,format:'iife',
  define:{'process.env.NODE_ENV':'"production"',__VUE_OPTIONS_API__:'true',__VUE_PROD_DEVTOOLS__:'false',__VUE_PROD_HYDRATION_MISMATCH_DETAILS__:'false'}
})
const theme=['tokens','base','motion','craft','boutique','ios-motion','malt','polish']
  .map(name=>fs.readFileSync('client/src/styles/'+name+'.css','utf8')).join('\n')
const css=compileStyle({filename,id,scoped:true,source:descriptor.styles[0].content}).code
  .replace('../assets/malt.png','data:image/png;base64,'+fs.readFileSync('client/src/assets/malt.png','base64'))
const html=`<!doctype html><html lang="zh-Hant" data-motion="full"><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; form-action 'none'">
<title>HammyGuide · 登入與註冊動效預覽</title>
<style>${theme}\n${css}
#app .login-page{height:auto;min-height:calc(100dvh - 96px)}
.demo-note{text-align:center;font-size:14px;margin:0;padding:14px 12px;line-height:1.7}
</style>
<body><p class="demo-note"><strong>動畫試玩 · 離線模式</strong><br>可用 malt 和 123456 試玩。請勿輸入真實密碼。此頁不會建立帳號，播放完會自動重設。</p>
<div id="app"></div><script>${app.outputFiles[0].text.replace(/<\/script/ig,'<\\/script')}\n/*${fs.readFileSync('node_modules/vue/LICENSE','utf8')}*/</script></body></html>`
fs.writeFileSync(process.argv[2]||'Auth-preview.html',html)

