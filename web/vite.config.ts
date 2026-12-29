import { defineConfig } from 'vite'
import solid from 'vite-plugin-solid'

// The server sees the address that the browser asked, because without a login it lets in nobody else.
const server = { target: `http://127.0.0.1:${process.env.PORT ?? 8090}`, changeOrigin: false }

export default defineConfig({
  plugins: [solid()],
  build: { assetsDir: 'built', target: 'es2024' },
  server: { port: Number(process.env.PAGE_PORT ?? 5190), strictPort: true, proxy: { '/api': server, '/files': server, '/look': server } },
})
