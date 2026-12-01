## Inspiration
For a lot of international students, the first time they get pulled over in America is also the first time they learn how it works here: stay in the car, keep your hands on the wheel, don't reach for anything until the officer asks. Getting that wrong is scary, and nobody practices it. We wanted a way to rehearse that moment out loud, with help in your own language, before it happens for real.

## What it does
You talk out loud to **Officer Reyes**, a voice agent running a realistic night-time stop. When you slip up (reaching for the glovebox, getting out, arguing), he reacts like a real officer. Then **Coach Lin** cuts in and explains what to do and why in your language. If you say you don't speak English, the coach translates his question and gives you a simple English line to answer with. Objectives tick off live, mistakes cost strikes, and you leave with a warning or a ticket.

Scoring is simple:

$$\text{score} = 100 \times (\text{objectives passed}), \qquad \text{outcome} = \begin{cases} \text{warning} & \text{if uncorrected mistakes} \le 1 \\ \text{ticket} & \text{otherwise} \end{cases}$$

## How we built it
- **ElevenAgents**: Officer Reyes is a conversational agent (speech in, LLM, speech out) on Eleven v4 Turbo.
- **Client tools**: the agent drives the screen itself. It calls `coach` when you make a mistake, `mark_item` to tick objectives, and `end_stop` for the verdict.
- **Dynamic variables**: the language you pick is passed into the prompt, so the coach speaks it.
- **Voice Design**: the trooper, the coach, and the AI student in the demo were all designed from text descriptions.
- **Text to Speech (Eleven v4)**: Coach Lin's lines in Mandarin and other languages, served from a small server route so the API key never reaches the browser.
- **Sound Effects**: the siren, the objective ding, the strike buzzer, and the win jingle.
- **Music**: the demo soundtrack.
- **Web app**: React + TypeScript + Vite with the ElevenLabs React SDK.

Every sound in the demo video is ElevenLabs: the officer, the student, the coach, the narrator, the effects and the music.

## Challenges we ran into
- **Two voices talking at once.** The officer kept talking while the coach explained. We fixed it by waiting for the officer to finish his sentence, then muting the agent and the mic while the coach speaks.
- **"I don't speak English" counted as a mistake.** Our first prompt treated it as failing the stop. We added a separate "language help" path where the coach translates instead of penalizing you.
- **Voices sounded robotic.** Stock voices felt flat for a tense scene, so we designed custom voices and lowered stability for more emotional range.
- **Recording the demo.** Our first screen recorder crashed mid-take, so we re-recorded in headless Chrome and synced the separately mixed soundtrack to the first frame of the video.
- **Rate limits.** Generating 16 voiced lines at once hit the concurrency limit, so we batched them four at a time.

## What we learned
- Client tools are the most powerful part of an agent: once the agent can change the screen, the conversation becomes a game.
- Prompt structure matters. Short sections for personality, tone, and goal, plus an explicit "this step is important" line, made the officer catch mistakes far more reliably.
- With Voice Design you can cast characters from a sentence, which changes how a demo feels more than any UI work.

## What's next
More scenarios (renting a car abroad, a fender bender, a checkpoint), more languages, and a version for driving-test practice.
