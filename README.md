# FileSure Company Search

**Live link:** https://rajsurya-r.github.io/filesure-company-search/

**Public GitHub repo:** https://github.com/Rajsurya-r/filesure-company-search

A fast, static, zero-dependency company search app over the **600 fictional Indian company records** supplied for the FileSure Company Search task. Built with plain HTML, CSS, and JavaScript so every line is simple to read, explain, and modify live.

> **Sample dataset notice:** All 600 companies in `data/companies.csv` and `data/companies.json` are fictional records provided for this project. This is **not** official MCA data.

---

## What it does
- Finds companies even with **misspellings** (`Kaverya Tradng`, `Bluepeek Softwere`, `Chandka Textils`) and **swapped letters** (`Mnahtan Logistics`).
- Finds companies by their **former / old name** (`Everline Foods` → **Quillon Agro India Private Limited**) and shows a clear **Matched old name** badge plus a `Formerly:` line.
- Finds companies by **full, partial, lowercase, or spaced CIN** (`U91543WB1991PTC100411`, `91543WB1991`).
- Separates **near-twin names** (for example, all 6 `Kaveriya Trading` companies) at a glance via state, incorporated date (`4 Oct 1991`), Indian-formatted paid-up capital (`₹4.74 crore` / `₹2 lakh`), status pill (dot + text), and monospace CIN with one-click copy.
- Supports **State** (10 states) and **Status** (4 statuses) filters with live counts, removable chips, browse mode, and **specific recovery messages** when filters hide matching search results.
- Reflects search and filters in the URL (`?q=&state=&status=`) so searches are shareable and Back/Forward buttons work.
- Works offline from any external CDN (system font stack), is keyboard accessible (`/` focuses search, `Esc` clears, `Enter`/click expands details), and fits cleanly down to **360px** mobile screens.

---

## How search works (in simple English)
All search logic lives in [`app.js`](app.js) with scoring constants grouped at the top (`SCORING`).

1. **Normalisation** — Lowercases text, converts `&` to `and`, strips punctuation, collapses spaces, and removes common legal suffixes (`Private Limited`, `Pvt Ltd`, `Limited`, `Ltd`, `LLP`) **only for matching**. Display names stay untouched.
2. **CIN detection** — If the query is alphanumeric (ignoring spaces/hyphens), at least 6 characters long, and contains a digit, it takes the fast CIN path:
   - Exact CIN: `1200`
   - Starts-with CIN: `900`
   - Partial/substring CIN: `650`
3. **Name & old-name scoring** — Every company is scored against both `name` and `old_name`; the higher match wins and records which field matched (`name` or `old_name`):
   - Exact normalised full match: `1000`
   - Starts-with match: `700`
   - All query words present as whole words: `500`
   - Word-prefix match: `350`
   - Substring fallback: `250`
   - Fuzzy match (Damerau-Levenshtein distance — counts single-letter inserts, deletes, substitutions, and adjacent letter swaps like `mnahtan` → `manthan` as **1 edit**): base `320` minus `55` per edit.
   - **Noise control:** No fuzzy matching on words under 4 characters; up to 1 edit for words of 4–6 chars; up to 2 edits for words of 7+ chars. Single-character queries ask the user to type at least 2 characters.
4. **Tie-breaks & floor** — Current-name matches receive a `+40` bonus over old-name matches (so active names rank slightly ahead while old names remain easy to find). Active status gives only a tiny `+10` tie-break so non-Active companies are never hidden. Matches below `MIN_SCORE` (`180`) are dropped so nonsense returns a helpful no-results screen.
5. **Filters** — State and status filters run *after* scoring so ranking never changes. If a search has matches overall but filters narrow them to zero, the UI explains exactly which filter blocked them and offers a one-click clear button.
6. **Safe highlighting** — `highlightMatches()` escapes HTML on every piece of text before wrapping matched words in `<mark>`, preventing XSS.

---

## How to run locally
1. Double-click **`START.bat`** on Windows (starts Python's local server on port 8000 and opens your browser), **or** run:
   ```bash
   python -m http.server 8000
   ```
   then open `http://localhost:8000/`.
2. Open `http://localhost:8000/tests/search-tests.html` to run the automated browser test suite (**34 / 34 tests passing**).
3. To regenerate `data/companies.json` from `data/companies.csv`:
   ```bash
   python tools/csv-to-json.py
   ```

---

## Project files
| File | Purpose |
| --- | --- |
| `index.html` | Page structure, semantic landmarks, accessible labels, search form, filters, empty/error states |
| `style.css` | FileSure purple theme, desktop + 360px mobile layout, WCAG AA/AAA contrast, reduced-motion support |
| `app.js` | Data loading, normalisation, CIN + Damerau-Levenshtein scoring engine, formatters, card rendering, filters, URL state |
| `data/companies.csv` | Original 600-row CSV (unedited) |
| `data/companies.json` | JSON converted from `data/companies.csv` (verified 600/600 identical) |
| `tools/csv-to-json.py` | Simple Python script to regenerate `data/companies.json` |
| `tests/search-tests.html` | Browser test page covering misspellings, old names, CIN, near-twins, filters, formatters, XSS escaping, and edge cases |
| `START.bat` | One-click Windows local server launcher |
| `AI-MISTAKES.md` | Honest log of real AI mistakes caught and fixed during development |
| `ai-chats/` | Unedited AI conversation transcripts |

---

## Design decisions
- **Plain vanilla HTML/CSS/JS, no build step, no CDN:** Everything works offline and is easy to walk through and edit live in an interview.
- **Trust cues for near-twins and old names:** Every card surfaces status (dot + label, never color alone), state, formatted incorporation date, Indian-formatted paid-up capital, copyable monospace CIN, matched-field badges, and a `Formerly:` line when an old name exists.
- **Zero-by-filter recovery:** Distinguishes "nothing matched your query" from "your query matched, but your filter hid it."

---

## Known limitations
- Uses the provided 600-company fictional sample dataset (English company names and alphanumeric CINs only).
- Fuzzy thresholds (`1` edit for 4–6 chars, `2` edits for 7+ chars) are hand-tuned for these 600 records; a million-row production index would need inverted/trigram indexing on a backend.
- Results display is capped at the top 50 cards to keep rendering fast (total match count is always shown truthfully).

---

## How AI was used
AI (Antigravity) was used step-by-step from Prompt 1 to Prompt 9 with tests run after each step. Real bugs introduced by AI — including a 1-character search noise bug, a dropped `showOnly()` helper during refactor, a CSS `[hidden]` override, and a 360px mobile grid-overflow issue — were caught by automated and real-Chrome visual testing and documented in [`AI-MISTAKES.md`](AI-MISTAKES.md). Unedited chats are stored in [`ai-chats/`](ai-chats/).
