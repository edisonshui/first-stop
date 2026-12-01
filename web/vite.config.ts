import react from '@vitejs/plugin-react'
import path from 'node:path'
import { defineConfig, loadEnv, type Plugin } from 'vite'

// Server-side only, so the API key never reaches the browser.
const COACH_VOICE = 'nJ14fTkVor4JQyzLHmAW' // Coach Lin, made with Voice Design

function coachTts(apiKey: string): Plugin {
  return {
    name: 'coach-tts',
    configureServer(server) {
      server.middlewares.use('/api/coach', async (req, res) => {
        if (req.method !== 'POST') { res.statusCode = 405; return res.end() }
        let raw = ''
        for await (const chunk of req) raw += chunk
        const { text } = JSON.parse(raw || '{}') as { text?: string }
        for (const model of ['eleven_v4', 'eleven_v3', 'eleven_multilingual_v2']) {
          const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${COACH_VOICE}?output_format=mp3_44100_128`, {
            method: 'POST',
            headers: { 'xi-api-key': apiKey, 'content-type': 'application/json' },
            body: JSON.stringify({ text, model_id: model }),
          })
          if (r.ok) {
            res.setHeader('content-type', 'audio/mpeg')
            return res.end(Buffer.from(await r.arrayBuffer()))
          }
          console.warn('[coach-tts]', model, r.status, await r.text())
        }
        res.statusCode = 502
        res.end('tts failed')
      })
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, path.resolve(__dirname, '..'), '')
  return { plugins: [react(), coachTts(env.ELEVENLABS_API_KEY)] }
})
