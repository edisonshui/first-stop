import { useEffect, useRef, useState } from 'react'
import {
  ConversationProvider,
  useConversationClientTool,
  useConversationControls,
  useConversationInput,
  useConversationMode,
  useConversationStatus,
} from '@elevenlabs/react'
import agent from './agent.json'
import './App.css'

const LANGUAGES = ['Mandarin Chinese', 'Cantonese', 'Korean', 'Japanese', 'Hindi', 'Spanish', 'Vietnamese']

const ITEMS: { id: string; label: string }[] = [
  { id: 'hands_visible', label: 'Hands on the wheel' },
  { id: 'stayed_in_car', label: 'Stay in the car' },
  { id: 'asked_before_reaching', label: 'Ask before reaching' },
  { id: 'answered_calmly', label: 'Answer calmly' },
  { id: 'showed_documents', label: 'Hand over license' },
]
const LABEL = Object.fromEntries(ITEMS.map((i) => [i.id, i.label]))

type Status = 'pass' | 'fail' | undefined
type Coach = { mistake: string; english: string; native: string }
type Result = { outcome: 'warning' | 'ticket'; summary: string }
type Toast = { id: number; kind: 'pass' | 'fail'; text: string }

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
const sfx = (name: string, volume = 0.6) => {
  const a = new Audio(`/${name}.mp3`)
  a.volume = volume
  return a.play().catch(() => {})
}

function Orb({ speaking, live, coach }: { speaking: boolean; live: boolean; coach: boolean }) {
  const { getOutputByteFrequencyData, getInputByteFrequencyData } = useConversationControls()
  const ref = useRef<HTMLDivElement>(null)
  const speakingRef = useRef(speaking)
  speakingRef.current = speaking
  const liveRef = useRef(live)
  liveRef.current = live
  useEffect(() => {
    let raf = 0
    let level = 0
    const tick = () => {
      let v = 0
      if (liveRef.current) {
        try {
          const d = speakingRef.current ? getOutputByteFrequencyData() : getInputByteFrequencyData()
          if (d && d.length) {
            let sum = 0
            for (let i = 0; i < d.length; i++) sum += d[i]
            v = sum / d.length / 255
          }
        } catch {
          v = 0
        }
      }
      level += (v - level) * 0.18
      if (ref.current) ref.current.style.setProperty('--level', level.toFixed(3))
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [getOutputByteFrequencyData, getInputByteFrequencyData])
  return (
    <div ref={ref} className={`orb ${live ? 'live' : ''} ${coach ? 'coaching' : ''}`}>
      <div className="orb-core" />
    </div>
  )
}

function Game({ copLine }: { copLine: string }) {
  const [language, setLanguage] = useState(LANGUAGES[0])
  const [checks, setChecks] = useState<Record<string, Status>>({})
  const checksRef = useRef<Record<string, Status>>({})
  const [score, setScore] = useState(0)
  const [strikes, setStrikes] = useState(0)
  const [coach, setCoach] = useState<Coach | null>(null)
  const [result, setResult] = useState<Result | null>(null)
  const [toast, setToast] = useState<Toast | null>(null)
  const [started, setStarted] = useState(false)

  const { startSession, endSession, setVolume } = useConversationControls()
  const { status } = useConversationStatus()
  const { isSpeaking } = useConversationMode()
  const { setMuted } = useConversationInput()
  const speakingRef = useRef(isSpeaking)
  speakingRef.current = isSpeaking

  function pop(kind: 'pass' | 'fail', text: string) {
    const id = Date.now()
    setToast({ id, kind, text })
    sfx(kind)
    setTimeout(() => setToast((t) => (t?.id === id ? null : t)), 2200)
  }

  useConversationClientTool('mark_item', async (p: Record<string, unknown>) => {
    const { item, status } = p as { item: string; status: 'pass' | 'fail' }
    if (checksRef.current[item] === status) return 'ok'
    checksRef.current = { ...checksRef.current, [item]: status }
    setChecks(checksRef.current)
    if (status === 'pass') {
      setScore((s) => s + 100)
      pop('pass', `+100  ${LABEL[item] ?? item}`)
    } else {
      setStrikes((s) => s + 1)
      pop('fail', `Strike  ${LABEL[item] ?? item}`)
    }
    return 'ok'
  })

  useConversationClientTool('end_stop', async (p: Record<string, unknown>) => {
    const r = p as Result
    await sleep(2500)
    setResult(r)
    sfx(r.outcome === 'warning' ? 'win' : 'lose', 0.7)
    return 'ok'
  })

  useConversationClientTool('coach', async (p: Record<string, unknown>) => {
    const { mistake, tip_english, tip_native } = p as { mistake: string; tip_english: string; tip_native: string }
    setMuted(true)
    // let the officer finish his sentence, then silence him while the coach talks
    for (let i = 0; i < 40 && speakingRef.current; i++) await sleep(150)
    setVolume({ volume: 0 })
    setCoach({ mistake, english: tip_english, native: tip_native })
    try {
      const r = await fetch('/api/coach', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ text: tip_native }),
      })
      if (r.ok) {
        const audio = new Audio(URL.createObjectURL(await r.blob()))
        await new Promise<void>((done) => {
          audio.onended = () => done()
          audio.onerror = () => done()
          audio.play().catch(() => done())
        })
      } else {
        await sleep(5000)
      }
    } finally {
      await sleep(700)
      setCoach(null)
      setVolume({ volume: 1 })
      setMuted(false)
    }
    return 'The coach has explained it. Stay in character and give the driver another chance.'
  })

  async function begin() {
    checksRef.current = {}
    setChecks({})
    setScore(0)
    setStrikes(0)
    setResult(null)
    setStarted(true)
    sfx('siren', 0.8)
    await sleep(3200)
    await startSession({ agentId: agent.agentId, dynamicVariables: { native_language: language } })
  }

  const live = status === 'connected' || status === 'connecting'
  const flashing = started && !result

  return (
    <div className={`game ${flashing ? 'flashing' : ''}`}>
      {/* HUD */}
      <div className="hud-top">
        <div className="brand">
          <span className="logo">First Stop</span>
          <span className="sub">Scenario 01 · Green St · 47 in a 35</span>
        </div>
        <div className="stats">
          <div className="score">
            <span>Score</span>
            <b>{score}</b>
          </div>
          <div className="strikes">
            <span>Strikes</span>
            <b>
              {[0, 1, 2].map((i) => (
                <i key={i} className={i < strikes ? 'hit' : ''} />
              ))}
            </b>
          </div>
        </div>
      </div>

      <div className="objectives">
        <div className="obj-title">Objectives</div>
        {ITEMS.map((it) => (
          <div key={it.id} className={`obj ${checks[it.id] ?? ''}`}>
            <span className="box">{checks[it.id] === 'pass' ? '✓' : checks[it.id] === 'fail' ? '✕' : ''}</span>
            {it.label}
          </div>
        ))}
      </div>

      {toast && (
        <div key={toast.id} className={`toast ${toast.kind}`}>
          {toast.text}
        </div>
      )}

      <Orb speaking={isSpeaking} live={live} coach={!!coach} />

      {/* dialogue */}
      <div className="dialogue">
        {coach ? (
          <div className="box coach">
            <div className="who">Coach Lin · in your ear</div>
            <p className="native">{coach.native}</p>
            <p className="english">{coach.english}</p>
          </div>
        ) : live && copLine ? (
          <div className="box cop">
            <div className="who">Officer Reyes</div>
            <p>{copLine}</p>
          </div>
        ) : null}
      </div>

      {live && !result && (
        <button className="quit" onClick={() => endSession()}>
          End stop
        </button>
      )}
      {live && <div className="mic">{isSpeaking ? 'Officer talking' : coach ? 'Coach talking' : 'Listening…'}</div>}

      {/* start screen */}
      {!started && (
        <div className="overlay">
          <div className="card">
            <div className="eyebrow">Voice practice for international students</div>
            <div className="logo big">First Stop</div>
            <p className="pitch">
              Your first US traffic stop, before it's real. Talk to the officer out loud. A coach in your ear helps in
              your language.
            </p>
            <label>
              Coach speaks
              <select value={language} onChange={(e) => setLanguage(e.target.value)}>
                {LANGUAGES.map((l) => (
                  <option key={l}>{l}</option>
                ))}
              </select>
            </label>
            <button className="go" onClick={begin}>
              Pull over
            </button>
            <p className="hint">Headphones on. Speak like you're really there.</p>
          </div>
        </div>
      )}

      {/* end screen */}
      {result && (
        <div className="overlay">
          <div className="card end">
            <div className={`stamp ${result.outcome}`}>{result.outcome === 'warning' ? 'Warning issued' : 'Ticket · $164'}</div>
            <div className="final">
              Score <b>{score}</b> · Strikes <b>{strikes}</b>
            </div>
            <p className="pitch">{result.summary}</p>
            <button
              className="go"
              onClick={() => {
                endSession()
                setStarted(false)
                setResult(null)
              }}
            >
              Try again
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default function App() {
  const [copLine, setCopLine] = useState('')
  return (
    <ConversationProvider
      onMessage={(m: { message?: string; source?: string; role?: string }) => {
        if (!m.message) return
        const fromUser = m.source === 'user' || m.role === 'user'
        if (!fromUser) setCopLine(m.message.replace(/\[[^\]]*\]\s*/g, ''))
      }}
      onError={(e: unknown) => console.error('conversation error', e)}
    >
      <Game copLine={copLine} />
    </ConversationProvider>
  )
}
