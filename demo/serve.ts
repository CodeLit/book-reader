import index from './index.html'

const server = Bun.serve({ hostname: '127.0.0.1', port: 5198, routes: { '/': index } })
console.log(`demo: ${server.url}`)
