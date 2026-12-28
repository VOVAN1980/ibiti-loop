// Serves the demo page on this computer. No dependencies.
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'

const files = { '/': 'index.html', '/index.html': 'index.html', '/network.html': 'network.html', '/receipt.html': 'receipt.html', '/live.js': 'live.js' }
const types = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8' }

const server = createServer(async (request, response) => {
  const name = files[request.url.split('?')[0]]
  if (!name) return response.writeHead(404).end('Not found')
  const body = await readFile(new URL('../web/' + name, import.meta.url))
  response.writeHead(200, { 'content-type': types[name.split('.').pop()] }).end(body)
})
let port = Number(process.env.PORT ?? 4180)
server.on('listening', () => console.log(`IBITI Loop: http://127.0.0.1:${port}/`))
server.on('error', error => {
  if (error.code !== 'EADDRINUSE' || process.env.PORT) throw error
  server.listen(++port, '127.0.0.1') // something else is running there
})
server.listen(port, '127.0.0.1')
