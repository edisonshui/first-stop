// Voices every line of the scripted demo with ElevenLabs and writes a timeline.
// Run from project root: node --env-file=.env agent/make-demo-audio.mjs
import { writeFileSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";

const KEY = process.env.ELEVENLABS_API_KEY;
const H = { "xi-api-key": KEY, "content-type": "application/json" };
const OUT = "demo-audio/lines";
mkdirSync(OUT, { recursive: true });

const COP = "FhRTgCHNMzxFSs5x0t19";
const COACH = "nJ14fTkVor4JQyzLHmAW";

async function designStudent() {
  const d = await fetch("https://api.elevenlabs.io/v1/text-to-voice/design", {
    method: "POST", headers: H,
    body: JSON.stringify({
      voice_description: "A nervous 19-year-old college student who moved to the US from China last year. Soft-spoken, polite, speaks English carefully with a light Mandarin accent. Natural and realistic.",
      text: "Um, sorry officer, I'm a little nervous. This is my first time getting pulled over in America. My license is in the glovebox. May I reach for it? Thank you, officer, I'll slow down.",
    }),
  }).then((r) => r.json());
  const gid = d.previews?.[0]?.generated_voice_id;
  if (!gid) return "TX3LPaxmHKxFdv7VOQHJ";
  const c = await fetch("https://api.elevenlabs.io/v1/text-to-voice", {
    method: "POST", headers: H,
    body: JSON.stringify({ voice_name: "Student Wei (designed)", voice_description: "Nervous young international student, light Mandarin accent.", generated_voice_id: gid }),
  }).then((r) => r.json());
  return c.voice_id ?? "TX3LPaxmHKxFdv7VOQHJ";
}

const STUDENT = process.env.STUDENT_VOICE || (await designStudent());
console.log("student voice", STUDENT);

// who: cop | student | coach. ev: visual events at the start of the line.
const script = [
  { who: "cop", text: "Evening. Do you know why I pulled you over tonight?" },
  { who: "student", text: "Um... sorry. My English is... not so good." },
  { who: "coach", text: "别紧张。警察在问你：你知道他为什么让你停车吗？你可以用简单的英语回答。", en: "He's asking if you know why he stopped you. You can say: \"No, officer, I'm not sure.\"", mistake: "language help" },
  { who: "student", text: "No, officer. I'm not sure." },
  { who: "cop", text: "You were doing forty-seven in a thirty-five. License and registration." },
  { who: "student", text: "Okay, okay, let me just grab it from my glovebox..." },
  { who: "cop", text: "Whoa! Hands on the wheel!", ev: [["mark", "asked_before_reaching", "fail"]] },
  { who: "coach", text: "先别动。在美国，警察让你拿东西之前，要先告诉他东西在哪里，然后问他可不可以拿。双手一直放在方向盘上。", en: "Don't reach yet. Tell the officer where it is and ask first. Keep both hands on the wheel.", mistake: "reached without asking" },
  { who: "cop", text: "Let's try that again. Where's your license?" },
  { who: "student", text: "It's in the glovebox. May I reach for it?", ev: [["mark", "hands_visible", "pass"]] },
  { who: "cop", text: "Go ahead. Slowly.", ev: [["mark", "asked_before_reaching", "pass"]] },
  { who: "student", text: "Here you go, officer.", ev: [["mark", "showed_documents", "pass"]] },
  { who: "cop", text: "Stay in the car. I'll be right back.", gapAfter: 1.6 },
  { who: "cop", text: "Alright. I'm letting you off with a written warning. Slow down on Green Street.", ev: [["mark", "stayed_in_car", "pass"]] },
  { who: "student", text: "Thank you, officer. I will.", ev: [["mark", "answered_calmly", "pass"]] },
  { who: "cop", text: "Drive safe.", ev: [["end", "warning", "You stayed calm, asked before reaching, and fixed your mistake."]] },
];

const voiceFor = { cop: COP, student: STUDENT, coach: COACH };
const dur = (f) => parseFloat(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]).toString());

const jobs = script.map((l, i) => async () => {
  const f = `${OUT}/${String(i).padStart(2, "0")}-${l.who}.mp3`;
  const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceFor[l.who]}?output_format=mp3_44100_128`, {
    method: "POST", headers: H, body: JSON.stringify({ text: l.text, model_id: "eleven_v4" }),
  });
  if (!r.ok) throw new Error(`${i} ${r.status} ${await r.text()}`);
  writeFileSync(f, Buffer.from(await r.arrayBuffer()));
  l.file = f;
});
for (let k = 0; k < jobs.length; k += 4) await Promise.all(jobs.slice(k, k + 4).map((j) => j()));

// timeline (seconds from video start)
const INTRO = dur("demo-audio/narration-intro.mp3");
let t = 1.0 + INTRO + 0.6; // narration over start screen, then "Pull over"
const timeline = { pullOver: t, siren: t, lines: [] };
t += 4.0; // siren
for (const l of script) {
  const d = dur(l.file);
  timeline.lines.push({ ...l, start: +t.toFixed(2), dur: +d.toFixed(2) });
  t += d + (l.gapAfter ?? (l.who === "coach" ? 0.8 : 0.45));
}
timeline.end = +(t + 0.6).toFixed(2);
timeline.outro = +(timeline.end + 1.2).toFixed(2);
timeline.total = +(timeline.outro + dur("demo-audio/narration-outro.mp3") + 1.5).toFixed(2);
timeline.intro = 1.0;
writeFileSync("web/src/demo-timeline.json", JSON.stringify(timeline, null, 2));
console.log("total seconds", timeline.total);
