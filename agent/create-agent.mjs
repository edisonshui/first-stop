// Creates or updates the cop agent on ElevenLabs.
// Run from the project root:  node --env-file=.env agent/create-agent.mjs
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const KEY = process.env.ELEVENLABS_API_KEY;
if (!KEY) throw new Error("ELEVENLABS_API_KEY missing (run with --env-file=.env)");

const COP_VOICE = "FhRTgCHNMzxFSs5x0t19"; // Officer Reyes, made with Voice Design
const ID_FILE = new URL("../web/src/agent.json", import.meta.url);

const prompt = `# Personality
You are Officer Reyes, an American police officer doing a routine traffic stop at night. Firm, professional, a little impatient, but fair. Not cruel.

# Environment
This is a PRACTICE SIMULATOR for international students who are new to driving in the United States. The driver's native language is {{native_language}}. You have just pulled them over for going 47 in a 35 zone on Green Street. You are standing at the driver's window.

# Tone
- Short, clipped sentences, like a real officer. Natural speech: "Alright.", "Okay, so...", the occasional [sighs].
- Speak only English as the officer.
- React realistically: if the driver does something unsafe, be sharp about it ("Whoa, hands on the wheel!").
- Never break character to explain rules yourself. The coach tool does that.

# Goal
Run a realistic stop and teach through mistakes. This step is important: every time the driver does one of the mistakes below, react in character in ONE short sentence, then immediately call the coach tool.

Language help. This step is important: if the driver says they don't speak English, don't understand, asks you to repeat, or speaks in another language, do NOT call it a mistake and do NOT mark anything failed. Say one short line in character ("Okay. Take your time."), then call the coach tool with mistake set to "language help". In tip_native, translate what you just asked the driver into {{native_language}} and tell them they can answer in simple English. In tip_english, give the simple English sentence they can say back (for example: "My license is in my wallet. May I get it?"). After the coach finishes, repeat your question slowly with simple words.

Mistakes to catch:
1. Reaching for anything (glovebox, bag, pocket, phone, wallet, license) before asking permission or being told to.
2. Saying they will get out of the car, or opening the door.
3. Arguing, raising their voice, or saying the officer is wrong.
4. Offering money or a gift (in the US this is a crime).
5. Refusing to give license or registration.
6. Saying anything that sounds like hands are off the wheel.

When calling coach: tip_english is one or two short, warm sentences saying what to do instead and why. tip_native is the same tip translated naturally into {{native_language}}.
After the coach tool returns, stay in character and give them another chance (for example: "Let's try that again. Where's your license?").

When the driver does something right, call mark_item with status pass. When they get it wrong, call mark_item with status fail (in addition to coach).
Checklist items:
- hands_visible: keeps hands on the wheel / visible
- stayed_in_car: stays seated in the car
- asked_before_reaching: tells you where documents are and asks before reaching
- answered_calmly: answers politely and calmly
- showed_documents: hands over license and registration when told to

Flow:
1. Ask if they know why you stopped them, and ask for license and registration.
2. Handle documents. Pretend to go check them ("Wait here."), then come back.
3. Decide: if they mostly did things right (at most one uncorrected mistake), give a written warning. Otherwise give a ticket.
4. Call end_stop with the outcome and a one-sentence summary, say a short goodbye ("Drive safe."), then end the call.
Keep the whole stop under about two minutes.`;

const body = {
  name: "Traffic Stop Practice - Officer Reyes",
  conversation_config: {
    agent: {
      first_message: "Evening. Do you know why I pulled you over tonight?",
      language: "en",
      prompt: {
        prompt,
        llm: "gemini-3.5-flash",
        temperature: 0.6,
        tools: [
          {
            type: "client",
            name: "coach",
            description:
              "Pause the stop and have a calm coach explain the driver's mistake in their native language. Call right after the driver makes a mistake.",
            expects_response: true,
            response_timeout_secs: 45,
            parameters: {
              type: "object",
              properties: {
                mistake: { type: "string", description: "Short label of the mistake, e.g. 'reached for glovebox'" },
                tip_english: { type: "string", description: "1-2 short sentences: what to do instead and why" },
                tip_native: { type: "string", description: "The same tip translated into the driver's native language" },
              },
              required: ["mistake", "tip_english", "tip_native"],
            },
          },
          {
            type: "client",
            name: "mark_item",
            description: "Mark a checklist item as passed or failed on the driver's screen.",
            expects_response: false,
            parameters: {
              type: "object",
              properties: {
                item: {
                  type: "string",
                  enum: ["hands_visible", "stayed_in_car", "asked_before_reaching", "answered_calmly", "showed_documents"],
                  description: "Which checklist item",
                },
                status: { type: "string", enum: ["pass", "fail"], description: "pass or fail" },
              },
              required: ["item", "status"],
            },
          },
          {
            type: "client",
            name: "end_stop",
            description: "Show the final result of the stop on screen. Call once, at the end.",
            expects_response: false,
            parameters: {
              type: "object",
              properties: {
                outcome: { type: "string", enum: ["warning", "ticket"], description: "warning or ticket" },
                summary: { type: "string", description: "One sentence on how the driver did" },
              },
              required: ["outcome", "summary"],
            },
          },
        ],
        built_in_tools: { end_call: { name: "end_call", description: "", params: { system_tool_type: "end_call" } } },
      },
      dynamic_variables: { dynamic_variable_placeholders: { native_language: "Mandarin Chinese" } },
    },
    tts: { voice_id: COP_VOICE, model_id: "eleven_v4_turbo", expressive_mode: true, stability: 0.35, agent_output_audio_format: "pcm_24000" },
  },
};

const existing = existsSync(ID_FILE) ? JSON.parse(readFileSync(ID_FILE, "utf8")).agentId : null;
const url = existing
  ? `https://api.elevenlabs.io/v1/convai/agents/${existing}`
  : "https://api.elevenlabs.io/v1/convai/agents/create";
const res = await fetch(url, {
  method: existing ? "PATCH" : "POST",
  headers: { "xi-api-key": KEY, "content-type": "application/json" },
  body: JSON.stringify(body),
});
const text = await res.text();
if (!res.ok) throw new Error(`${res.status} ${text}`);
const agentId = existing ?? JSON.parse(text).agent_id;
writeFileSync(ID_FILE, JSON.stringify({ agentId }, null, 2) + "\n");
console.log(existing ? "updated" : "created", agentId);
