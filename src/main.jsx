import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { z } from 'zod'

// CSP produksi (vercel.json) melarang eval. Zod v4 memeriksa `new Function` saat validasi
// pertama; kegagalannya ditangani, tetapi tetap tercatat sebagai pelanggaran CSP. jitless
// melewati pemeriksaan itu (validasi tetap sama, tanpa kompilasi JIT).
z.config({ jitless: true })

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
