# PLAN — FileSure Company Search

## 1. Who it is for, and what "good" means
Users: CAs, lawyers, business owners. They search with imperfect memory: misspellings ("Kaverya Tradng"), old names ("Everline Foods"), partial CINs, or a name shared by 5 near-twins. First visit, no instructions, phone or laptop.
Judged on: does it find misspelt/old/near-twin companies, is it clear and pleasant, how you prompt, can you explain it simply. Next round is live: change your own page on a video call with AI while talking. So the code must be simple enough for YOU to explain and modify live. Prefer boring, readable vanilla JS over clever frameworks.

## 2. Tech choice (keep it explainable)
- Plain `index.html` + `style.css` + `app.js`. No build step, no framework, no CDN dependency that can break offline/live.
- Data: convert `companies.csv` → `data/companies.json` at build time with a small Node/Python script `tools/csv-to-json.py` kept in repo; also ship original CSV in repo. Page fetches JSON (works on GitHub Pages; note: `file://` fetch may fail — use local server `START.bat` / `python -m http.server` for testing, and handle fetch failure with a clear error state).
- Search engine: hand-written, explainable scoring (see §4). No fuzzy library — you must explain every line live. 600 rows = instant in browser; precompute normalised fields once at load.
- Hosting: GitHub Pages from `main` branch root. Repo public.

## 3. Page design — "live on filesure.in tomorrow"
FileSure purple, professional, calm. No gradients-for-fun, no emoji icons, no stock photos.
- Palette: deep purple primary `#5B21B6`-family (match FileSure logo purple ~`#A855C7/#7C3AED` range — pick one primary, one dark ink `#1F1633`, neutral grey text, white cards, light lavender page tint `#F7F3FC`). Status colours must not rely on colour alone: Active = green dot + text, Strike Off = grey/red, Amalgamated = amber, Under Liquidation = red outline. Always text label.
- Typography: system stack or Inter via Google Fonts with system fallback. Big clear H1, 16px+ body, generous line-height. Numbers tabular.
- Layout desktop: top bar (FileSure-style wordmark text "FileSure" + "Company Search" + small "Sample dataset · 600 companies" badge), hero search block centred max-width ~880px, filters row under search, results list below, footer with data note.
- Layout mobile (360px): search full width, filters stack (state, status as native `<select>` for reliability), result cards stack, tap targets ≥44px, no horizontal scroll, CIN wraps/truncates with copy button.
- Hero copy (write your own final, this is direction): H1 "Find any Indian company, even if you don't remember its exact name." Sub: "Search by name, old name or CIN. Spelling mistakes are okay." Search placeholder: "Try 'Kaveriya Trading', an old name, or a CIN…"
- Trust details: result count ("6 companies match"), "Showing best matches first", matched-field badge ("Matched old name", "Matched CIN", "Close spelling"), last-updated/sample note, keyboard hint ("/" focuses search, ↑↓ + Enter) if implemented.
- Result card (distinguish near-twins): Company name (highlight matched words), status pill, state, incorporated year/date, CIN in mono with copy button, paid-up capital formatted Indian style (₹47.4 lakh / ₹1.42 crore — implement lakh/crore formatting, test it), old name line when present ("Formerly: Everline Foods Pvt Ltd"). Two Kaveriya Trading cards must differ visibly by state + CIN + year + status at a glance.
- Detail expansion: click/Enter expands card (or side panel on desktop) with all fields in a clean definition list + "Why this matched" line. Keep simple: expandable card, no separate page/routing.

## 4. Search & ranking (the heart — design before code)
Normalisation: lowercase, trim, collapse spaces, strip punctuation, expand/strip legal suffixes for matching (private limited / pvt ltd / limited / ltd / llp) but keep original for display. Also normalise "&"→"and", remove double letters variant? No — handle via edit distance.
Query types, detect in order:
1. **CIN-like** (alphanumeric, contains digits, length ≥6, e.g. `U91543WB1991PTC100411` or partial `91543WB`): match company_number exact > prefix > substring. Case-insensitive, ignore spaces/hyphens.
2. **Name / old name**: score every company against both `name` and `old_name`, keep best, remember which field matched.
Scoring per company (explainable, tunable constants at top of app.js):
- Exact normalised full match: 1000. Starts-with: 700. All query words present as whole words: 500 + word coverage. Word prefix match: 350. Substring: 250.
- Fuzzy: for each query word ≥4 chars, best token similarity via Levenshtein distance ≤1 (short words) / ≤2 (words ≥7 chars) or Damerau transposition; add scaled points, penalise distance. Single-character and 2–3 char queries: prefix/substring only (fuzzy on tiny words = noise).
- Bonuses: matched in current name > old name (old name still findable, badge shown); Active status small tie-break bonus only (never hide non-active); shorter name length tie-break (exact-ish names first); earlier? No — incorporated date is not relevance.
- Threshold: drop scores below a floor so nonsense returns no-results state, not random companies. Tune with test set (§7).
- Multi-word: require reasonable coverage; "Kaveriya Trading" must rank all 6 Kaveriya Trading above Kaveriya Chemicals, and "Manthan Logistics" its 7 above other Manthans.
- Debounce input ~120ms, search-as-you-type, also form submit. Highlight matched tokens in name/old name with `<mark>` (escape HTML first — XSS-safe rendering everywhere, data is untrusted text).
- Cap rendered results (e.g. top 50) with "Showing top 50 of N — add a state/status filter or more of the name" note. Result count always truthful.

## 5. Filters, states, edge cases
- Filters: State (All + 10 states with counts), Status (All + 4 with counts), combinable with search, clear-all button, active filter chips removable. Filters apply after search scoring; count updates. Sort control optional: Relevance (default) / Name A–Z / Newest incorporated. Only add if time — relevance first.
- **Empty input (first load):** not a blank page. Show: example search chips (clickable: a misspelling, an old name, a CIN, a near-twin name), browse counts by status/state, and either top Active companies or "Start typing" guidance. Decide in Prompt 3; must look designed, not empty.
- **No results:** clear message with the query echoed safely, what to try next: check spelling, try fewer words, try old name, clear filters (button), browse all. If filters caused zero but search alone has hits, say so specifically ("3 match your search, none in Kerala — clear state filter").
- **Very long input:** cap query length (e.g. 120 chars) with gentle note, layout must not break, no freeze (scoring 600 rows is fine; still guard token count).
- **Wrong/garbage input:** symbols only, numbers only, Hindi/Tamil script, emoji — no crash, sensible no-results or CIN path.
- Loading state while JSON loads (skeleton/spinner text), error state if data fails ("Couldn't load company list — refresh" + retry button).
- URL state: reflect `?q=&state=&status=` so a search is shareable/bookmarkable; back button works. Nice-to-have, high professional signal, cheap to add.
- Accessibility: `<label>`s, `aria-live` polite result count, focus visible, Esc clears search, full keyboard path, reduced-motion respect, colour contrast checked.

## 6. Repo structure
```
index.html  style.css  app.js
data/companies.json  data/companies.csv (original, unedited)
tools/csv-to-json.py
tests/search-tests.html (or tests.js run in browser console/page) — §7 cases with pass/fail
ai-chats/  (exported Antigravity chats, unedited)
AI-MISTAKES.md  README.md (live link, how search works in simple English, how to run, design decisions)
START.bat (local server for Windows testing)
```
README must let a reviewer understand in 2 minutes: live link first, screenshot optional, search approach, known limitations (sample data, fuzzy threshold choices), how AI was used.

## 7. Test set (build these into tests page; all must pass before submit)
Misspellings: `Kaverya Tradng` → Kaveriya Trading companies top; `Bluepeek Softwere` → Bluepeak Software India; `Chandka Textils` → Chandika Textiles; transposition `Mnahtan Logistics` → Manthan Logistics.
Old names: `Everline Foods` → Quillon Agro India (badge: old name); `Harbourly Electricals` → Manthan Logistics U16488TG1997PTC100685; partial old `Udayan Healthcare` → Vasundhra Packaging.
CIN: full `U91543WB1991PTC100411` → exactly that company first; lowercase same; partial `91543WB1991` → that company; CIN with spaces.
Near-twins: `Kaveriya Trading` → 6 results, distinguishable, Kaveriya Chemicals below/not above; `Chandika Textiles` → 5, incl. India variant ranked sensibly; `Manthan Logistics` → 7.
Filters: `Bluepeak` + Kerala → Bluepeak Software India only-ish; `Kaveriya` + Strike Off; filter-only browse (empty query + Tamil Nadu + Active) count correct vs CSV.
Edge: empty, spaces only, `!!!`, `a`, 200-char paste, `zzzzqqqq` no-results with help, query + filter zero-but-search-nonzero message.
Formatting: capital ₹2,00,000 → "₹2 lakh"; ₹49,900,000 → "₹4.99 crore"; date `1991-10-04` → "4 Oct 1991".
Mobile: 360×640 — search, filters, cards, no sideways scroll. Keyboard-only run. Long company name wrap.

## 8. Timeline (about 3h build; protect video time)
0:00–0:15 Setup, repo, CSV→JSON, skeleton page. 0:15–1:00 Search engine + ranking + tests. 1:00–1:40 Design polish desktop+mobile, cards, filters. 1:40–2:10 Edge states, a11y, URL state, capital/date formatting. 2:10–2:30 Deploy GitHub Pages, test live link on phone, README. 2:30–3:00 Fix list from own testing, export AI chats, final commit. Then video (script below), then submit form. **Submit at least 2 hours before deadline** — live-link or upload problems are the classic failure.
Cut order if behind: sort control → URL state → detail expansion animation. Never cut: fuzzy/old-name/CIN correctness, no-results help, mobile layout, live link, chats, video.

## 9. Video script (≤10 min, face + voice + screen; rehearse once, one take is fine)
0:00–0:30 Who you are, what you built, live link on screen. 0:30–3:00 Demo: misspelling search, old-name search, CIN search, near-twin distinction, state+status filter, no-results help, phone view (resize or real phone). 3:00–4:30 Design decision you are proud of (pick ONE, e.g. matched-field badge + "Formerly:" line so users trust old-name results; or near-twin card hierarchy). 4:30–7:30 Code walkthrough: data load, normalisation, scoring constants, fuzzy distance, rendering/highlight, filters — simple English, point at lines. 7:30–9:00 AI mistake you caught (from AI-MISTAKES.md: show before/after or test that failed) and how you fixed/steered it. 9:00–9:40 Limitations + what you would do next. End before 10:00. Record face in corner (OBS/Loom/Zoom local), check audio, upload unlisted/public link as form requires — test link in private window.

## 10. Live-round readiness
After submitting, keep repo + Antigravity open-able. Practise explaining: normalisation, scoring order, Levenshtein in one sentence ("count letter changes between two words"), why old-name matches rank slightly lower, how filters combine, how highlighting escapes HTML. Practise one live change with AI: add a sort option or change a colour/spacing, talking aloud. That is the next round.
