# Changelog

All important changes to Grappie, newest first.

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
