import { timingSafeEqual } from 'node:crypto'

// IV, encrypted filename length and authentication tag, even for an empty file.
const minimumBytes = 12 + 2 + 16

export function fileTransferServer(app, { uploadCode, ttl = 60 * 60 * 1000, maxBytes = 128 * 1024 ** 2 }) {
  if (!uploadCode) throw new Error('An upload code is required')
  const secret = Buffer.from(uploadCode)
  const files = new Map()
  let reserved = 0

  function take(token) {
    const entry = files.get(token)
    if (!entry) return
    clearTimeout(entry.timer)
    files.delete(token)
    reserved -= entry.body.length
    if (Date.now() < entry.expires) return entry.body
  }

  app.post('/send', async r => {
    const code = Buffer.from(r.headers['x-upload-code'] || '')
    if (code.length !== secret.length || !timingSafeEqual(code, secret))
      return r.statusEnd(403)

    const token = r.headers['x-claim']
    const size = Number(r.headers['content-length'])
    if (!/^[a-f0-9]{64}$/.test(token) || !Number.isSafeInteger(size) || size < minimumBytes)
      return r.statusEnd(400)
    if (size > maxBytes - reserved) return r.statusEnd(413)
    // Reserve space while reading. A disconnect can leave r.body() pending.
    reserved += size
    let pending = true
    function cancel() {
      if (pending) reserved -= size
      pending = false
    }
    r.onAborted(cancel)
    try {
      const body = await r.body()
      if (r.aborted) return
      if (files.has(token)) return r.statusEnd(409)
      const timer = setTimeout(() => take(token), ttl).unref()
      files.set(token, { body, timer, expires: Date.now() + ttl })
      pending = false
    } finally {
      cancel()
    }
    return r.statusEnd(201)
  })

  app.post('/claim', r => {
    // Remove synchronously before sending bytes, even for concurrent requests.
    const body = take(r.headers['x-claim'])
    if (!body) return r.statusEnd(410)
    r.end(body, {
      'Content-Type': 'application/octet-stream',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff'
    })
  })
}
