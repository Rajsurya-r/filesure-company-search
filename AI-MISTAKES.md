# AI Mistakes Log

A truthful log of real mistakes made by AI during this project, how each mistake was caught, and how it was fixed. Keep entries honest — reviewing and correcting AI mistakes is part of the FileSure assessment.

| Date | Prompt / Area | What AI did wrong | How it was caught | Fix applied |
| --- | --- | --- | --- | --- |
| 2026-12-25 | Prompt 2 / Search engine | In the first draft of `searchCompanies()`, a single-character query `"a"` returned 74 noisy matches via `startsWith` (contradicting the test expectation of 0 noisy results for 1-char input) and repeated words like `"Kaveriya Kaveriya..."` were not deduplicated. | Running the search engine test suite in Node against `data/companies.json` showed `"a" => name 74 Aarohan Agro Private Limited [name/starts_with 766]`. | Added a `normQuery.length < 2` guard returning `queryType: "too_short"` (shown as "Type at least 2 characters to search.") and deduplicated `queryTokens` with `new Set(...)`. |
