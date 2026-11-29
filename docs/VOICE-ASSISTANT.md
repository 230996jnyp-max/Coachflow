# Voice assistant (solo users)

A mic button and typed box on the home screen of people who train on their own (a client account with no coach). It answers from their
own data. What the local parser knows is free and uses no AI. Anything else goes to Claude, but only for someone who bought the
**AI assistant plan** (S$30 a month, or S$50 with the AI trainer).

Not offered to coaches, gyms or the clients of a coach (`POST /api/voice-assistant` answers 403).

## Local commands (free, no AI)

| Say | Does |
|---|---|
| "What's my workout today?" | Today's planned workout, any workout in progress, missed workouts |
| "Start my workout" / "Finish my workout" | Starts a workout (from today's plan if there is one) / logs the one in progress |
| "Show my progress" | This week, streak, total workouts, latest workout and weight |
| "Log my weight 72.5" (also "I weigh 72 kilos", "160 pounds") | A body-weight check-in for today, and which way it moved |
| "What did I do last workout?" | The most recent finished workout |
| "What's my plan today?" | Today's workout from the AI trainer plan. **Needs the AI trainer plan** once `AI_PLANS_ENFORCED=1` |

Credits and "book my coach" have no meaning without a coach; they reply with a short explanation.

**Pain or injury** ("my knee hurts", "chest pain"...) always gets a fixed safety message, in the AI trainer's own words. It is never parsed as a
command and never sent to an AI model.

## Claude (AI assistant plan)

When the parser doesn't know what was said, someone with the AI assistant plan gets Claude (`claude-haiku-5-5`, `src/lib/server/voiceModel.ts`).

- **Seven tools, all on the person's own data, none takes a name or id:** today's workout, start workout, finish workout, progress, last workout,
  log weight, today's AI trainer plan (this one still needs the AI trainer plan). Claude never sees ids, emails or phone numbers.
- **One change per request** (start, finish or log weight), and a **daily cap of 100 questions per person** (`VOICE_CLAUDE_PER_DAY`).
  Failed calls are given back. Over the cap, the basic commands still work.
- **Off-topic questions** get one sentence saying it only helps with training. No medical advice.
- **Any failure** (no key, 401, 429, network, timeout) falls back to "I didn't catch that" with the examples. The key is only read on the server from
  `ANTHROPIC_API_KEY` and is never logged.
- **Not used** unless the person has the plan: when `AI_PLANS_ENFORCED` is off nobody gets Claude, so setting the key early costs nothing.
- Every answer is recorded in the owner's AI usage tracker as "AI voice assistant".
- Cost: measured at about 1.4k to 2.9k input and 50 to 150 output tokens per question. At `claude-haiku-5-5`'s price ($0.10 / $0.50 per million tokens)
  that is about US$0.0004 a question, so even the 100-a-day cap is about US$1.1 a month against S$30.
- What someone says is sent to Anthropic when Claude answers. Say so in the privacy policy before switching this on.

## Code

- `src/lib/voice/parse.ts`: the parser (Asia/Singapore days and times). Also holds the trainer commands, which are not reachable from the route yet.
- `src/lib/server/voice.ts`: the server tools. Same data paths as the app (`loadTraining`, `loadBody`, `putMetric`, `putWorkout`, `trainerView`).
- `src/lib/server/voiceModel.ts`: the Claude fallback.
- `src/app/api/voice-assistant/route.ts`: signs the person in, checks they are solo, handles pain, runs a tool or Claude.
- `src/components/voice/VoiceAssistant.tsx`, mounted in `src/components/home/PersonalHome.tsx`.
- Local test data: `POST /api/dev/seed-voice` (dev-only, not in git), then log in as `solotrainee` / `Demo1234!`.

## To switch on

1. `AI_PLANS_ENFORCED=1` (and the Stripe setup in `docs/` for the plans).
2. `ANTHROPIC_API_KEY=...` in Vercel (Production). Without it the assistant stays local-only.

## Not built yet

- Voice sign-up (`VoiceSignup.tsx`), and voice for coaches and gyms.
- Speech recognition is the browser's (Chrome on desktop and Android). It is unreliable in the iPhone app, so the typed box is always shown.
