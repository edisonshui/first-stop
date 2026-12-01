// Caps how much the public site can use the cop agent (and so your ElevenLabs credits).
// Run from project root: node --env-file=.env agent/limit-agent.mjs [--check]
import { readFileSync } from "node:fs";

const KEY = process.env.ELEVENLABS_API_KEY;
const { agentId } = JSON.parse(readFileSync(new URL("../web/src/agent.json", import.meta.url), "utf8"));
const url = `https://api.elevenlabs.io/v1/convai/agents/${agentId}`;
const H = { "xi-api-key": KEY, "content-type": "application/json" };

const LIMITS = { daily_limit: 10, agent_concurrency_limit: 1, bursting_enabled: false };

if (!process.argv.includes("--check")) {
  const r = await fetch(url, { method: "PATCH", headers: H, body: JSON.stringify({ platform_settings: { call_limits: LIMITS } }) });
  if (!r.ok) throw new Error(`${r.status} ${await r.text()}`);
}
const now = await fetch(url, { headers: H }).then((r) => r.json());
console.log("call_limits now:", JSON.stringify(now.platform_settings?.call_limits));
