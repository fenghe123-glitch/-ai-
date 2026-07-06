import http from 'http'
import fs from 'fs'
import path from 'path'

const PORT = 3000
const DIST = path.resolve('dist')

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
}

const server = http.createServer((req, res) => {
  const url = req.url
  let filePath = path.join(DIST, url === '/' ? 'index.html' : url)
  const ext = path.extname(filePath).toLowerCase()

  console.log(`[${new Date().toISOString()}] ${req.method} ${url}`)

  if (!ext || ext === '') {
    filePath = path.join(filePath, 'index.html')
  }

  fs.readFile(filePath, (err, data) => {
    if (err) {
      console.log(`  -> NOT FOUND: ${filePath}, fallback to index.html`)
      fs.readFile(path.join(DIST, 'index.html'), (err2, data2) => {
        if (err2) {
          res.writeHead(404)
          res.end('Not found')
          return
        }
        res.writeHead(200, {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-cache, no-store, must-revalidate',
        })
        res.end(data2)
      })
      return
    }
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': 'no-cache, no-store, must-revalidate',
    })
    res.end(data)
  })
})

server.listen(PORT, () => {
  console.log(`SPA preview server running at http://localhost:${PORT}`)
})
