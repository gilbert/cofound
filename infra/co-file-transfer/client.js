// Layout: IV followed by AES-GCM ciphertext and tag. The plaintext starts
// with a big-endian uint16 byte count, then the UTF-8 filename and file.
const ivBytes = 12

// Only the SHA-256 digest of the link key goes to the server.
async function credentials(raw, usage) {
  const token = hex(new Uint8Array(await crypto.subtle.digest('SHA-256', raw)))
  const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, [usage])
  return { token, key }
}

function hex(bytes) {
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
}

export async function upload(file, code) {
  const raw = crypto.getRandomValues(new Uint8Array(32))
  const { token, key } = await credentials(raw, 'encrypt')
  const iv = crypto.getRandomValues(new Uint8Array(ivBytes))
  const name = new TextEncoder().encode(file.name)
  if (name.length > 65535) throw new Error('Filename too long.')
  const length = new DataView(new ArrayBuffer(2))
  length.setUint16(0, name.length)
  const plain = await new Blob([length, name, file]).arrayBuffer()
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain)
  const response = await fetch('/send', {
    method: 'POST',
    headers: { 'X-Upload-Code': code, 'X-Claim': token },
    body: new Blob([iv, encrypted])
  })
  if (response.status === 403) throw new Error('Check the upload code in your terminal.')
  if (response.status === 413) throw new Error('Storage full. Try again after an earlier link expires.')
  if (response.status !== 201) throw new Error('Upload failed. Please try again.')
  return location.origin + '/#' + hex(raw)
}

export async function download(fragment) {
  if (!/^[a-f0-9]{64}$/.test(fragment)) throw new Error('Incomplete link.')
  const raw = Uint8Array.from(fragment.match(/../g), pair => parseInt(pair, 16))
  const { token, key } = await credentials(raw, 'decrypt')
  const response = await fetch('/claim', { method: 'POST', headers: { 'X-Claim': token } })
  if (response.status === 410) throw new Error('This link was used, expired or is invalid.')
  if (!response.ok) throw new Error('Download failed. Ask for a fresh link.')
  const bytes = new Uint8Array(await response.arrayBuffer())
  const iv = bytes.subarray(0, ivBytes)
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, bytes.subarray(ivBytes))
  const end = 2 + new DataView(plain).getUint16(0)
  const name = new TextDecoder().decode(new Uint8Array(plain, 2, end - 2))
  return new File([new Uint8Array(plain, end)], name)
}
