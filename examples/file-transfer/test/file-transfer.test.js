import assert from 'node:assert/strict'
import test from 'node:test'
import { makeTestServer } from 'cofound/server/test-utils'
import { fileTransferServer } from 'co-file-transfer'

async function setup(t, ttl) {
  const server = await makeTestServer(app => {
    fileTransferServer(app, { uploadCode: 'test', maxBytes: 100, ttl })
  })
  t.after(() => server.close())
  const base = 'http://localhost:' + server.port
  const token = 'a'.repeat(64)
  const body = Buffer.alloc(64, 42)

  function send(code = 'test', claim = token) {
    return fetch(base + '/send', {
      method: 'POST', body, headers: { 'X-Upload-Code': code, 'X-Claim': claim }
    })
  }

  function claim(key = token) {
    return fetch(base + '/claim', { method: 'POST', headers: { 'X-Claim': key } })
  }

  return { send, claim, body }
}

test('only one simultaneous claim succeeds', async t => {
  const { send, claim, body } = await setup(t)
  assert.equal((await send('wrong')).status, 403)
  assert.equal((await send()).status, 201)
  assert.equal((await claim('b'.repeat(64))).status, 410)
  const responses = await Promise.all([claim(), claim()])
  assert.deepEqual(responses.map(r => r.status).sort(), [200, 410])
  const success = responses.find(r => r.ok)
  assert.equal(success.headers.get('cache-control'), 'no-store')
  assert.deepEqual(Buffer.from(await success.arrayBuffer()), body)
  assert.equal((await claim()).status, 410)
})

test('expiry releases the storage budget', async t => {
  const { send, claim } = await setup(t, 100)
  assert.equal((await send()).status, 201)
  assert.equal((await send('test', 'b'.repeat(64))).status, 413)
  await new Promise(resolve => setTimeout(resolve, 150))
  assert.equal((await send('test', 'b'.repeat(64))).status, 201)
  assert.equal((await claim()).status, 410)
})
