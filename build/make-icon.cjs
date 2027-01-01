// Draws build/icon.svg, and below 48 pixels build/icon-small.svg without the name, in all sizes that Windows asks for and puts them into build/icon.ico.
// Run after a change of the drawing: npx electron build/make-icon.cjs
const { app, BrowserWindow } = require('electron')
const { readFileSync, writeFileSync } = require('node:fs')
const { tmpdir } = require('node:os')
const { join } = require('node:path')

const SIZES = [16, 20, 24, 32, 40, 48, 64, 128, 256]

// Not the folder of the app: this is another program.
app.setPath('userData', join(tmpdir(), 'ltp-icon'))
app.whenReady().then(async () => {
  const window = new BrowserWindow({ show: false, webPreferences: { offscreen: true } })
  await window.loadURL('about:blank')
  const drawing = (name) => readFileSync(join(__dirname, name), 'base64')
  const pictures = await window.webContents.executeJavaScript(`(async () => {
    const load = async (svg) => {
      const image = new Image()
      image.src = 'data:image/svg+xml;base64,' + svg
      await image.decode()
      return image
    }
    const large = await load('${drawing('icon.svg')}')
    const small = await load('${drawing('icon-small.svg')}')
    return ${JSON.stringify(SIZES)}.map((size) => {
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = size
      canvas.getContext('2d').drawImage(size < 48 ? small : large, 0, 0, size, size)
      return canvas.toDataURL('image/png').split(',')[1]
    })
  })()`)
  const images = pictures.map((picture) => Buffer.from(picture, 'base64'))
  const head = Buffer.alloc(6 + 16 * SIZES.length)
  head.writeUInt16LE(1, 2)
  head.writeUInt16LE(SIZES.length, 4)
  let offset = head.length
  SIZES.forEach((size, i) => {
    const at = 6 + 16 * i
    // 0 stands for 256.
    head.writeUInt8(size % 256, at)
    head.writeUInt8(size % 256, at + 1)
    head.writeUInt16LE(1, at + 4)
    head.writeUInt16LE(32, at + 6)
    head.writeUInt32LE(images[i].length, at + 8)
    head.writeUInt32LE(offset, at + 12)
    offset += images[i].length
  })
  writeFileSync(join(__dirname, 'icon.ico'), Buffer.concat([head, ...images]))
  writeFileSync(join(process.argv[2] ?? tmpdir(), 'icon-256.png'), images.at(-1))
  app.quit()
})
