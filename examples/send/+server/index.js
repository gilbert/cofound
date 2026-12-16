import { randomBytes } from 'node:crypto'
import { sendServer } from 'co-send'

export default function send(app) {
  const uploadCode = randomBytes(12).toString('hex')
  console.log('Upload code:', uploadCode)
  sendServer(app, { uploadCode })
}
