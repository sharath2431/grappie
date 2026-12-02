# Grappie – AI Interview Coach (English & German)

[![CI](https://github.com/sharath2431/grappie/actions/workflows/ci.yml/badge.svg)](https://github.com/sharath2431/grappie/actions/workflows/ci.yml)
![License: MIT](https://img.shields.io/badge/license-MIT-blue)
![TypeScript](https://img.shields.io/badge/TypeScript-5-blue)

> **Grappie is an AI interview coach for English and German job interviews.**
> Upload your resume and a job ad → Grappie asks about *your* projects, listens to your spoken answers, asks follow-up questions like a real interviewer, and rates every answer with a tip and an example of a strong answer.

**▶ Try it live: [grappie-lilac.vercel.app](https://grappie-lilac.vercel.app)** (free account, works best in Chrome)

### In one minute

| | |
|---|---|
| **What it does** | Realistic interview practice in **English or German**: questions from your resume and the job ad, **voice answers**, **follow-up questions**, **AI rating** of every answer (relevance, STAR structure, specificity, clarity), speaking pace, filler words and **eye contact measured on your device**. |
| **Extra tools** | **German application coach** (CV + cover letter vs. a German job ad: requirements met / missing, German conventions, better phrasing) and an **AI evaluation lab** that measures how reliable the AI judge is. |
| **Built with** | React 18 · TypeScript · Express 5 · Supabase (Auth, PostgreSQL, Row Level Security) · OpenRouter (free LLMs) · Web Speech API · MediaPipe · Vercel |
| **Engineering** | 61 unit/API tests + 9 browser tests with an accessibility check (axe), run by GitHub Actions on every push · Docker · API key only on the server · automatic switch to a backup AI model when a model is busy · prompt-injection fencing · validated AI output (Zod) |
| **My role** | v1 built during my AI Engineer internship (OneDayCoder, 2025); v2 rebuilt and extended by me with an AI coding assistant (see the honest note below). |

<details>
<summary><b>How an interview works (5 steps)</b></summary>

1. Upload your **resume** and (optionally) a **job description**.
2. Grappie asks **questions about your real projects** and the job's requirements, and reads them aloud.
3. You **answer by voice**; your words are written down live (you can correct them or type).
4. If an answer is vague, Grappie asks a **follow-up question**, like a real interviewer.
5. You get a **report**: every answer rated with a tip and an **example of a strong answer**; any question can be **practised again** with one click.

</details>

**Stack:** React 18 · TypeScript · Vite · Tailwind CSS · Node.js + Express 5 · Supabase (Auth + PostgreSQL, Row Level Security) · OpenRouter · Web Speech API · Google MediaPipe · Chart.js · Vitest · Playwright + axe · Docker · GitHub Actions · Vercel

## Screenshots

| Interview: Grappie asks, you answer by voice | Report: scores, summary and next steps |
|---|---|
| ![Interview page](docs/screenshots/interview.png) | ![Report overview](docs/screenshots/report-top.png) |
| **Every answer rated, with a tip and an example answer** | **German application coach: CV vs. job ad** |
| ![Per-answer feedback with example answer](docs/screenshots/report-answer.png) | ![Application coach result](docs/screenshots/coach.png) |

<sub>Screenshots of the real app. The AI answers in them are **demo data** (a scripted fake AI, see `e2e/fake-server.ts` for the idea), so the pictures are reproducible; with a real model the wording and scores differ. Camera was switched off for the screenshots.</sub>

> **Honest note:** I built the first version of Grappie (plain HTML/CSS/JavaScript) during my **AI Engineer internship at OneDayCoder (Oct–Dec 2025)**, with help from AI coding tools. **Version 2 is a complete rebuild** in React + TypeScript with a secure backend, made with the help of an AI coding assistant (Claude). I chose the features, tested them, and can explain every part. See [What changed from v1](#what-changed-from-v1).

### Two problems I solved

- **Free AI models failing in production.** Free models were sometimes busy, slow or returned an empty answer. I first logged the provider's finish reason to see what really happened (my first guess, a token limit, was wrong), then built one central AI function that retries broken JSON once and automatically switches to the next free backup model, all within the 60-second hosting limit, and stops at once for errors another model cannot fix, such as an invalid key. Tests with a fake AI cover each case.
- **"Please log in again" for every user after going live.** Locally everything worked, but on Vercel every login was rejected. I made the server report which Supabase project it used and found it was checking tokens against a different project, because an old `SUPABASE_URL` setting took priority over the website's. The server now always uses the same Supabase settings as the website, a test guards it, and a failed login check now shows its real cause instead of a generic message.

---

## Contents
1. [Architecture](#1-architecture)
2. [How it works](#2-how-it-works)
3. [How the score is calculated](#3-how-the-score-is-calculated)
4. [Privacy](#4-privacy)
5. [Run it on your computer](#5-run-it-on-your-computer)
6. [Docker](#6-docker)
7. [Deploy (Vercel)](#7-deploy-vercel)
8. [Tests and CI](#8-tests-and-ci)
9. [What changed from v1](#what-changed-from-v1)
10. [What I learned](#10-what-i-learned)
11. [Limits and next steps](#11-limits-and-next-steps)

---

## 1. Architecture

```mermaid
flowchart LR
    subgraph Browser["Browser (React + TypeScript)"]
        UI["Setup · Interview · Report · History"]
        P["Resume reader<br/>pdf.js · mammoth"]
        S["Web Speech API<br/>speech → text, text → speech<br/>en-US / de-DE"]
        M["MediaPipe Face Landmarker<br/>eye contact, on the device"]
    end
    subgraph Server["Server (Express + TypeScript)"]
        MW["request ID → JSON → rate limit<br/>→ login check (JWT) → Zod validation"]
        G["AI guard: free model + daily limit"]
        R["/api/interview: questions · follow-up · evaluate<br/>/api/sessions: history"]
    end
    subgraph Supabase["Supabase (Frankfurt)"]
        A["Auth"]
        DB[("PostgreSQL<br/>interview_sessions<br/>Row Level Security")]
    end
    OR["OpenRouter<br/>free AI models"]

    UI --> P
    UI --> S
    UI --> M
    UI -- "log in" --> A
    UI -- "HTTPS + login token<br/>(text only, never video)" --> MW --> G --> R
    R -- "secret key, server only" --> OR
    R -- "as the user" --> DB
```

The browser never sees the AI key. Video never leaves the device. The server only receives text.

## 2. How it works

| Step | What happens | AI calls |
|---|---|---|
| Questions | The resume and job description (fenced as *data*, not instructions) go to the AI, which returns JSON: `{"questions":[{"q","category"}]}`, checked with Zod. | 1 |
| Answer | Speech → text in the browser (Web Speech API). The transcript can be edited. | 0 |
| Follow-up | After a detailed answer, the AI decides: one short follow-up question, or none (`null`). Max. 2 per interview. | 0–2 |
| Live hints | While you answer: "slow down" (over 175 words/min), "look at the camera" (no eye contact for 4 s), "fewer fillers" (over 8% filler words). Computed in the browser. | 0 |
| Evaluation | The whole transcript is rated in one call: 4 criteria per answer (1–10), feedback, tip, an example answer built only from your own facts (missing facts shown as `[placeholders]`), summary. | 1 |
| Delivery | Words per minute and filler words from the transcript; eye contact from MediaPipe (head angle < 20° and eyes not looking to the side), sampled 4× per second while you answer. | 0 |

A full interview uses **2–4 AI calls**.

**Reliability:** every AI step goes through one function (`server/services/completeJson.ts`): broken JSON → ask the same model again; model busy, failing or too slow → **switch automatically to the next free backup model** (`FALLBACK_MODELS`), all within the 60-second hosting limit. Errors that another model cannot fix (e.g. an invalid key) stop at once. The lab uses a strict mode without switching, so each model is measured on its own.

### AI evaluation lab

The lab sends 12 sample answers (4 questions × strong / average / weak, written by hand) to each chosen model, exactly like a real evaluation. It reports:

| Measure | Meaning |
|---|---|
| Right level | % of answers the model put in the right band (≥ 70 strong, 45–69 average, < 45 weak) |
| Right order | % of answer pairs to the same question ranked correctly (strong > average > weak) |
| Valid output | % of runs with usable JSON for every answer |
| Score change between runs | average change of the same answer's score in two runs (consistency) |
| Average time | latency per evaluation |

Results can be downloaded as JSON. 12 answers is a small test set: it is for comparing models, not a final judgement.

## 3. How the score is calculated

- **Answer quality** = average of the AI's four ratings for the answered questions, as 0–100.
- **Completion** = share of questions answered.
- **Overall = 75% answer quality + 25% completion.**
- Eye contact, speaking pace and filler words are **shown separately** and do **not** change the score, because camera and speech recognition can be inaccurate.

## 4. Privacy

| Data | Where it goes |
|---|---|
| Camera video | Stays in the browser (MediaPipe runs on the device). Never uploaded. |
| Resume file | Read in the browser. Only the text is sent to the AI; neither file nor text is stored. |
| Resume text, job ad, answers | Sent via the server to OpenRouter and the chosen model (providers may be outside the EU). |
| Finished interviews | Stored in Supabase (Frankfurt, EU), readable only by the user (RLS). Deletable one by one or all at once. |
| Application coach | CV, cover letter and job ad are sent to the AI for the check only; **nothing is stored**. |
| Feedback button | Stars + message stored with the user ID; users can add but not read feedback (RLS). |
| Error reports (optional) | Only if `SENTRY_DSN` is set: technical errors, no request bodies, no screen recording. |

## 5. Run it on your computer

Needs **Node.js 20+**, a Supabase project and an OpenRouter key.

1. In Supabase → **SQL Editor**, run [`0001_interview_sessions.sql`](supabase/migrations/0001_interview_sessions.sql) and [`0002_feedback.sql`](supabase/migrations/0002_feedback.sql). (0001 uses the `usage_events` table from the Cocode project; create that table first if you use a new Supabase project.)
2. Copy `.env.example` to `.env` and fill in your values. `.env` is never uploaded.
3. Start:
   ```bash
   npm install
   npm run dev      # website http://localhost:5173, API on port 3002
   npm test         # 61 unit and API tests
   npm run test:e2e # 9 browser tests (Playwright), incl. accessibility check
   ```
Use **Chrome or Edge** for voice answers.

## 6. Docker

```bash
docker compose up --build    # http://localhost:3002
```
Multi-stage build, non-root user, health check; secrets come from `.env` at run time.

## 7. Deploy (Vercel)

Import the repo on vercel.com (framework: Vite), add `OPENROUTER_API_KEY`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `DAILY_LIMIT` (optionally `DEFAULT_MODEL`, `FALLBACK_MODELS`, and `SENTRY_DSN` + `VITE_SENTRY_DSN` for error monitoring). `vercel.json` sends `/api/*` to the Express app (`api/index.ts`).

## 8. Tests and CI

**61 unit and API tests** run in about 2 seconds without internet or keys (fake login, fake database, fake AI via dependency injection):

| File | What is tested |
|---|---|
| `tests/server.test.ts` (26) | login, validation, free models, daily limit, JSON retry, **backup-model switching**, follow-ups, evaluation filtering, sessions (owner only, paging, delete all) |
| `tests/coach.test.ts` (5) | application coach: login, validation, sorting, prompt fencing, invalid AI output |
| `tests/feedback.test.ts` (4) | feedback: login, saving, 1–5 stars only, 5 per minute limit |
| `tests/lab.test.ts` (6) | evaluation lab maths: levels, accuracy, order, consistency, valid-output rate |
| `tests/shared.test.ts` (10) | filler words (EN + DE), words per minute, score formula, JSON extraction, server uses the website's Supabase project |
| `tests/frontend.test.ts` (10) | EN/DE texts complete with the same placeholders, eye-contact maths, model filter, report building |

**9 browser tests** (`e2e/`, Playwright) click through the built app like a user: a full interview with follow-up → report → practise again, the application coach, the lab, the feedback button, the skip link, the installable app. They run against the real server code with a fake AI (`e2e/fake-server.ts`). On every page an **axe accessibility check** (WCAG 2 A/AA) must find no serious problems; it already found and fixed missing page language and low-contrast text.

GitHub Actions runs type check → tests → build → browser tests → Docker build on every push.

**Accessibility and app:** skip link, visible keyboard focus, labelled fields, "reduce motion" respected, correct `lang` (en/de) for screen readers. Grappie can be **installed as an app** (PWA); the service worker never caches `/api` data.

## What changed from v1

| v1 (internship, Oct–Dec 2025) | v2 (this version) |
|---|---|
| Plain HTML, CSS, JavaScript | React + **TypeScript**, components, tests |
| User pastes their own API key into the page | Key only on the server; login; daily limit |
| "Confidence / nervousness / focus" were **random numbers** | **Real eye-contact measurement** with MediaPipe; no claims about feelings |
| Score partly random, based on answer length | AI rates each answer on 4 criteria; transparent formula |
| English only | **English and German** (UI, questions, speech) |
| No follow-ups, no job description | Follow-up questions; questions match a job description |
| AI text inserted as HTML (XSS risk) | React escapes all AI text |
| No history | Saved interviews, progress chart, delete my data |
| No tests | 61 unit/API tests + 9 browser tests, CI, Docker |

## 10. What I learned

- **TypeScript** across frontend and backend, sharing types (`shared/`).
- **Browser APIs:** Web Speech (recognition and synthesis, different languages), camera access, running an ML model (MediaPipe) in the browser.
- **Working with LLMs:** prompts that return JSON, validating it, retrying, treating user text as data (prompt-injection awareness), writing prompts for German (Sie-form).
- **Honest metrics:** measure what you really can (eye contact, pace), say what is approximate, and don't mix it into the main score.
- **Security and privacy:** keys on the server, Row Level Security, GDPR-style data deletion, XSS-safe rendering.
- **Engineering:** tests with fakes, browser tests, CI, Docker, deployment, error monitoring.
- **Evaluating AI:** a labelled test set and simple metrics show which model rates answers reliably, instead of trusting one output.
- **Accessibility:** automatic checks (axe) find real problems that are easy to miss by eye.

## 11. Limits and next steps

- Free AI models are sometimes busy or slow; the app switches to a backup free model automatically. The free plan allows 50 AI calls per day in total.
- Voice input needs Chrome or Edge; other browsers can type answers.
- Eye contact is an approximation (lighting, glasses and camera position affect it).
- Next: a "company research" mode, PDF export without the print dialog, more languages, and real user numbers once people have used it.

---

MIT License · © 2026 Boddula Sharath Chandra · [CHANGELOG](CHANGELOG.md)
