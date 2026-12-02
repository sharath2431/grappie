# Grappie – AI Interview Coach (English & German)

[![CI](https://github.com/sharath2431/grappie/actions/workflows/ci.yml/badge.svg)](https://github.com/sharath2431/grappie/actions/workflows/ci.yml)
![License: MIT](https://img.shields.io/badge/license-MIT-blue)
![TypeScript](https://img.shields.io/badge/TypeScript-5-blue)

Grappie lets you **practise job interviews with an AI**, in **English or German**:

1. Upload your **resume** and (optionally) a **job description**.
2. Grappie asks **questions about your real projects** and the job's requirements, and reads them aloud.
3. You **answer by voice**; your words are written down live (you can correct them or type).
4. If an answer is vague, Grappie asks a **follow-up question**, like a real interviewer.
5. You get a **report**: every answer rated on relevance, structure (STAR), specificity and clarity, with a tip, plus speaking pace, filler words and **eye contact measured on your device**.

**Live demo:** _coming soon_ · **Stack:** React 18 · TypeScript · Vite · Tailwind CSS · Node.js + Express 5 · Supabase (Auth + PostgreSQL, Row Level Security) · OpenRouter · Web Speech API · Google MediaPipe · Chart.js · Vitest · Docker · GitHub Actions · Vercel

> **Honest note:** I built the first version of Grappie (plain HTML/CSS/JavaScript) during my **AI Engineer internship at OneDayCoder (Oct–Dec 2025)**, with help from AI coding tools. **Version 2 is a complete rebuild** in React + TypeScript with a secure backend, made with the help of an AI coding assistant (Claude). I chose the features, tested them, and can explain every part. See [What changed from v1](#what-changed-from-v1).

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
| Evaluation | The whole transcript is rated in one call: 4 criteria per answer (1–10), feedback, tip, summary. Broken JSON is retried once. | 1 |
| Delivery | Words per minute and filler words from the transcript; eye contact from MediaPipe (head angle < 20° and eyes not looking to the side), sampled 4× per second while you answer. | 0 |

A full interview uses **2–4 AI calls**.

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

## 5. Run it on your computer

Needs **Node.js 20+**, a Supabase project and an OpenRouter key.

1. In Supabase → **SQL Editor**, run [`supabase/migrations/0001_interview_sessions.sql`](supabase/migrations/0001_interview_sessions.sql). (It uses the `usage_events` table from the Cocode project; create that table first if you use a new Supabase project.)
2. Copy `.env.example` to `.env` and fill in your values. `.env` is never uploaded.
3. Start:
   ```bash
   npm install
   npm run dev      # website http://localhost:5173, API on port 3002
   npm test         # 39 tests
   ```
Use **Chrome or Edge** for voice answers.

## 6. Docker

```bash
docker compose up --build    # http://localhost:3002
```
Multi-stage build, non-root user, health check; secrets come from `.env` at run time.

## 7. Deploy (Vercel)

Import the repo on vercel.com (framework: Vite), add `OPENROUTER_API_KEY`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `DAILY_LIMIT` (and optionally `DEFAULT_MODEL`). `vercel.json` sends `/api/*` to the Express app (`api/index.ts`).

## 8. Tests and CI

**39 tests** run in about 2 seconds without internet or keys (fake login, fake database, fake AI via dependency injection):

| File | What is tested |
|---|---|
| `tests/server.test.ts` (21) | login, validation, free models, daily limit, AI JSON retry, follow-ups, evaluation filtering, sessions (owner only, paging, delete all) |
| `tests/shared.test.ts` (9) | filler words (EN + DE), words per minute, score formula, JSON extraction |
| `tests/frontend.test.ts` (9) | EN/DE texts complete, eye-contact maths, model filter, report building |

GitHub Actions runs type check → tests → build → Docker build on every push.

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
| No tests | 39 tests, CI, Docker |

## 10. What I learned

- **TypeScript** across frontend and backend, sharing types (`shared/`).
- **Browser APIs:** Web Speech (recognition and synthesis, different languages), camera access, running an ML model (MediaPipe) in the browser.
- **Working with LLMs:** prompts that return JSON, validating it, retrying, treating user text as data (prompt-injection awareness), writing prompts for German (Sie-form).
- **Honest metrics:** measure what you really can (eye contact, pace), say what is approximate, and don't mix it into the main score.
- **Security and privacy:** keys on the server, Row Level Security, GDPR-style data deletion, XSS-safe rendering.
- **Engineering:** tests with fakes, CI, Docker, deployment.

## 11. Limits and next steps

- Free AI models are sometimes busy or slow; the app retries once and lets you choose another model.
- Voice input needs Chrome or Edge; other browsers can type answers.
- Eye contact is an approximation (lighting, glasses and camera position affect it).
- Next: a "company research" mode, practice per question, PDF export without the print dialog, more languages.

---

MIT License · © 2026 Boddula Sharath Chandra · [CHANGELOG](CHANGELOG.md)
