const base = import.meta.env.VITE_API_BASE || '/api/v1'

// Only public reference data is reusable. Never cache accounts or pet state.
const catalog=new Map()
export function api(path, options = {}) {
  if(Object.keys(options).length || !['/species','/articles','/foods?limit=80'].includes(path)) return request(path,options)
  let entry=catalog.get(path)
  if(!entry || performance.now()-entry.at>90000){
    entry={at:performance.now(),data:request(path,{})}
    catalog.set(path,entry)
    entry.data.catch(()=>{if(catalog.get(path)===entry)catalog.delete(path)})
  }
  return entry.data.then(result=>structuredClone(result))
}
async function request(path,options) {
  const headers = { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...(options.headers || {}) }
  const response = await fetch(`${base}${path}`, {
    ...options,
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
  })
  const json = await response.json().catch(() => null)
  if (!response.ok) {
    const error = new Error(json?.error?.message || '暫時無法載入')
    error.status = response.status
    error.payload = json
    throw error
  }
  return json
}
