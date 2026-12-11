# JOY Business Bot

Telegram business bot — user documents pathay, channel e jay, admin Accept/Reject kore, user ke janano hoy.

## Flow

1. User `/start` dile **📄 Documents / Info** button ashe
2. Button e click kore pic / video / file / text pathale ta **sathe sathe channel e forward** hoy
3. Channel er message e user er **Name, UID, Username, Time** show kore + **✅ Accept / ❌ Reject** button thake
4. Admin **Accept** click korle user ke **✅ Success** notification jay
5. Admin **Reject** click korle user ke **❌ Failed** notification jay
6. Accept/Reject er por channel message e `✅ ACCEPTED` / `❌ REJECTED` likha hoy, button sore jay
7. Admin `/pending` dile pending submission er list pay

- Sudhu admin (ADMIN_ID) Accept/Reject korte pare; onno keu click korle "Only admin" alert ashe
- Ekbar decision hoye gele abar click korle "Already decided" ashe
- `/cancel` dile submission mode cancel hoy

## Tech

- **Vercel webhook** (polling na) — `api/webhook.js`, zero dependency, Node fetch only
- **Database: GitHub** — JOY Database API (`joy-database-api.vercel.app`) diye, data thake GitHub repo `MR-JOY-420-API/joy-database` e
  - Key: `bizdoc:<submissionId>` — user, type, channel message, status (pending/accepted/rejected)
  - Key: `bizdoc:state:<userId>` — user ekhon submission pathacche kina
  - DB down thakleo main flow cholbe (callback_data te user id thake) — DB sudhu record/status er jonno

## Setup

### 1. Bot banan (BotFather)

- Telegram e **@BotFather** → `/newbot` → name + username din
- Token ta paben — **token kokhono chat e diben na**

### 1b. Token koi bosaben (token.json)

Token alada file e thake — `token.json` (repo root):

- GitHub repo → `token.json` khulun → ✏️ Edit (pencil icon)
- `"BOT_TOKEN": ""` — `""` er vitore token paste korun, e.g. `"BOT_TOKEN": "123456:ABC..."`
- Commit korun — Vercel (import kora thakle) auto redeploy hobe
- ⚠️ Repo **PRIVATE** rakhben — token wala file public repo te gele token churi hobe

Vercel env `TELEGRAM_BOT_TOKEN` optional — token.json khali thakle env er token use hoy.

### 2. GitHub repo + push

- Repo: `MR-JOY-420-API/joy-business-bot` (private)
- Ei folder er sob file push korun

### 3. Vercel import

- Vercel → Add New Project → repo import korun
- Environment Variables:

| Name | Value | Note |
|---|---|---|
| `TELEGRAM_BOT_TOKEN` | BotFather token | optional — token.json e token bosale eta lagbe na; token.json khali thakle eta use hoy |
| `CHANNEL_ID` | `-1003892550960` | channel UID |
| `ADMIN_ID` | `6605056486` | je Accept/Reject korbe |
| `DB_API_URL` | `https://joy-database-api.vercel.app` | default etai |
| `DB_API_KEY` | JOY Database key | telegram-bot repo er `JOY/database.js` e ache, same key |
| `WEBHOOK_SECRET` | jekono secret string | optional, webhook verify er jonno |

- Deploy korun, URL paben: `https://joy-business-bot.vercel.app`

### 4. Webhook set korun

BotFather token diye (browser e khulun, `<TOKEN>` ar `<URL>` bodle nin):

```
https://api.telegram.org/bot<TOKEN>/setWebhook?url=<URL>/api/webhook&secret_token=<WEBHOOK_SECRET>
```

`{"ok":true}` ashle webhook set.

### 5. Bot ke channel e admin banan

- Channel → Administrators → Add → bot er username
- Permission: **Post Messages** ON (button click er jonno admin howa-i enough)
- Na banale channel e kichu jabe na

## Test

```bash
node /tmp/joy-bizbot-test.cjs   # local flow test (mocked Telegram + DB)
```

Local test e 15/15 pass (2026-12-11): /start, submit button, photo forward + caption (name/UID/username), Accept/Reject buttons, non-admin block, admin Accept → user Success, double-decision block, text submission, /pending.

## Files

- `token.json` — BotFather token (khali template; token paste korun, repo PRIVATE rakhben)
- `api/webhook.js` — Vercel entry, secret check, update handler
- `lib/bot.js` — sob logic: start, submit, forward, accept/reject, /pending
- `lib/tg.js` — Telegram Bot API wrapper (fetch)
- `lib/db.js` — JOY Database API client (GitHub-backed)
- `vercel.json` — webhook function maxDuration 60
