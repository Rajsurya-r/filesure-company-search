# ANTIGRAVITY PROMPTS — run one at a time, in order
After each prompt: run its acceptance test yourself, tick TASKS.md, commit, then next.
If output is wrong: use the Fix template at the end, and log it in AI-MISTAKES.md. Steering AI visibly is judged — do not silently accept bad output, do not start a new chat to hide it.

---
## Prompt 1 — Skeleton, data, git
```
Read PLAN.md and TASKS.md in this folder first, then build only this step.

Context: FileSure take-home. Static company search page over companies.csv (600 rows: company_number,name,old_name,state,incorporated,status,paid_up_capital_inr). No backend, no framework, no paid APIs. Vanilla HTML/CSS/JS only, code must stay simple enough for me to explain live.

Do now:
1. Create index.html, style.css, app.js (minimal placeholder page that loads and shows "600 companies loaded" once data loads).
2. Write tools/csv-to-json.py that converts companies.csv to data/companies.json, run it, verify 600 records. Keep original CSV copied to data/companies.csv unedited.
3. app.js fetches data/companies.json, handles loading and fetch-error states with a retry button.
4. START.bat that runs a local server on Windows and opens the page.
5. .gitignore, git init, first commit. Create AI-MISTAKES.md and ai-chats/README.md placeholders.
Explain in simple English what each file does. Do not build search or design yet.
```
Accept: page opens via START.bat, shows 600 loaded; JSON has 600 records; git log shows first commit.

## Prompt 2 — Search engine (correctness before beauty)
```
Read PLAN.md section 4 and 7. Implement the search engine in app.js only (plain unstyled list output is fine this step).

Requirements:
- Normalise query and fields: lowercase, trim, collapse spaces, strip punctuation, handle legal suffixes (private limited/pvt ltd/limited/ltd) for matching only.
- CIN path: if query looks like a CIN or partial CIN (alphanumeric with digits, length>=6, ignore spaces/hyphens/case), match company_number exact > prefix > substring.
- Name path: score against name AND old_name, remember which field matched. Scoring constants at top of file with comments: exact 1000, starts-with 700, all-words-present 500, word-prefix 350, substring 250, fuzzy via Levenshtein (distance<=1 for words 4-6 chars, <=2 for 7+; no fuzzy for words under 4 chars), current-name bonus over old-name, tiny Active tie-break, shorter-name tie-break. Drop results below a threshold so nonsense returns zero.
- Return ranked results with score and matchedField. Debounce typing 120ms. Cap display at top 50 with truthful total count.
- Escape all data before inserting into HTML.
Then create tests/search-tests.html that runs the PLAN section 7 search cases (misspellings, old names, CIN full/partial/lowercase, near-twins Kaveriya Trading=6 / Manthan Logistics=7, garbage=no results) and shows pass/fail per case in the browser.
Explain the scoring in simple English as if I must present it. Commit when tests pass; if a test fails, show me which and why before changing thresholds.
```
Accept: tests page all green, especially `Kaverya Tradng`, `Everline Foods`→Quillon Agro, partial CIN, near-twin counts. If AI fudges a test to pass, call it out — that is a video-worthy catch.

## Prompt 3 — Design: FileSure-professional page + empty state
```
Read PLAN.md section 3. Now design the page. Audience: CAs, lawyers, business owners, first visit, no instructions. It must look ready to go live on filesure.in.

- FileSure purple primary, dark ink text, white cards, light lavender background. Professional and calm. No emoji icons, no stock photos, no flashy gradients.
- Top bar: "FileSure" wordmark text + "Company Search" + badge "Sample dataset · 600 companies".
- Hero: H1 "Find any Indian company, even if you don't remember its exact name." Sub-line: search by name, old name or CIN, spelling mistakes okay. Large search box, placeholder with an example, clear (x) button, keyboard "/" focuses search, Esc clears.
- Empty state (no query): clickable example chips (one misspelling, one old name "Everline Foods", one CIN, one near-twin "Kaveriya Trading"), plus browse summary by status. Must look designed, never blank.
- Results area with aria-live result count "N companies match · best matches first".
- Responsive: perfect at 360px and desktop, max content width ~880px, tap targets >=44px, visible focus states, contrast >=4.5:1, prefers-reduced-motion respected.
Keep search logic unchanged. Show me desktop and mobile screenshots/preview notes. Commit.
```
Accept: looks like a real product, empty state helpful, chips run searches, mobile no sideways scroll.

## Prompt 4 — Result cards that separate near-twins
```
Design result cards per PLAN.md section 3. Two companies with almost the same name must be tellable apart at a glance.

Each card: company name with matched words highlighted in <mark> (HTML-escaped first), status pill with dot + text (Active green, Amalgamated amber, Strike Off grey, Under Liquidation red — never colour alone), state, incorporated date formatted "4 Oct 1991", CIN in monospace with copy button (with "Copied" feedback), paid-up capital in Indian format (200000 -> ₹2 lakh, 49900000 -> ₹4.99 crore; write and test this formatter), "Formerly: <old_name>" line when present, matched-field badge ("Matched old name" / "Matched CIN" / "Close spelling") when relevant.
Click/Enter expands the card with all fields in a clean list plus a one-line "Why this matched". Keyboard accessible, aria-expanded correct.
Add formatter + card cases to the tests page. Commit.
```
Accept: 6 Kaveriya Trading cards visibly differ; capital/date formats correct; copy works; expand works by keyboard.

## Prompt 5 — Filters
```
Add filters per PLAN.md section 5: State select (All + 10 states with counts from data), Status select (All + 4 statuses with counts). Native select elements with labels. Filters combine with search; counts and result total update truthfully; active filters shown as removable chips; Clear all button.
Important: if search alone has results but filters make it zero, the message must say that specifically and offer one-click clear of the blocking filter. Empty query + filters = browse mode with correct counts.
Do not change ranking. Add filter cases to tests page (e.g. Bluepeak+Kerala, Kaveriya+Strike Off, browse Tamil Nadu+Active count). Commit.
```
Accept: combined filter+search correct, counts match CSV, zero-by-filter message specific.

## Prompt 6 — Edge states, accessibility, URL state
```
Harden the page per PLAN.md section 5:
- No-results state: echo query safely, suggest check spelling / fewer words / try old name / clear filters (button) / browse all. Helpful, not a dead end.
- Very long input: cap at 120 chars with gentle note, layout never breaks. Garbage/symbols/emoji/non-English script: no crash, sensible state.
- Loading skeleton and data-error retry already exist — polish wording.
- Accessibility pass: labels, aria-live count, focus order, visible focus, Esc clears, full keyboard-only path.
- URL state: ?q=&state=&status= updates as user searches/filters; loading such a URL restores the search; back button works.
Test each edge yourself and report results. Commit.
```
Accept: paste 200 chars, type `!!!`, `zzzzqqqq`, share a `?q=Everline+Foods` URL — all behave.

## Prompt 7 — Full test run + fix list
```
Run the full tests page and manually verify every case in PLAN.md section 7, including mobile 360px layout and keyboard-only use. Give me a table: case, expected, actual, pass/fail. Fix failures one by one, explaining each fix in simple English, and re-run. Do not weaken a test to make it pass — if a test expectation is wrong, prove it from the CSV data first.
Also check: no console errors, no invented data, sample-dataset labelling present, page works with network fonts blocked (fallback fonts).
Commit with message summarising fixes.
```
Accept: all green honestly; every fix explained; AI-MISTAKES.md updated by you with anything AI got wrong.

## Prompt 8 — README + deploy GitHub Pages
```
Write README.md: live link placeholder at top, what it does, how search works in simple English (normalisation, CIN path, scoring order, fuzzy distance, old-name handling, filters), how to run locally, design decisions, limitations (sample made-up data, threshold choices), how AI tools were used.
Then help me deploy: push to my public GitHub repo filesure-company-search and enable GitHub Pages from main branch root. Give me exact click steps where you cannot do it. After deploy, verify the live URL loads data and search works, and update README with the real live link. Commit and push.
```
Accept: live link opens in private window + on phone, search works there, repo public.

## Prompt 9 — Submission pack prep
```
Prepare submission materials, do not submit anything:
1. Export/place our full unedited AI chat history into ai-chats/ (tell me exact steps for anything you cannot export yourself) and push.
2. Check AI-MISTAKES.md has at least one real mistake with how it was caught and fixed; format it clearly.
3. Final check list against TASKS.md submit section; report anything missing.
4. Give me a 60-second spoken summary of how the search works, in simple English, for my video.
```
Accept: chats in repo unedited, mistakes file real, checklist honest.

---
## Fix prompt template (reuse whenever output is wrong)
```
That is not correct yet. Problem: <what you saw>. Expected: <what PLAN.md/test says>.
Do not rewrite everything. Find the root cause, explain it in simple English first, then make the smallest fix, re-run the failing test plus the full tests page, and show me results. If you think my expectation is wrong, prove it from companies.csv before changing anything.
```

## Live-round practice prompt (after submitting)
```
Quiz me like the FileSure live round: ask me one question at a time about my own code (normalisation, scoring, fuzzy, filters, highlighting safety), wait for my answer, correct me simply. Then give me one small change to make live with your help while I explain aloud.
```
