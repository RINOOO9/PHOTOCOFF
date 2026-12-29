import { createSocket } from 'node:dgram'
import process from 'node:process'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Alamat laptop di jaringan Wi-Fi. connect() pada UDP hanya memilih kartu
// jaringan yang dipakai; tidak ada data yang dikirim.
const getLanHost = () => new Promise((resolve) => {
  const socket = createSocket('udp4')
  const finish = (host) => { socket.close(); resolve(host) }
  socket.once('error', () => finish(''))
  socket.connect(53, '1.1.1.1', () => finish(socket.address().address))
})

// https://vite.dev/config/
export default defineConfig(async ({ command }) => {
  // Hanya untuk `npm run dev:phone`: QR memakai alamat Wi-Fi, bukan localhost
  const lanHost = command === 'serve' && process.argv.includes('--host') ? await getLanHost() : ''
  return {
    plugins: [react()],
    define: { 'import.meta.env.VITE_LAN_HOST': JSON.stringify(lanHost) },
  }
})
