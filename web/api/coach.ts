// Vercel function: turns the coach's tip into speech. The API key stays on the server.
const COACH_VOICE = 'nJ14fTkVor4JQyzLHmAW' // Coach Lin, made with Voice Design

export async function POST(request: Request): Promise<Response> {
  const { text } = (await request.json().catch(() => ({}))) as { text?: string }
  if (!text || text.length > 600) return new Response('bad request', { status: 400 })
  for (const model of ['eleven_v4', 'eleven_v3', 'eleven_multilingual_v2']) {
    const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${COACH_VOICE}?output_format=mp3_44100_128`, {
      method: 'POST',
      headers: { 'xi-api-key': process.env.ELEVENLABS_API_KEY ?? '', 'content-type': 'application/json' },
      body: JSON.stringify({ text, model_id: model }),
    })
    if (r.ok) return new Response(await r.arrayBuffer(), { headers: { 'content-type': 'audio/mpeg' } })
  }
  return new Response('tts failed', { status: 502 })
}
