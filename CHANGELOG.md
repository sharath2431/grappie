# Changelog

All important changes to Grappie, newest first.

## 2026-12-02 (evening) — Live fixes and screenshots

- **Fixed: "Please log in again" on the live site.** The server checked logins against a different Supabase project than the website (an old `SUPABASE_URL` setting on Vercel). The server now always uses the website's Supabase settings (`VITE_SUPABASE_URL` + key, as a pair), and `/api/config` shows which Supabase host the server uses (public info, never the key).
- If the login check itself fails (wrong settings, network), the error now says so instead of "log in again".
- Feedback table: removed unneeded rights (TRUNCATE, REFERENCES, TRIGGER).
- README: 4 screenshots of the real app (with clearly labelled demo AI data).
- Tests: 59 → 61.

## 2026-12-02 — Grappie v2.1: application coach, evaluation lab, quality

### Reliability and learning
- **Automatic backup model:** if the chosen free model is busy, fails or is too slow, the server tries the next free model (`FALLBACK_MODELS`), within the 60-second limit. Errors another model cannot fix (bad key) stop at once. Shared by every AI route (`server/services/completeJson.ts`).
- **Example of a strong answer** for every question in the report, built only from the candidate's own facts; missing facts appear as `[placeholders]` instead of invented ones.
- **Practise this question again** from the report (no new AI call for questions).
- **Live speaking hints** while answering: too fast, look at the camera, too many filler words.

### New tools
- **German application coach** (`/coach`, `POST /api/coach/review`): CV + optional cover letter + job ad → requirement match (met / partly / missing), missing keywords, German conventions (tabular Lebenslauf, CEFR levels, one-page Anschreiben …), improved phrases. Nothing is stored.
- **AI evaluation lab** (`/lab`): 12 hand-labelled sample answers; measures right level, right order, valid output, consistency and speed per model; chart, table, JSON download. Uses a strict mode without backup models.

### Quality and real users
- **Browser tests** with Playwright (9) + **axe accessibility check** in CI. The check found two real problems, now fixed: the page language stayed "en" when German was saved, and some grey/coloured text had too little contrast.
- Accessibility: skip link, keyboard focus ring, reduced-motion support.
- **Installable app (PWA):** manifest, icons, service worker that never caches `/api`.
- **Feedback button** (1–5 stars + message) with Supabase table `feedback` (migration 0002; users can add, not read).
- Optional **error monitoring with Sentry** (off unless `SENTRY_DSN` / `VITE_SENTRY_DSN` is set; no request bodies, no screen recording). Privacy page updated.
- Fixed: new texts used `{x}` instead of the app's `{{x}}` placeholders; a test now checks all placeholders in EN and DE.
- Tests: 39 → 59 unit/API tests, plus 9 browser tests.

## 2026-12-02 — Grappie v2 (complete rebuild)

Grappie v2 is a new code base. The original Grappie (v1, plain HTML/CSS/JavaScript) was built during the OneDayCoder internship (Oct–Dec 2025) with the help of AI coding tools. v2 was rebuilt and extended with an AI coding assistant (Claude).

### Stage 1 — Project base
- React 18 + **TypeScript** + Vite + Tailwind CSS frontend; Node.js + **Express 5** backend in TypeScript.
- The OpenRouter key lives **only on the server** (v1 sent the user's own key from the browser).
- Login with **Supabase Auth** (shared with Cocode); every API call checks the login token (JWT).
- Zod input validation, rate limiting per IP, daily AI limit per user, one JSON error format, request IDs.
- Only free models are allowed; the model list is loaded live and filtered to text models.

### Stage 2 — Interview flow in English and German
- Setup: resume upload (PDF via pdf.js, DOCX via mammoth, TXT) read in the browser, **job description**, interview type, language, role, company, number of questions.
- AI writes questions about the candidate's real projects and the job requirements (resume and job ad are fenced as data, not instructions).
- Voice answers with the Web Speech API (**en-US / de-DE**), editable transcript, typing fallback, 15-second think time, questions read aloud.
- The whole UI in **English and German** (formal "Sie" form); a test checks that both languages have the same texts.

### Stage 3 — Smart interviewer and real scoring
- **Follow-up questions**: after a detailed answer, the AI may ask one follow-up (max. 2 per interview).
- **Real AI rating** of every answer: relevance, structure (STAR), specificity, clarity (1–10), with feedback and a tip; summary with strengths, weaknesses, next steps.
- AI output is checked with Zod; broken JSON is retried once; ratings for unknown or skipped questions are dropped.
- **Eye-contact tracking on the device** with Google MediaPipe Face Landmarker (head angle + eye direction). Replaces v1's random "confidence/nervousness" numbers.
- Speech numbers from the transcript: speaking pace (words/min) and filler words (EN: "um", "like" …; DE: "ähm", "halt" …).
- Transparent score: Overall = 75% answer quality + 25% questions answered; camera and speech numbers are shown separately.

### Stage 4 — History, privacy, security
- Interviews saved in PostgreSQL (`interview_sessions`, migration 0001) with **Row Level Security**; cursor pagination.
- History page with a progress chart; delete one interview or **all my data**.
- Privacy page in plain words (what stays on the device, what goes to the AI, what is stored and where).
- React escapes all AI text (v1 inserted AI output as HTML, an XSS risk).

### Stage 5 — Quality
- 39 automated tests (Vitest + Supertest): API, validation, limits, AI JSON handling, sessions, scoring, filler words, eye-contact maths, translations.
- GitHub Actions CI: type check, tests, build, Docker image.
- Multi-stage Dockerfile + docker-compose; Vercel config (serverless API).
- Pages are loaded on demand (code splitting).
