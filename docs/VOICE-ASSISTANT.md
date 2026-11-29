# Voice assistant (solo users)

A mic button and typed box on the home screen of people who train on their own (a client account with no coach). It answers from their
own data and runs **locally**: no AI model, no API key, no cost.

Not offered to coaches, gyms or the clients of a coach (`POST /api/voice-assistant` answers 403).

## Commands

| Say | Does |
|---|---|
| "What's my workout today?" | Today's planned workout, any workout in progress, missed workouts |
| "Start my workout" / "Finish my workout" | Starts a workout (from today's plan if there is one) / logs the one in progress |
| "Show my progress" | This week, streak, total workouts, latest workout and weight |
| "Log my weight 72.5" (also "I weigh 72 kilos", "160 pounds") | A body-weight check-in for today, and which way it moved |
| "What did I do last workout?" | The most recent finished workout |
| "What's my plan today?" | Today's workout from the AI trainer plan. **Needs the AI trainer plan** once `AI_PLANS_ENFORCED=1` |

Everything except the last one is free. Credits and "book my coach" have no meaning without a coach; they reply with a short explanation.

## Code

- `src/lib/voice/parse.ts`: the parser (Asia/Singapore days and times). Also holds the trainer commands, which are not reachable from the route yet.
- `src/lib/server/voice.ts`: the server tools. Same data paths as the app (`loadTraining`, `loadBody`, `putMetric`, `putWorkout`, `trainerView`). No name or id is ever taken from what was said.
- `src/app/api/voice-assistant/route.ts`: signs the person in, checks they are solo, runs the tool.
- `src/components/voice/VoiceAssistant.tsx`, mounted in `src/components/home/PersonalHome.tsx`.
- Local test data: `POST /api/dev/seed-voice` (dev-only, not in git), then log in as `solotrainee` / `Demo1234!`.

## Not built yet

- The Claude fallback for phrasings the parser does not know (it exists in the separate voice copy, `src/lib/server/voice-model.ts`, and is not merged on purpose). When it is added, gate it with `requireAiAccess(me, "assistant")` from `src/lib/server/aiPlan.ts`.
- Voice sign-up (`VoiceSignup.tsx`), and voice for coaches and gyms.
- Speech recognition is the browser's (Chrome on desktop and Android). It is unreliable in the iPhone app, so the typed box is always shown.
