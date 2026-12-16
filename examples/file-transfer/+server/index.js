import { randomBytes } from 'node:crypto'
import { fileTransferServer } from 'co-file-transfer'

export default function fileTransfer(app) {
  const uploadCode = randomBytes(12).toString('hex')
  console.log('Upload code:', uploadCode)
  fileTransferServer(app, { uploadCode })
}
