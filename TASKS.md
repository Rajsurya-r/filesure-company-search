# TASKS — FileSure Company Search (tick as you go)

Deadline: Sun 27 Dec 2026, 11:59 pm IST · Target submit: ≥2 hours early

## Setup
- [ ] Folder `E:\filesure-company-search\` with companies.csv + PLAN/TASKS/PROMPTS copied in
- [ ] Opened in Antigravity, Request Review ON
- [ ] Public GitHub repo `filesure-company-search` created (empty)
- [ ] `AI-MISTAKES.md` started; note every AI error caught from now on
- [ ] Keep ALL AI chats unedited (no fresh-chat hiding)

## Build (one prompt at a time, test after each)
- [x] P1 Skeleton + CSV→JSON + local server + git init + first commit
- [x] P2 Search engine: normalise, CIN, name/old-name scoring, fuzzy, threshold
- [x] P3 Page design: FileSure purple, hero, empty state with example chips
- [x] P4 Result cards: near-twin distinction, status pill, CIN copy, capital/date format, highlight, matched badge, expand detail
- [x] P5 Filters state/status + counts + chips + clear; zero-by-filter message
- [x] P6 Edge states: no-results help, long/garbage input, loading/error, a11y, keyboard, URL state
- [x] P7 Tests page: all PLAN §7 cases pass; fix failures via Fix prompt, log AI mistakes
- [x] P8 Mobile polish 360px + desktop polish; contrast/focus check
- [ ] P9 README + deploy GitHub Pages; live link tested in private window + on phone (README done; push + Pages enable needs your GitHub login)

## Verify before submit (do yourself, in Chrome)
- [x] `Kaverya Tradng` finds Kaveriya Trading
- [x] `Everline Foods` finds Quillon Agro with old-name badge
- [x] Full + partial + lowercase CIN works
- [x] `Kaveriya Trading` 6 near-twins tellable apart (state/CIN/year/status)
- [x] State + status filters combine; counts truthful
- [x] Empty, garbage, 200-char, no-results states all helpful, no crash
- [x] Phone layout clean, no sideways scroll; keyboard-only search works
- [ ] Live link opens signed-out; repo public; code pushed (check GitHub in private window)

## Submit pack
- [ ] AI chats exported unedited into `ai-chats/` in repo, pushed, folder link ready
- [ ] Video ≤10 min: demo + proud design decision + code walkthrough + AI mistake caught; face+voice+screen; link tested private window
- [x] README live link + simple-English search explanation + limitations
- [ ] Sent from FileSure "Send your work" tab: live link, repo link, chats link, video link
- [ ] Screenshot confirmation saved

## After submit
- [ ] Practise explaining search scoring + one live AI change aloud (next round prep)
