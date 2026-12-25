# FileSure Company Search — Start Here

**Deadline: Sunday 27 December 2026, 11:59 pm IST.** Send from the FileSure "Send your work" tab.
**Time budget: about 3 hours build + 1 hour video/submit.** Start early, submit early.

## What you must send (all 4, or it is not reviewed)
1. **Live link** — opens for anyone, no sign-in (GitHub Pages).
2. **Public GitHub repo** — all code pushed.
3. **Full AI chats, unedited** — every conversation used for this task. Export Antigravity chat history into `ai-chats/` in the repo and link that folder. Also keep this Muse planning chat export/share if asked. Do NOT edit, clean, or delete mistakes — they want to see how you prompt and catch errors.
4. **Video ≤10 minutes** — screen + face + voice. Show page working, 1 design decision you are proud of, walk through code, show ≥1 place AI got something wrong and how you caught it. Script is in PLAN.md §9.

## Setup (10 minutes, do this first)
1. Create folder on Windows: `E:\filesure-company-search\`
2. Copy into it: `companies.csv` (the downloaded 600-row file), plus `PLAN.md`, `TASKS.md`, `ANTIGRAVITY-PROMPTS.md` from this pack.
3. Open that folder in Antigravity. Sign in check. Keep Request Review ON.
4. Create empty **public** GitHub repo named `filesure-company-search` (no README/.gitignore from GitHub, Antigravity will make them). Do not push yet.
5. Start a screen recording habit: note every AI mistake you catch in `AI-MISTAKES.md` (date, what AI did wrong, how you caught it, fix). You need one for the video.

## How to work
- Run prompts from `ANTIGRAVITY-PROMPTS.md` **one at a time, in order**. After each: run its acceptance test yourself in Chrome, tick TASKS.md, then next prompt.
- If a prompt result is wrong, use the Fix prompt template — do not silently accept. That steering is exactly what they judge.
- Keep every chat. Never start a fresh chat to hide a bad attempt.
- Commit to git after each working prompt (Prompt 1 sets this up). Small commits = proof of process.

## The one-sentence product
A CA, lawyer, or business owner types a half-remembered, misspelt, or old company name — or a CIN — and instantly finds the right company, can tell near-twins apart, and trusts the result enough to act on it.

## Data facts (checked from your CSV)
- 600 rows. Columns: `company_number, name, old_name, state, incorporated, status, paid_up_capital_inr`
- 10 states: Uttar Pradesh 70, Delhi 70, Gujarat 67, Rajasthan 65, Karnataka 62, Maharashtra 60, West Bengal 57, Tamil Nadu 52, Kerala 52, Telangana 45.
- Status: Active 339, Amalgamated 91, Strike Off 85, Under Liquidation 85.
- 90 companies have an `old_name`. Example: search "Everline Foods" → **Quillon Agro India Private Limited** (U91543WB1991PTC100411).
- Near-twins are everywhere by design: Manthan Logistics ×7, Yashodeep Agro ×7, Kaveriya Trading ×6, Chandika Textiles ×5. Telling them apart is a core test.
- Incorporated 1985–2024. Paid-up capital ₹2 lakh – ₹4.99 crore.
- Names repeat first words heavily (Vasundhra ×31, Yashodeep ×30) — ranking quality matters, not just matching.

## Hard rules
- No paid API, no backend, no sign-in. Static site only (HTML/CSS/JS + CSV/JSON).
- No invented company data. Only the 600 rows. Label the page honestly: sample dataset of 600 companies for this project.
- Accessibility: keyboard usable, visible focus, labels on every control, contrast ≥4.5:1, works at 360px wide.
- Never claim "official MCA data" — these are made-up companies given by FileSure for the task.
