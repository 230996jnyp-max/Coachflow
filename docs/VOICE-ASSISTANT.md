# Voice assistant

A mic button and typed box for everyone. It answers from what the signed-in person may already see in the app. What the local parser knows
is free and uses no AI. Anything else ("ask in your own words") goes to Claude, only for people who pay for it.

| Who | Where | Free commands | Asking in your own words (Claude) |
|---|---|---|---|
| Someone training on their own | Home (`PersonalHome`) | Their own workouts, progress, weight | **AI trainer plan**: S$30 a month, which includes asking in your own words (the old S$30 assistant plan and S$50 bundle are no longer sold; people who bought them keep them until they cancel) |
| A coach | Dashboard (`/trainer`) | Their day, clients, payments and credits, booking / moving / cancelling | **S$10 a month** for the coach, or included in their gym's plan |
| A gym's owner and admins | Gym portal overview (`/gym-admin`), plus their coach dashboard | The coach commands, plus the gym commands their role allows | **S$10 a month for the whole gym** (was S$30; gyms already subscribed stay on their S$30 price until they cancel and re-subscribe): owner, admins and every coach |
| A coach's client | Home (`/home`) | Their own day, credits, booking with their coach, workouts, progress, weight | Never (their coach is the person to ask) |

The app owner gets Claude free. **Nobody gets Claude, and nothing can be bought, until `AI_PLANS_ENFORCED=1`.** Until then everyone has the free commands.

A coach who pays their own S$10 stops being charged once their gym pays: their subscription is set to end at the end of the month they
already paid for (`cancel_at_period_end`), and they get a notice. This happens when the gym starts paying, and when a paying coach joins a
gym that already pays.

## Free commands

**Solo** (`parseVoiceCommand(text, now, "trainee")`)

| Say | Does |
|---|---|
| "What's my workout today?" | Today's planned workout, any workout in progress, missed workouts |
| "Start my workout" / "Finish my workout" | Starts a workout (from today's plan if there is one) / logs the one in progress |
| "Show my progress" | This week, streak, total workouts, latest workout and weight |
| "Log my weight 72.5" (also "I weigh 72 kilos", "160 pounds") | A body-weight check-in for today, and which way it moved |
| "What did I do last workout?" | The most recent finished workout |
| "What's my plan today?" | Today's workout from the AI trainer plan. **Needs the AI trainer plan** once `AI_PLANS_ENFORCED=1` |

**A coach's client**: the same, except "What's my plan today?" reads what their coach set, plus:

| Say | Does |
|---|---|
| "How many credits do I have left?" | Credits they can still book with |
| "Book a session with my coach for Tuesday 6pm" | Checks every booking rule (notice, open slot, credits, overlap, travel), reads it back; books on **Confirm** |

**A coach** (`parseVoiceCommand(text, now, "trainer")`)

| Say | Does |
|---|---|
| "What's my day look like?" / "What's on tomorrow?" | Sessions and classes on that day |
| "Who's next?" | The next session or class |
| "How is Sarah doing?" | Credits, next session, last workout, workouts in the last 7 days, pain reported in the last 14 days, open payments. No email or phone |
| "Who hasn't paid this week?" | Clients with a session this week who have no credits and no recent payment, or an unconfirmed order |
| "Who's running low on credits?" | Clients with one credit or fewer left to book with |
| "Book Sarah for Tuesday 6pm at Anytime Fitness" / "Move Sarah to Thursday 7pm" / "Cancel Sarah's session" | Read back first; changes only on **Confirm** |

**A coach's own training** (coaches, the platform owner and gym admins; free, local, never Claude). It is the same data as My training
(`/my-training`), private to them. Each phrase needs "my" or "own", so a client's weight or workout is never read as the coach's:

| Say | Does |
|---|---|
| "Start my workout" / "Finish my workout" / "Log my workout" | Starts their own workout / finishes the one in progress. A live workout of a client is never theirs |
| "Log my weight 72.5" (also "I weigh 73", "record my own weight 160 pounds") | A body-weight check-in on their own account, compared only with their own earlier ones |
| "Show my progress" / "How am I doing?" | Their own week, streak, total workouts, latest workout and weight (never a client's) |
| "What did I do last workout?" / "My last workout" | Their own most recent finished workout |

"Add Sarah's weight 70" and "Show Sarah's progress" still mean the client, as before.

**A gym's owner and admins**, each following the gym's roles and permissions:

| Say | Needs | Does |
|---|---|---|
| "What's on across the gym today?" / "Who's free now?" | `schedule.view` | Every coach's sessions (client first names only) and classes; who is free right now |
| "How full is tonight's HIIT?" / "Which classes are under half full this week?" | `schedule.view` | Places taken per class |
| "How did the coaches do this month?" | `hours.view` | Each coach's last 30 days: sessions, classes, attendance, no-shows |
| "How much did we take this month?" | owner only | Takings this month, totals per coach, and open payments. **Totals only**: a gym never sees a client's payments |

**Read back, then Confirm.** Booking, moving and cancelling never happen straight from what was heard. The server checks everything and
returns what would happen plus a token (sealed to that person, valid 5 minutes). The screen shows Confirm and Cancel. Confirm
(`POST { confirm: token }`) checks everything again and makes the change; the client is notified of a move or cancellation. A misheard name
can't book the wrong person, someone else's token is refused, and the same token twice can't double-book.

**Pain or injury** ("my knee hurts", "chest pain"...) is never a command and never goes to an AI model. Solo users and clients get a fixed
safety message (clients are also told to let their coach know). A coach asking about a client's pain is pointed to the client's health notes.

## Claude

When the parser doesn't know what was said and the person has Claude (`claude-haiku-5-5`, `src/lib/server/voiceModel.ts`):

- **Solo:** seven tools on their own data, none takes a name or id: today's workout, start, finish, progress, last workout, log weight, today's
  AI trainer plan.
- **Coach:** their schedule (any day), next up, a client's summary, unpaid clients, low-credit clients, and `proposeBooking` / `proposeMove` /
  `proposeCancel`, which **only propose**: the coach still taps Confirm. Gym owners and admins also get the gym tools their role allows
  (`gymSchedule`, `classFill`, `coachPerformance`, `gymMoney`); a tool it wasn't given is refused.
- Claude never sees ids, emails or phone numbers. Dates and times it passes are checked (YYYY-MM-DD, HH:MM) before use.
- **One change or proposal per request**, and a **daily cap of 100 questions per person** (`VOICE_CLAUDE_PER_DAY`). Failed calls are given
  back. Over the cap, the free commands still work.
- **Off-topic questions** get one sentence saying what it can help with. No medical advice. Tool results are treated as data, not instructions.
- **Any failure** (no key, 401, 429, network, timeout) falls back to "I didn't catch that" with the examples. The key is read only on the server
  from `ANTHROPIC_API_KEY` and is never logged.
- Every answer is recorded in the owner's AI usage tracker as "AI voice assistant".
- Cost: about 1.4k to 3k input and 50 to 150 output tokens per question, about US$0.0004 at Haiku 5.5's price. Even the 100-a-day cap is about
  US$1.1 a month, against S$10.
- **Privacy:** what someone says, and the tool results (for a coach: their clients' names, sessions, credits, recent workouts and pain scores), are
  sent to Anthropic when Claude answers. Say so in the privacy policy before switching this on.

## Billing (coach and gym plans)

- `src/lib/voicePlan.ts`: prices (`VOICE_PLAN_CENTS`: COACH 1000, GYM 1000), who pays (`claudeViaFor`: owner, then gym, then coach).
- `src/lib/server/voicePlan.ts`: `voiceAccess(me)` (what someone gets, read by the route and the screens), Stripe Checkout and portal, and
  the webhook handler (`handleVoicePlanEvent`, called from `billing.handleStripeEvent`). One subscription per coach (keyed by user id) or
  per gym (keyed by gym id) in the `voice_plans` table. Prices are created on first use with lookup keys `coachflow_voice_coach_1000_sgd`
  and `coachflow_voice_gym_1000_sgd` (the old `coachflow_voice_gym_3000_sgd` price stays for existing subscribers). Only the gym's owner can buy or manage the gym plan.
- `GET /api/voice-plan`: what the signed-in person gets. `POST /api/voice-plan { action: "checkout" | "portal", kind: "COACH" | "GYM" }`.
- Checkout returns to `/trainer?voice=success` or `/gym-admin?voice=success`. A late payment keeps Claude until the paid month ends.

## Speech to text (Whisper)

The mic turns speech into text with **OpenAI Whisper large-v3, served by Groq** (`whisper-large-v3`, ~US$0.111 per audio hour, roughly US$0.0003 per command), and the text then goes through the same parser as typing. The browser's own SpeechRecognition is the fallback.

- Client (`VoiceAssistant.tsx`): `GET /api/voice-assistant/transcribe` says `{ available, model }` (false with no keys, or for under-18s). If available the mic uses `getUserMedia` + `MediaRecorder` (webm/opus, or mp4 on Safari/iPhone), a level meter stops it after 1.2 s of quiet, 6 s of no speech, or 12 s total, then uploads the clip. If the upload answers 503/403/502/504 the component switches to the browser's recognition.
- Server (`api/voice-assistant/transcribe/route.ts`, `lib/server/whisper.ts`): same-origin + signed in, **under-18s refused (403 `minor`)**, 503 `no_stt` with no keys, 2 MB limit, file type checked by its first bytes (`sniffAudio`), 20 a minute / 400 a day per person and 1800 a day overall. The recording is never stored or logged.
- Accuracy: English, temperature 0, a vocabulary prompt of command words (no names). `cleanTranscript` drops Whisper's invented text on silence (low speech probability, repeats, "Thank you", "Thanks for watching").
- Keys (`aiKeys.voiceKeys`): `GROQ_VOICE_KEYS`, else the spare keys `GROQ_KEY_2/3/4`, tried first; the main `GROQ_API_KEY(S)` are only a last resort. A key that is rate limited or rejected is skipped for a while.
- Tests (scratchpad, not in git): `unit_whisper.mts`, `e2e_whisper.mjs` (stand-in Groq via `GROQ_FAKE_AUDIO_URL`, local test mode only), `e2e_whisper_nokey.mjs`.

## Code

- `src/lib/voice/parse.ts`: the parser (Asia/Singapore days and times), role-aware so a client can never produce a coach's command.
- `src/lib/server/voice.ts`: own-data tools (solo and clients) and the coach's client lookup.
- `src/lib/server/voiceStaff.ts`: coach and gym tools, read-back (`prepareBook`, `prepareMove`, `prepareCancel`, `prepareOwnBook`) and `confirmVoice`.
- `src/lib/server/voiceModel.ts`: the Claude loop (`runVoiceModel` solo, `runStaffVoiceModel` coach and gym).
- `src/app/api/voice-assistant/route.ts`: signs the person in, picks their commands, handles pain, runs a command, a confirmation or Claude.
- `src/components/voice/VoiceAssistant.tsx`: one component for everyone; examples, the Confirm box and the plan strip follow `GET /api/voice-plan`.
- Local test data: `POST /api/dev/seed-voice` (dev-only, not in git), then log in as `solotrainee` / `Demo1234!`.

## To switch on

1. `AI_PLANS_ENFORCED=1` (and the Stripe setup in `docs/` for the plans). This also puts the coach and gym plans on sale.
2. `ANTHROPIC_API_KEY=...` in Vercel (Production). Without it the assistant stays local-only.

## Not built yet

- Voice sign-up (`VoiceSignup.tsx`).
- Speech recognition is the browser's (Chrome on desktop and Android). It is unreliable in the iPhone app, so the typed box is always shown.
