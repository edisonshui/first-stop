// Scripted playback of the app for the demo video. Open /?demo, then call window.__go().
// Visuals only; the soundtrack is mixed separately from the same timeline.
import { useEffect, useRef, useState } from 'react'
import tl from './demo-timeline.json'
import './App.css'

const ITEMS = [
  { id: 'hands_visible', label: 'Hands on the wheel' },
  { id: 'stayed_in_car', label: 'Stay in the car' },
  { id: 'asked_before_reaching', label: 'Ask before reaching' },
  { id: 'answered_calmly', label: 'Answer calmly' },
  { id: 'showed_documents', label: 'Hand over license' },
]
const LABEL: Record<string, string> = Object.fromEntries(ITEMS.map((i) => [i.id, i.label]))

type Line = { who: string; text: string; en?: string; mistake?: string; ev?: (string | number)[][]; start: number; dur: number }
const lines = tl.lines as Line[]

export default function Demo() {
  const [t, setT] = useState(-1)
  const orbRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let raf = 0
    let t0 = 0
    ;(window as unknown as { __go: () => void }).__go = () => {
      t0 = performance.now()
      const tick = () => {
        const now = (performance.now() - t0) / 1000
        setT(now)
        raf = requestAnimationFrame(tick)
      }
      raf = requestAnimationFrame(tick)
    }
    return () => cancelAnimationFrame(raf)
  }, [])

  // derive state at time t
  const current = lines.find((l) => t >= l.start && t < l.start + l.dur + (l.who === 'coach' ? 0.7 : 0.4))
  const lastCop = [...lines].reverse().find((l) => l.who !== 'coach' && t >= l.start)
  const checks: Record<string, string> = {}
  let score = 0
  let strikes = 0
  let toast: { kind: string; text: string; at: number } | null = null
  let result: { outcome: string; summary: string } | null = null
  for (const l of lines) {
    if (t < l.start) break
    for (const ev of l.ev ?? []) {
      if (ev[0] === 'mark') {
        const [, item, st] = ev as string[]
        if (checks[item] !== st) {
          checks[item] = st
          if (st === 'pass') score += 100
          else strikes += 1
          toast = { kind: st, text: st === 'pass' ? `+100  ${LABEL[item]}` : `Strike  ${LABEL[item]}`, at: l.start }
        }
      }
      if (ev[0] === 'end' && t >= tl.end) result = { outcome: ev[1] as string, summary: ev[2] as string }
    }
  }
  if (toast && t - toast.at > 2.2) toast = null
  const started = t >= tl.pullOver
  const live = started && t < tl.end
  const coach = current?.who === 'coach' ? current : null
  const speaking = !!current && t < current.start + current.dur

  // orb level: fake a voice envelope while someone is talking
  useEffect(() => {
    const v = speaking ? 0.25 + 0.2 * Math.abs(Math.sin(t * 11)) * Math.abs(Math.sin(t * 3.3)) : 0.02
    orbRef.current?.style.setProperty('--level', v.toFixed(3))
  })

  if (t < 0) return <div style={{ position: 'fixed', inset: 0, background: '#000' }} />

  const sub = current && current.who !== 'coach' ? current : lastCop && live && !coach ? lastCop : null

  return (
    <div className={`game ${started && !result ? 'flashing' : ''}`} style={new URLSearchParams(location.search).has('inset') ? { bottom: 87 } : undefined}>
      <div className="hud-top">
        <div className="brand">
          <span className="logo">First Stop</span>
          <span className="sub">Scenario 01 · Green St · 47 in a 35</span>
        </div>
        <div className="stats">
          <div className="score"><span>Score</span><b>{score}</b></div>
          <div className="strikes"><span>Strikes</span><b>{[0, 1, 2].map((i) => <i key={i} className={i < strikes ? 'hit' : ''} />)}</b></div>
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

      {toast && <div key={toast.at} className={`toast ${toast.kind}`}>{toast.text}</div>}

      <div ref={orbRef} className={`orb ${live ? 'live' : ''} ${coach ? 'coaching' : ''}`}><div className="orb-core" /></div>

      <div className="dialogue">
        {coach ? (
          <div className="box coach" key={coach.start}>
            <div className="who">Coach Lin · in your ear</div>
            <p className="native">{coach.text}</p>
            <p className="english">{coach.en}</p>
          </div>
        ) : sub ? (
          <div className="box cop" key={sub.start}>
            <div className="who">{sub.who === 'cop' ? 'Officer Reyes' : 'You (AI student)'}</div>
            <p style={sub.who === 'student' ? { color: '#57564f', fontStyle: 'italic' } : undefined}>{sub.text}</p>
          </div>
        ) : null}
      </div>

      {live && <div className="mic">{coach ? 'Coach talking' : current?.who === 'cop' ? 'Officer talking' : current?.who === 'student' ? 'Student talking' : 'Listening…'}</div>}

      {!started && (
        <div className="overlay">
          <div className="card">
            <div className="eyebrow">Voice practice for international students</div>
            <div className="logo big">First Stop</div>
            <p className="pitch">Your first US traffic stop, before it's real. Talk to the officer out loud. A coach in your ear helps in your language.</p>
            <label>Coach speaks<select defaultValue="Mandarin Chinese"><option>Mandarin Chinese</option></select></label>
            <button className="go" style={t > tl.pullOver - 0.6 ? { transform: 'scale(0.96)' } : undefined}>Pull over</button>
            <p className="hint">Every voice in this demo is made with ElevenLabs.</p>
          </div>
        </div>
      )}

      {result && (
        <div className="overlay">
          <div className="card end">
            <div className={`stamp ${result.outcome}`}>{result.outcome === 'warning' ? 'Warning issued' : 'Ticket · $164'}</div>
            <div className="final">Score <b>{score}</b> · Strikes <b>{strikes}</b></div>
            <p className="pitch">{result.summary}</p>
            {t >= tl.outro && (
              <p className="hint" style={{ maxWidth: 460 }}>
                Built with ElevenAgents, client tools, Voice Design, Text to Speech, Sound Effects and Music.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
