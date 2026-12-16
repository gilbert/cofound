import s from 'cofound'
import { upload, download } from 'co-file-transfer/client'

const Button = s`button
  background #154e45
  color white
  border none
  border-radius 10px
  padding 15px 20px
  width 100%
  font inherit
  font-weight 600
  cursor pointer
  &:disabled { opacity .55 }
`
const Input = s`input
  width 100%
  box-sizing border-box
  border 1px solid #bdcdc6
  border-radius 10px
  padding 14px
  font inherit
  background white
  color inherit
  margin 8px 0 20px
`

function saveFile(file) {
  const anchor = document.createElement('a')
  anchor.href = URL.createObjectURL(file)
  anchor.download = file.name
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(anchor.href), 60000)
}

s.mount(s(() => {
  const fragment = s.is.server ? '' : location.hash.slice(1)
  if (!s.is.server) window.addEventListener('hashchange', () => location.reload(), { once: true })
  let file
  let code = ''
  let link = ''
  let message = ''
  let busy = false
  let used = false

  async function transfer() {
    if (busy || used) return
    busy = true
    message = ''
    try {
      if (fragment) {
        saveFile(await download(fragment))
        used = true
        message = 'Download started. This link has been used.'
      } else {
        if (!file || !code) throw new Error('Choose a file and enter your upload code.')
        if (file.size > 64 * 1024 ** 2) throw new Error('Choose a file up to 64 MiB.')
        link = await upload(file, code)
        file = null
        code = ''
      }
    } catch (error) {
      message = error.message
    } finally {
      busy = false
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(link)
      message = 'Link copied.'
    } catch {
      message = 'Select and copy the full link above.'
    }
  }

  return () => s`main
    max-width 420px
    margin 12vh auto
    padding 28px
    font 16px/1.5 system-ui, sans-serif
    color #173c36
  `(
    s`small color #367365; font-weight 700; letter-spacing 2px`('COFOUND / FILE TRANSFER'),
    s`h1 line-height 1.15; letter-spacing -1px`(
      fragment ? 'A file for you' : link ? 'Your link is ready' : 'Send a file'
    ),
    fragment ? [
      s`p`('Download once. The file will be decrypted in this browser.'),
      Button({ disabled: busy || used, onclick: transfer }, busy ? 'Decrypting…' : 'Download file')
    ] : link ? [
      s`p`('Share the entire link privately. It includes the decryption key and expires after one download or one hour.'),
      Input({ readonly: true, value: link, 'aria-label': 'Private link', onclick: e => e.target.select() }),
      Button({ onclick: copy }, 'Copy link')
    ] : [
      s`p`('Encrypted in your browser. One download within one hour.'),
      s`label`('File · up to 64 MiB', Input({
        type: 'file', disabled: busy, onchange: e => { file = e.target.files[0] }
      })),
      s`label`('Upload code from your terminal', Input({
        type: 'password', autocomplete: 'off', disabled: busy,
        oninput: e => { code = e.target.value.trim() }
      })),
      Button({ disabled: busy, onclick: transfer }, busy ? 'Uploading…' : 'Create private link')
    ],
    s`p`({ role: 'status' }, message)
  )
}))
