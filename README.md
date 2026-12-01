# First Stop

Practice your first US traffic stop before it's real: talk to an AI officer out loud, and a coach in your ear explains your mistakes in your own language.

Built in 2 hours at the Agentic AI @ UIUC x ElevenLabs Voice Agents Build Night (Nov 30, 2026).

## ElevenLabs features
- ElevenAgents (Officer Reyes) with client tools that drive the UI: `coach`, `mark_item`, `end_stop`
- Dynamic variables for the coach's language
- Voice Design for the officer, the coach, and the demo's AI student
- Text to Speech (Eleven v4) for the coach
- Sound Effects (siren, ding, buzzer, jingle) and Music (demo soundtrack)

## Run it
1. Put `ELEVENLABS_API_KEY=...` in `.env` at the repo root (never commit it).
2. `node --env-file=.env agent/create-agent.mjs` creates the agent and writes `web/src/agent.json`.
3. `cd web && npm install && npm run dev`, then open the page with headphones on.

`/?demo` plays the scripted demo used for the video (`agent/make-demo-audio.mjs` and `agent/mix-demo-audio.mjs` build its audio).
