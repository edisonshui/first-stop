// Mixes every ElevenLabs clip onto one track using the demo timeline.
// Run from project root: node agent/mix-demo-audio.mjs
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

const tl = JSON.parse(readFileSync("web/src/demo-timeline.json", "utf8"));
const clips = [
  ["demo-audio/narration-intro.mp3", tl.intro, 1.0],
  ["web/public/siren.mp3", tl.siren, 0.7],
  ["demo-audio/narration-outro.mp3", tl.outro, 1.0],
  ["web/public/win.mp3", tl.end, 0.6],
];
for (const l of tl.lines) {
  clips.push([l.file, l.start, 1.0]);
  for (const ev of l.ev ?? []) if (ev[0] === "mark") clips.push([`web/public/${ev[2]}.mp3`, l.start + 0.15, 0.45]);
}
const args = ["-y"];
clips.forEach(([f]) => args.push("-i", f));
args.push("-i", "demo-audio/music-90s.mp3");
const parts = clips.map(([, t, v], i) => `[${i}:a]volume=${v},adelay=${Math.round(t * 1000)}|${Math.round(t * 1000)}[a${i}]`);
const m = clips.length;
parts.push(`[${m}:a]volume=0.14,afade=t=out:st=${Math.max(0, tl.total - 4)}:d=4[mus]`);
const inputs = clips.map((_, i) => `[a${i}]`).join("") + "[mus]";
parts.push(`${inputs}amix=inputs=${m + 1}:normalize=0:duration=longest,atrim=0:${tl.total}[out]`);
args.push("-filter_complex", parts.join(";"), "-map", "[out]", "-ar", "44100", "-ac", "2", "demo-audio/demo-mix.m4a");
execFileSync("ffmpeg", args, { stdio: "ignore" });
console.log("mixed", clips.length + 1, "tracks,", tl.total, "s");
