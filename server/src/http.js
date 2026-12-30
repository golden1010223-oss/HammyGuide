export function send(res, data, meta = null, status = 200) {
  res.status(status).json({ data, meta, error: null })
}

export function fail(res, status, message, code = 'ERROR') {
  res.status(status).json({ data: null, meta: null, error: { message, code } })
}

export function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export async function sourceMap() {
  const { Source } = await import('./models.js')
  const rows = await Source.find().lean()
  return new Map(rows.map((row) => [row.code, row]))
}

export function expandCodes(codes, map) {
  return (codes || []).map((code) => {
    const row = map.get(code)
    return row
      ? { code, title: row.title, organization: row.organization, url: row.url, verified: row.verified }
      : { code }
  })
}
