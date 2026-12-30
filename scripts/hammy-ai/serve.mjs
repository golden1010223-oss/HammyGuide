import http from 'node:http'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {Readable} from 'node:stream'
import {pipeline} from 'node:stream/promises'
import {getLlama,LlamaChatSession,QwenChatWrapper} from 'node-llama-cpp'

const token=process.env.HAMMY_AI_TOKEN
const hosted=process.env.HAMMY_HOSTED==='1'
if(hosted && (!token||token.length<32))throw Error('Set a private HAMMY_AI_TOKEN of at least 32 characters')
const file=process.env.HAMMY_WEIGHTS||'Qwen.gguf'
const url='https://huggingface.co/Qwen/Qwen3-1.7B-GGUF/resolve/90862c4b9d2787eaed51d12237eafdfe7c5f6077/Qwen3-1.7B-Q8_0.gguf'
const expected='061b54daade076b5d3362dac252678d17da8c68f07560be70818cace6590cb1a'
const exists=fs.existsSync(file)
if(!exists){
  console.log('Downloading Qwen3 1.7B · 1.83 GB')
  const res=await fetch(url)
  if(!res.ok)throw Error('Download failed '+res.status)
  await pipeline(Readable.fromWeb(res.body),fs.createWriteStream(file+'.part'))
}
const hash=createHash('sha256')
for await(const chunk of fs.createReadStream(exists?file:file+'.part'))hash.update(chunk)
if(hash.digest('hex')!==expected)throw Error('Model checksum mismatch')
if(!exists)fs.renameSync(file+'.part',file)

const llama=await getLlama({gpu:process.env.HAMMY_CPU?false:'auto',build:'never'})
const model=await llama.loadModel({modelPath:file})
const context=await model.createContext({contextSize:2048,threads:4})
const seq=context.getSequence()
const chatWrapper=new QwenChatWrapper({variation:'3',thoughts:'discourage'})
let busy=false
async function run({prompt,choices}) {
  const grammar=await llama.createGrammar({grammar:'root ::= '+choices.map(x=>JSON.stringify(x)).join(' | ')})
  const session=new LlamaChatSession({contextSequence:seq,chatWrapper,systemPrompt:'根據情境從允許的英文代號中挑一個，只輸出代號。'})
  try {
    const answer=await session.prompt(prompt+'\n可選代號 '+choices.join(', ')+' /no_think',{
      grammar,temperature:.72,maxTokens:14,signal:AbortSignal.timeout(7000)
    })
    if(!choices.includes(answer.trim()))throw Error('Invalid output')
    return answer.trim()
  } finally {
    session.dispose({disposeSequence:false})
    await seq.clearHistory()
  }
}
const server=http.createServer(async(req,res)=>{
  if((token && req.headers.authorization!=='Bearer '+token)|| req.headers.origin || (!hosted && req.headers.host!=='127.0.0.1:3098') || req.method!=='POST' || req.url!=='/choose' || req.headers['content-type']!=='application/json')return res.writeHead(404).end()
  if(busy)return res.writeHead(503).end()
  busy=true
  try {
    let raw=''
    req.setEncoding('utf8')
    for await(const data of req){
      raw+=data
      if(raw.length>4096)throw Error('Size')
    }
    const body=JSON.parse(raw)
    if(typeof body.prompt!=='string'|| !Array.isArray(body.choices)||body.choices.length<1||body.choices.length>25||!body.choices.every(c=>typeof c==='string'&&/^[a-z]{1,18}$/.test(c)))throw Error('Format')
    const choice=await run(body)
    res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({choice}))
  } catch(e) {
    console.warn(e.name)
    res.writeHead(422).end()
  } finally {busy=false}
})
server.listen(Number(process.env.PORT)||3098,hosted?'0.0.0.0':'127.0.0.1',()=>console.log('Hammy Qwen3 ready ·',llama.gpu||'CPU'))
