# Video consults: going live

A video consult is a one-off, one-hour video call (S$50) between someone training on their own and a CoachFlow trainer. The code is
live on `main`, but **nothing is switched on** until the pieces below are in place. Until then Admin > Consults says "Consults aren't
switched on yet" and solo users see "Consults are coming soon". Nothing breaks.

## What it needs

| Piece | Where | Status (4 Dec 2026) |
|---|---|---|
| `DAILY_API_KEY` | Vercel, Production | **missing** |
| Stripe Connect enabled on the live account, and `CONNECT_ENABLED=1` | Stripe dashboard, then Vercel | **missing** (same switch as coach card payments, see `PAYMENTS-SETUP.md`) |
| `STRIPE_CONNECT_WEBHOOK_SECRET` | Vercel, Production | missing (from the Connect webhook in `PAYMENTS-SETUP.md`) |
| The normal Stripe webhook (`/api/stripe/webhook`) | already set up | done |
| `APP_URL` = `https://coachflow.pro` | Vercel, Production | added 3 Dec (value not checked) |
| Terms and Privacy mention consults | in the code | done (4 Dec, still a draft until a lawyer reads it) |
| Trainers connect their Stripe account | each coach, Settings > Payments | needed before they can be paid |

## 1. Daily (the video)

1. Create an account at daily.co. Note the plan's free minutes: a consult uses 2 people x 60 minutes of participant time.
2. Developers > API keys > copy the key.
3. Vercel > the `coachflow` project > Settings > Environment Variables > add `DAILY_API_KEY` (Production, mark Sensitive). Redeploy.

CoachFlow creates a private room per consult (2 people max, closes itself at the hour, no recording) and gives each person their own
short-lived token. You do not set up rooms or domains.

## 2. Stripe: the one open question

Money flow: the person's card is **held** (manual capture) on the CoachFlow platform account; when a trainer accepts it is captured; 48 hours
after the consult S$35 is **transferred** to the trainer's connected Stripe account (separate charges and transfers); S$15 stays with CoachFlow.

Stripe's docs list *Standard* connected accounts (what coaches connect today) as supporting **"direct charges" only**, and list
"separate charges and transfers" under Express and Custom. The pages do not say outright whether a transfer to a Standard account is
refused. It has to be confirmed before real money moves:

- **Test it (recommended):** use Stripe **test mode** keys on a Vercel Preview deployment (or locally with `.env.local`), with
  `DAILY_API_KEY` set. Connect a test coach in Settings > Payments, book a consult as a solo test user with card `4242 4242 4242 4242`,
  accept it as the coach, end it, then in Admin > Consults make the payout due now. If the transfer succeeds in Stripe's test dashboard,
  the design works. If Stripe refuses ("destination account ... capabilities" or similar), see the fallbacks below.
- **Or ask Stripe** (Dashboard > Help > Contact support): *"We are a Singapore Connect platform. Our connected accounts are Standard
  accounts. We take a payment on the platform account (separate charge, manual capture) and later send part of it with
  `POST /v1/transfers` and `destination=acct_...`. Is that supported for Standard accounts in Singapore, and does it need the
  `transfers` capability or any approval?"*

**If it is not allowed**, pick one (tell me and I build it): (a) trainers who take consults onboard as **Express** accounts; or
(b) **manual payouts**: CoachFlow keeps the S$35 and shows a "payouts due" list that you pay by PayNow or bank transfer.

## 3. Switch on

1. Stripe: Connect enabled (live), Connect webhook added, `STRIPE_CONNECT_WEBHOOK_SECRET` set.
2. Vercel: `DAILY_API_KEY`, `CONNECT_ENABLED=1`. Redeploy.
3. Admin > Consults no longer shows the "not switched on" notice.
4. **Turning on Connect also turns on card payments from clients to coaches** (`PAYMENTS-SETUP.md`), not just consults.
5. Do one real S$50 test with your own card and a second account, then refund it in Stripe if you like.

## Rules built in (so you know what will happen)

- S$50 flat, one hour, starts when a trainer accepts. First trainer to accept takes it.
- No trainer within 30 minutes: the hold is released, the person is never charged.
- Under-18s can't book. 6 requests a day per person. Anyone can be blocked from Admin.
- Either side can report until the trainer is paid. You decide refunds and suspensions in Admin > Consults.
- The trainer always sees the person's goal, AI plan and last few workouts; their health answers only if they switch it on.

## Tests

`runconsult.mjs` in the working folder runs 29 unit and 121 end-to-end checks against stand-ins for Daily and Stripe (all passing on 4 Dec).
Stand-ins can't prove Stripe's real rules, which is why step 2 is a real test-mode run.
