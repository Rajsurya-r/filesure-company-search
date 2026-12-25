// FileSure Company Search — Prompt 2: Search engine (plain, explainable vanilla JS)
// Everything runs locally in the browser over 600 sample company rows.

const DATA_URL = "data/companies.json";

// Scoring constants — kept at the top so they are easy to read, tune, and explain live.
const SCORING = {
  EXACT_MATCH: 1000,          // Full normalised name matches the query
  STARTS_WITH: 700,           // Normalised name starts with the query
  ALL_WORDS_EXACT: 500,       // Every query word matches a whole word (any order)
  WORD_PREFIX: 350,           // Query word matches the start of a word
  SUBSTRING: 250,             // Entire query appears somewhere inside the name
  FUZZY_BASE: 320,            // Base score for typo matches (average per word)
  FUZZY_PENALTY_PER_EDIT: 55, // Subtracted for each single-letter mistake
  CIN_EXACT: 1200,            // Exact CIN match
  CIN_PREFIX: 900,            // Query matches the beginning of the CIN
  CIN_SUBSTRING: 650,         // Query appears inside the CIN
  CURRENT_NAME_BONUS: 40,     // Prefer current name slightly over old name
  ACTIVE_TIEBREAK: 10,        // Tiny tie-break for Active companies (never hides others)
  SHORTER_NAME_MAX_BONUS: 20, // Slight preference for shorter, closer-length names
  MIN_SCORE: 180,             // Minimum score to show; drops noise/nonsense
  MAX_DISPLAY: 50,            // Cap rendered results so the page stays fast
  MAX_QUERY_LENGTH: 120,      // Protect against huge pasted text
  DEBOUNCE_MS: 120,           // Wait briefly while typing before re-searching
};

// Legal suffixes removed ONLY for matching (original names are always displayed untouched).
const LEGAL_SUFFIXES = [
  "private limited",
  "pvt limited",
  "private ltd",
  "pvt ltd",
  "limited",
  "ltd",
  "llp",
];

// ---------- Pure helpers (safe to reuse in tests/search-tests.html) ----------

function escapeHtml(text) {
  return String(text ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function normalizeBase(text) {
  return String(text ?? "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function stripLegalSuffix(normalized) {
  let result = normalized;
  for (const suffix of LEGAL_SUFFIXES) {
    const pattern = new RegExp(`(?:^|\\s)${suffix}$`);
    if (pattern.test(result)) {
      const stripped = result.replace(pattern, "").trim();
      if (stripped.length > 0) {
        result = stripped;
        break;
      }
    }
  }
  return result;
}

function normalizeForMatch(text) {
  return stripLegalSuffix(normalizeBase(text));
}

function normalizeCin(text) {
  return String(text ?? "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
}

// Detect CIN-like queries: alphanumeric (ignoring spaces/hyphens), length >= 6, contains at least one digit.
function isCinLikeQuery(rawQuery) {
  const cleaned = normalizeCin(rawQuery);
  if (cleaned.length < 6) return false;
  if (!/\d/.test(cleaned)) return false;
  // Allow only letters, digits, spaces, hyphens, slashes in the original query
  const strippedNoise = String(rawQuery ?? "").replace(/[\s\-_/]/g, "");
  return /^[A-Za-z0-9]+$/.test(strippedNoise);
}

// Damerau-Levenshtein distance: counts single-letter edits (insert, delete, substitute)
// plus adjacent letter swaps (transpositions like "Mnahtan" -> "Manthan" count as 1).
function damerauLevenshtein(a, b) {
  const m = a.length;
  const n = b.length;
  if (a === b) return 0;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let val = Math.min(
        dp[i - 1][j] + 1,      // deletion
        dp[i][j - 1] + 1,      // insertion
        dp[i - 1][j - 1] + cost // substitution
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        val = Math.min(val, dp[i - 2][j - 2] + 1); // transposition
      }
      dp[i][j] = val;
    }
  }
  return dp[m][n];
}

// Allowed typo distance scales with word length so short words don't create noisy matches.
function maxEditDistanceForWord(word) {
  if (word.length < 4) return 0;
  if (word.length <= 6) return 1;
  return 2;
}

// Precompute normalised fields once at load time for fast searching.
function prepareCompanies(rawList) {
  return rawList.map((company) => {
    const normName = normalizeForMatch(company.name);
    const normOldName = normalizeForMatch(company.old_name);
    return {
      ...company,
      _cin: normalizeCin(company.company_number),
      _normName: normName,
      _normNameFull: normalizeBase(company.name),
      _nameTokens: normName ? normName.split(" ") : [],
      _normOldName: normOldName,
      _normOldNameFull: normalizeBase(company.old_name),
      _oldNameTokens: normOldName ? normOldName.split(" ") : [],
    };
  });
}

// Score one company field (either current name or old name) against the normalised query.
function scoreTextField(normQuery, queryTokens, normTarget, normTargetFull, targetTokens) {
  if (!normTarget || !normQuery) return null;

  const isExact = normTarget === normQuery || normTargetFull === normQuery;
  if (isExact) {
    return {
      score: SCORING.EXACT_MATCH,
      matchType: "exact",
      matchedTokens: queryTokens.slice(),
      reason: "Exact name match",
    };
  }

  // Starts-with match on full normalised name
  if (normTarget.startsWith(normQuery)) {
    const allWhole = queryTokens.every((qt) => targetTokens.includes(qt));
    return {
      score: SCORING.STARTS_WITH + (allWhole ? 60 : 0),
      matchType: "starts_with",
      matchedTokens: queryTokens.slice(),
      reason: "Name starts with your search",
    };
  }

  // Match each query word against target words (exact > prefix > fuzzy)
  let exactWordCount = 0;
  let prefixWordCount = 0;
  let fuzzyWordCount = 0;
  let totalEdits = 0;
  const matchedTokens = [];

  for (const qt of queryTokens) {
    let bestWordMatch = null; // { kind: "exact"|"prefix"|"fuzzy", dist: number, token: string }

    for (const tt of targetTokens) {
      if (tt === qt) {
        bestWordMatch = { kind: "exact", dist: 0, token: tt };
        break;
      }
      if (tt.startsWith(qt)) {
        if (!bestWordMatch || bestWordMatch.kind === "fuzzy") {
          bestWordMatch = { kind: "prefix", dist: 0, token: tt };
        }
        continue;
      }
      const maxDist = maxEditDistanceForWord(qt);
      if (maxDist > 0 && Math.abs(tt.length - qt.length) <= maxDist) {
        const dist = damerauLevenshtein(qt, tt);
        if (dist <= maxDist) {
          if (
            !bestWordMatch ||
            (bestWordMatch.kind === "fuzzy" && dist < bestWordMatch.dist)
          ) {
            bestWordMatch = { kind: "fuzzy", dist, token: tt };
          }
        }
      }
    }

    if (bestWordMatch) {
      matchedTokens.push(bestWordMatch.token);
      if (bestWordMatch.kind === "exact") exactWordCount++;
      else if (bestWordMatch.kind === "prefix") prefixWordCount++;
      else {
        fuzzyWordCount++;
        totalEdits += bestWordMatch.dist;
      }
    }
  }

  const matchedCount = exactWordCount + prefixWordCount + fuzzyWordCount;

  // For single-word or 2-word queries, require all query words to match so near-twins stay clean.
  // For longer queries (3+ words), allow at most 1 missing word? Actually require full coverage
  // when query is 2 words (e.g. "Kaveriya Trading" must return 6, not Kaveriya Chemicals).
  const requiredWords =
    queryTokens.length <= 2 ? queryTokens.length : Math.ceil(queryTokens.length * 0.75);

  if (matchedCount >= requiredWords && matchedCount > 0) {
    const coverage = matchedCount / queryTokens.length;
    if (exactWordCount === queryTokens.length) {
      return {
        score: SCORING.ALL_WORDS_EXACT + Math.round(coverage * 40),
        matchType: "all_words",
        matchedTokens,
        reason: "All search words matched",
      };
    }
    if (fuzzyWordCount === 0 && prefixWordCount > 0) {
      return {
        score: SCORING.WORD_PREFIX + Math.round(coverage * 40) + exactWordCount * 20,
        matchType: "prefix",
        matchedTokens,
        reason: "Matched beginning of words",
      };
    }
    if (fuzzyWordCount > 0) {
      const score =
        SCORING.FUZZY_BASE +
        exactWordCount * 35 +
        prefixWordCount * 20 -
        totalEdits * SCORING.FUZZY_PENALTY_PER_EDIT +
        Math.round(coverage * 30);
      return {
        score,
        matchType: "fuzzy",
        matchedTokens,
        reason: `Close spelling match (${totalEdits} letter ${totalEdits === 1 ? "change" : "changes"})`,
      };
    }
  }

  // Fallback substring match for short/partial queries (e.g. "verlin", or single fragments)
  if (normQuery.length >= 2 && normTarget.includes(normQuery)) {
    return {
      score: SCORING.SUBSTRING,
      matchType: "substring",
      matchedTokens: [normQuery],
      reason: "Matched part of the name",
    };
  }

  return null;
}

// Main search function. Returns { queryType, totalMatches, results } (results already sorted).
function searchCompanies(preparedList, rawQuery) {
  const truncatedQuery = String(rawQuery ?? "").slice(0, SCORING.MAX_QUERY_LENGTH).trim();
  if (!truncatedQuery) {
    return { queryType: "empty", totalMatches: 0, results: [] };
  }

  // 1. CIN path
  if (isCinLikeQuery(truncatedQuery)) {
    const cinQuery = normalizeCin(truncatedQuery);
    const hits = [];
    for (const company of preparedList) {
      let score = 0;
      let matchType = "";
      let reason = "";
      if (company._cin === cinQuery) {
        score = SCORING.CIN_EXACT;
        matchType = "cin_exact";
        reason = "Exact CIN match";
      } else if (company._cin.startsWith(cinQuery)) {
        score = SCORING.CIN_PREFIX;
        matchType = "cin_prefix";
        reason = "CIN starts with your search";
      } else if (company._cin.includes(cinQuery)) {
        score = SCORING.CIN_SUBSTRING;
        matchType = "cin_substring";
        reason = "Matched part of the CIN";
      }
      if (score > 0) {
        hits.push({
          company,
          score: score + (company.status === "Active" ? SCORING.ACTIVE_TIEBREAK : 0),
          matchedField: "cin",
          matchType,
          matchedTokens: [cinQuery],
          reason,
        });
      }
    }
    hits.sort((a, b) => b.score - a.score || a.company.name.localeCompare(b.company.name));
    return {
      queryType: "cin",
      totalMatches: hits.length,
      results: hits,
    };
  }

  // 2. Name / old-name path
  const normQuery = normalizeForMatch(truncatedQuery);
  if (!normQuery) {
    return { queryType: "symbols", totalMatches: 0, results: [] };
  }
  if (normQuery.length < 2) {
    return { queryType: "too_short", totalMatches: 0, results: [] };
  }
  const queryTokens = [...new Set(normQuery.split(" ").filter(Boolean))].slice(0, 12);
  const hits = [];

  for (const company of preparedList) {
    const nameMatch = scoreTextField(
      normQuery,
      queryTokens,
      company._normName,
      company._normNameFull,
      company._nameTokens
    );
    const oldMatch = company._normOldName
      ? scoreTextField(
          normQuery,
          queryTokens,
          company._normOldName,
          company._normOldNameFull,
          company._oldNameTokens
        )
      : null;

    let best = null;
    if (nameMatch) {
      best = {
        ...nameMatch,
        matchedField: "name",
        score: nameMatch.score + SCORING.CURRENT_NAME_BONUS,
      };
    }
    if (oldMatch) {
      const oldCandidate = {
        ...oldMatch,
        matchedField: "old_name",
        score: oldMatch.score,
        reason: `Matched old name (${oldMatch.reason.toLowerCase()})`,
      };
      if (!best || oldCandidate.score > best.score) {
        best = oldCandidate;
      }
    }

    if (!best) continue;

    // Tiny tie-breaks: shorter closer-length name + Active status (never hides non-Active)
    const targetLen =
      best.matchedField === "old_name" ? company._normOldName.length : company._normName.length;
    const lenBonus = Math.max(0, SCORING.SHORTER_NAME_MAX_BONUS - Math.round(targetLen / 3));
    const activeBonus = company.status === "Active" ? SCORING.ACTIVE_TIEBREAK : 0;
    const finalScore = best.score + lenBonus + activeBonus;

    if (finalScore >= SCORING.MIN_SCORE) {
      hits.push({
        company,
        score: finalScore,
        matchedField: best.matchedField,
        matchType: best.matchType,
        matchedTokens: best.matchedTokens,
        reason: best.reason,
      });
    }
  }

  hits.sort((a, b) => b.score - a.score || a.company.name.localeCompare(b.company.name));
  return {
    queryType: "name",
    totalMatches: hits.length,
    results: hits,
  };
}

// ---------- Formatters & safe highlighting (Prompt 4) ----------

const MONTHS_SHORT = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

// Format ISO date "1991-10-04" -> "4 Oct 1991" without timezone shifts.
function formatDate(isoDate) {
  const str = String(isoDate ?? "").trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str);
  if (!match) return str || "Not available";
  const year = match[1];
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  if (monthIdx < 0 || monthIdx > 11 || day < 1 || day > 31) return str;
  return `${day} ${MONTHS_SHORT[monthIdx]} ${year}`;
}

// Format Indian Rupee capital: 200000 -> "₹2 lakh", 49900000 -> "₹4.99 crore".
function formatIndianCapital(amount) {
  const num = Number(amount);
  if (!Number.isFinite(num) || num < 0) return "Not available";
  if (num >= 10000000) {
    const crore = (num / 10000000).toFixed(2).replace(/\.?0+$/, "");
    return `₹${crore} crore`;
  }
  if (num >= 100000) {
    const lakh = (num / 100000).toFixed(2).replace(/\.?0+$/, "");
    return `₹${lakh} lakh`;
  }
  return `₹${num.toLocaleString("en-IN")}`;
}

function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Safely highlight matched tokens with <mark> (raw text is HTML-escaped on every chunk).
function highlightMatches(text, tokens) {
  const raw = String(text ?? "");
  const cleanTokens = [...new Set((tokens || []).map((t) => String(t).trim()).filter((t) => t.length >= 2))]
    .sort((a, b) => b.length - a.length);
  if (cleanTokens.length === 0) return escapeHtml(raw);

  const pattern = new RegExp(`(${cleanTokens.map(escapeRegex).join("|")})`, "gi");
  const parts = raw.split(pattern);
  return parts
    .map((part, idx) => (idx % 2 === 1 ? `<mark>${escapeHtml(part)}</mark>` : escapeHtml(part)))
    .join("");
}

function getMatchBadge(item) {
  if (item.matchedField === "cin") {
    return { label: "Matched CIN", cls: "badge-cin" };
  }
  if (item.matchedField === "old_name") {
    return { label: "Matched old name", cls: "badge-old" };
  }
  if (item.matchType === "fuzzy") {
    return { label: "Close spelling", cls: "badge-fuzzy" };
  }
  return null;
}

// Filter helper (Prompt 5): applies state and status filters without changing search ranking.
function applyFilters(items, filters = {}) {
  const stateFilter = String(filters.state ?? "").trim();
  const statusFilter = String(filters.status ?? "").trim();
  return items.filter((item) => {
    const c = item.company || item;
    if (stateFilter && c.state !== stateFilter) return false;
    if (statusFilter && c.status !== statusFilter) return false;
    return true;
  });
}

// Compute counts for state & status dropdowns (always from the full dataset).
function computeFacetCounts(preparedList) {
  const states = {};
  const statuses = {};
  for (const c of preparedList) {
    states[c.state] = (states[c.state] || 0) + 1;
    statuses[c.status] = (statuses[c.status] || 0) + 1;
  }
  return { states, statuses };
}

// Combined search + browse + filter helper (reusable in tests).
function searchAndFilter(preparedList, rawQuery, filters = {}) {
  const stateFilter = String(filters.state ?? "").trim();
  const statusFilter = String(filters.status ?? "").trim();
  const hasFilters = Boolean(stateFilter || statusFilter);
  const trimmed = String(rawQuery ?? "").trim();

  if (!trimmed) {
    if (!hasFilters) {
      return {
        mode: "empty",
        queryType: "empty",
        baseTotal: preparedList.length,
        totalMatches: 0,
        results: [],
      };
    }
    const browseItems = preparedList.map((company) => ({
      company,
      score: 0,
      matchedField: "browse",
      matchType: "browse",
      matchedTokens: [],
      reason: "Shown by selected filter",
    }));
    const filtered = applyFilters(browseItems, { state: stateFilter, status: statusFilter });
    filtered.sort((a, b) => a.company.name.localeCompare(b.company.name));
    return {
      mode: "browse",
      queryType: "browse",
      baseTotal: preparedList.length,
      totalMatches: filtered.length,
      results: filtered,
    };
  }

  const searchRes = searchCompanies(preparedList, trimmed);
  const filtered = applyFilters(searchRes.results, { state: stateFilter, status: statusFilter });
  const withoutState = stateFilter
    ? applyFilters(searchRes.results, { state: "", status: statusFilter }).length
    : filtered.length;
  const withoutStatus = statusFilter
    ? applyFilters(searchRes.results, { state: stateFilter, status: "" }).length
    : filtered.length;

  return {
    mode: "search",
    queryType: searchRes.queryType,
    baseTotal: searchRes.totalMatches,
    totalMatches: filtered.length,
    results: filtered,
    withoutStateCount: withoutState,
    withoutStatusCount: withoutStatus,
  };
}

// Expose pure engine & formatters for tests/search-tests.html and Node checks.
globalThis.FileSureSearch = {
  SCORING,
  escapeHtml,
  normalizeBase,
  stripLegalSuffix,
  normalizeForMatch,
  normalizeCin,
  isCinLikeQuery,
  damerauLevenshtein,
  prepareCompanies,
  searchCompanies,
  applyFilters,
  computeFacetCounts,
  searchAndFilter,
  formatDate,
  formatIndianCapital,
  highlightMatches,
  getMatchBadge,
};

// ---------- UI wiring (Prompt 3: styled page + empty state + keyboard shortcuts) ----------

function statusSlug(status) {
  return String(status ?? "")
    .toLowerCase()
    .replace(/\s+/g, "-");
}

function initApp() {
  const loadingState = document.getElementById("loading-state");
  const errorState = document.getElementById("error-state");
  const errorMessage = document.getElementById("error-message");
  const emptyState = document.getElementById("empty-state");
  const resultsSection = document.getElementById("results-section");
  const statusEl = document.getElementById("status");
  const capNoteEl = document.getElementById("cap-note");
  const lengthNoteEl = document.getElementById("length-note");
  const messagePanelEl = document.getElementById("message-panel");
  const retryBtn = document.getElementById("retry-btn");
  const searchForm = document.getElementById("search-form");
  const searchInput = document.getElementById("search-input");
  const clearBtn = document.getElementById("clear-btn");
  const stateFilterEl = document.getElementById("state-filter");
  const statusFilterEl = document.getElementById("status-filter");
  const clearFiltersBtn = document.getElementById("clear-filters-btn");
  const activeFiltersEl = document.getElementById("active-filters");
  const resultsEl = document.getElementById("results");
  const statusSummaryEl = document.getElementById("status-summary");
  const exampleChipsEl = document.getElementById("example-chips");
  const datasetBadgeEl = document.getElementById("dataset-badge");

  if (!statusEl || !retryBtn || !searchInput || !resultsEl) return;

  let preparedCompanies = [];
  let debounceTimer = null;
  let lastWasTruncated = false;

  function showOnly(section) {
    if (loadingState) loadingState.hidden = section !== "loading";
    if (errorState) errorState.hidden = section !== "error";
    if (emptyState) emptyState.hidden = section !== "empty";
    if (resultsSection) resultsSection.hidden = section !== "results";
  }

  // Enforce max query length safely (handles pastes > 120 chars without breaking layout).
  function enforceMaxLength() {
    if (searchInput.value.length > SCORING.MAX_QUERY_LENGTH) {
      searchInput.value = searchInput.value.slice(0, SCORING.MAX_QUERY_LENGTH);
      lastWasTruncated = true;
    }
    if (lengthNoteEl) {
      if (lastWasTruncated && searchInput.value.length === SCORING.MAX_QUERY_LENGTH) {
        lengthNoteEl.textContent = `Search trimmed to ${SCORING.MAX_QUERY_LENGTH} characters so results stay fast.`;
        lengthNoteEl.hidden = false;
      } else {
        lengthNoteEl.hidden = true;
        if (searchInput.value.length < SCORING.MAX_QUERY_LENGTH) lastWasTruncated = false;
      }
    }
  }

  // URL state (?q=&state=&status=) so searches are shareable and Back/Forward work.
  function readUrlState() {
    try {
      const params = new URLSearchParams(window.location.search);
      return {
        q: (params.get("q") || "").slice(0, SCORING.MAX_QUERY_LENGTH),
        state: params.get("state") || "",
        status: params.get("status") || "",
      };
    } catch {
      return { q: "", state: "", status: "" };
    }
  }

  function writeUrlState(push = false) {
    try {
      const params = new URLSearchParams();
      const q = searchInput.value.trim();
      const { state, status } = getCurrentFilters();
      if (q) params.set("q", q);
      if (state) params.set("state", state);
      if (status) params.set("status", status);
      const next = params.toString()
        ? `${window.location.pathname}?${params.toString()}`
        : window.location.pathname;
      if (next === `${window.location.pathname}${window.location.search}`) return;
      if (push) {
        window.history.pushState(null, "", next);
      } else {
        window.history.replaceState(null, "", next);
      }
    } catch {
      // Ignore history errors on restricted protocols (e.g. file://).
    }
  }

  function applyUrlStateToInputs() {
    const { q, state, status } = readUrlState();
    searchInput.value = q;
    if (stateFilterEl) {
      const valid = Array.from(stateFilterEl.options).some((o) => o.value === state);
      stateFilterEl.value = valid ? state : "";
    }
    if (statusFilterEl) {
      const valid = Array.from(statusFilterEl.options).some((o) => o.value === status);
      statusFilterEl.value = valid ? status : "";
    }
  }

  function getCurrentFilters() {
    return {
      state: stateFilterEl ? stateFilterEl.value : "",
      status: statusFilterEl ? statusFilterEl.value : "",
    };
  }

  function populateFilterOptions() {
    const { states, statuses } = computeFacetCounts(preparedCompanies);
    if (stateFilterEl) {
      const current = stateFilterEl.value;
      const sortedStates = Object.keys(states).sort((a, b) => a.localeCompare(b));
      stateFilterEl.innerHTML =
        `<option value="">All states (${preparedCompanies.length})</option>` +
        sortedStates
          .map((st) => `<option value="${escapeHtml(st)}">${escapeHtml(st)} (${states[st]})</option>`)
          .join("");
      stateFilterEl.value = current;
    }
    if (statusFilterEl) {
      const current = statusFilterEl.value;
      const order = ["Active", "Amalgamated", "Strike Off", "Under Liquidation"];
      statusFilterEl.innerHTML =
        `<option value="">All statuses (${preparedCompanies.length})</option>` +
        order
          .filter((s) => statuses[s] != null)
          .map((s) => `<option value="${escapeHtml(s)}">${escapeHtml(s)} (${statuses[s]})</option>`)
          .join("");
      statusFilterEl.value = current;
    }
  }

  function renderActiveFilterChips() {
    const { state, status } = getCurrentFilters();
    const hasAny = Boolean(state || status);
    if (clearFiltersBtn) clearFiltersBtn.hidden = !hasAny;
    if (!activeFiltersEl) return;
    if (!hasAny) {
      activeFiltersEl.hidden = true;
      activeFiltersEl.innerHTML = "";
      return;
    }
    const chips = [];
    if (state) {
      chips.push(
        `<button type="button" class="filter-chip" data-clear-filter="state" aria-label="Remove state filter ${escapeHtml(state)}">State: ${escapeHtml(state)} <span aria-hidden="true">&times;</span></button>`
      );
    }
    if (status) {
      chips.push(
        `<button type="button" class="filter-chip" data-clear-filter="status" aria-label="Remove status filter ${escapeHtml(status)}">Status: ${escapeHtml(status)} <span aria-hidden="true">&times;</span></button>`
      );
    }
    activeFiltersEl.innerHTML = chips.join("");
    activeFiltersEl.hidden = false;
  }

  function renderStatusSummary() {
    if (!statusSummaryEl) return;
    const order = ["Active", "Amalgamated", "Strike Off", "Under Liquidation"];
    const { statuses } = computeFacetCounts(preparedCompanies);
    statusSummaryEl.innerHTML = order
      .map((label) => {
        const count = statuses[label] || 0;
        return `<button type="button" class="status-stat" data-status-pick="${escapeHtml(label)}">
          <div class="status-stat-label">
            <span class="status-dot ${statusSlug(label)}" aria-hidden="true"></span>
            <span>${escapeHtml(label)}</span>
          </div>
          <div class="status-stat-count">${count}</div>
        </button>`;
      })
      .join("");
  }

  function updateClearButton() {
    if (clearBtn) {
      clearBtn.hidden = searchInput.value.length === 0;
    }
  }

  function showMessagePanel(html) {
    if (!messagePanelEl) return;
    messagePanelEl.innerHTML = html;
    messagePanelEl.hidden = false;
  }

  function hideMessagePanel() {
    if (!messagePanelEl) return;
    messagePanelEl.hidden = true;
    messagePanelEl.innerHTML = "";
  }

  function renderResults(rawQuery, urlMode = "none") {
    enforceMaxLength();
    const query = searchInput.value.trim();
    const filters = getCurrentFilters();
    updateClearButton();
    renderActiveFilterChips();

    if (urlMode === "push") writeUrlState(true);
    else if (urlMode === "replace") writeUrlState(false);

    const outcome = searchAndFilter(preparedCompanies, query, filters);

    if (outcome.mode === "empty") {
      showOnly("empty");
      if (capNoteEl) capNoteEl.hidden = true;
      hideMessagePanel();
      resultsEl.innerHTML = "";
      statusEl.textContent = "";
      return;
    }

    showOnly("results");

    if (outcome.queryType === "too_short") {
      if (capNoteEl) capNoteEl.hidden = true;
      resultsEl.innerHTML = "";
      statusEl.textContent = "Type at least 2 characters to search.";
      showMessagePanel(
        `<h2>Keep typing to search</h2>
         <p>Enter at least 2 characters for a company name search, or clear the box to browse by state and status.</p>`
      );
      return;
    }

    if (outcome.totalMatches === 0) {
      if (capNoteEl) capNoteEl.hidden = true;
      resultsEl.innerHTML = "";

      // Case A: search alone has matches, but active filters narrowed it to zero.
      if (outcome.mode === "search" && outcome.baseTotal > 0 && (filters.state || filters.status)) {
        statusEl.textContent = `0 companies match with active filters (${outcome.baseTotal} match without filters)`;
        let detail = "";
        const actions = [];
        if (filters.state && !filters.status) {
          detail = `${outcome.baseTotal} ${outcome.baseTotal === 1 ? "company matches" : "companies match"} your search, none in ${escapeHtml(filters.state)}.`;
          actions.push(`<button type="button" class="btn-primary" data-action="clear-state">Clear state filter</button>`);
        } else if (!filters.state && filters.status) {
          detail = `${outcome.baseTotal} ${outcome.baseTotal === 1 ? "company matches" : "companies match"} your search, none with status ${escapeHtml(filters.status)}.`;
          actions.push(`<button type="button" class="btn-primary" data-action="clear-status">Clear status filter</button>`);
        } else {
          detail = `${outcome.baseTotal} ${outcome.baseTotal === 1 ? "company matches" : "companies match"} your search, none in ${escapeHtml(filters.state)} with status ${escapeHtml(filters.status)}.`;
          if (outcome.withoutStateCount > 0) {
            actions.push(`<button type="button" class="btn-primary" data-action="clear-state">Clear state filter (${outcome.withoutStateCount} match)</button>`);
          }
          if (outcome.withoutStatusCount > 0) {
            actions.push(`<button type="button" class="btn-secondary" data-action="clear-status">Clear status filter (${outcome.withoutStatusCount} match)</button>`);
          }
          actions.push(`<button type="button" class="btn-secondary" data-action="clear-filters">Clear all filters</button>`);
        }
        showMessagePanel(
          `<h2>Hidden by filters</h2>
           <p>${detail}</p>
           <div class="message-actions">${actions.join("")}</div>`
        );
        return;
      }

      // Case B: truly no matches (or browse combination with 0 records)
      const safeQuery = escapeHtml(query.slice(0, SCORING.MAX_QUERY_LENGTH));
      statusEl.textContent =
        outcome.mode === "browse"
          ? "0 companies match these filters"
          : `0 companies match "${query.slice(0, SCORING.MAX_QUERY_LENGTH)}"`;
      const isSymbolsOrScript = outcome.queryType === "symbols";
      const introLine = isSymbolsOrScript
        ? `We couldn&rsquo;t read company name letters or CIN digits in <strong>&ldquo;${safeQuery}&rdquo;</strong>. This sample dataset uses English company names and alphanumeric CINs.`
        : `We couldn&rsquo;t find any match${safeQuery ? ` for <strong>&ldquo;${safeQuery}&rdquo;</strong>` : ""}.`;
      showMessagePanel(
        `<h2>No companies found</h2>
         <p>${introLine}</p>
         <ul class="message-tips">
           <li>Check the spelling or try fewer words.</li>
           <li>Try an old company name (for example, <strong>Everline Foods</strong>).</li>
           <li>Search with a full or partial CIN (for example, <strong>91543WB1991</strong>).</li>
           ${filters.state || filters.status ? `<li>Clear the active state or status filter to widen your search.</li>` : ""}
         </ul>
         <div class="message-actions">
           ${filters.state || filters.status ? `<button type="button" class="btn-secondary" data-action="clear-filters">Clear filters</button>` : ""}
           <button type="button" class="btn-primary" data-action="browse-all">Browse Active companies</button>
         </div>`
      );
      return;
    }

    hideMessagePanel();
    const shown = outcome.results.slice(0, SCORING.MAX_DISPLAY);
    const word = outcome.totalMatches === 1 ? "company matches" : "companies match";
    statusEl.textContent =
      outcome.mode === "browse"
        ? `${outcome.totalMatches} ${word} filters · sorted A–Z`
        : `${outcome.totalMatches} ${word} · best matches first`;

    if (capNoteEl) {
      if (outcome.totalMatches > SCORING.MAX_DISPLAY) {
        capNoteEl.textContent = `Showing top ${SCORING.MAX_DISPLAY} of ${outcome.totalMatches} — add a state/status filter or more of the name to narrow down.`;
        capNoteEl.hidden = false;
      } else {
        capNoteEl.hidden = true;
      }
    }

    resultsEl.innerHTML = shown
      .map((item, idx) => renderCompanyCard(item, idx))
      .join("");
  }

  function renderCompanyCard(item, idx) {
    const c = item.company;
    const statusCls = statusSlug(c.status);
    const badge = getMatchBadge(item);
    const detailId = `detail-${idx}`;
    const nameHtml =
      item.matchedField === "name"
        ? highlightMatches(c.name, item.matchedTokens)
        : escapeHtml(c.name);
    const oldNameHtml = c.old_name
      ? item.matchedField === "old_name"
        ? highlightMatches(c.old_name, item.matchedTokens)
        : escapeHtml(c.old_name)
      : "";
    const cinHtml =
      item.matchedField === "cin"
        ? highlightMatches(c.company_number, item.matchedTokens)
        : escapeHtml(c.company_number);

    return `<li class="company-card">
      <div class="card-top">
        <div class="card-title-wrap">
          <h3 class="card-title">
            <button
              type="button"
              class="card-toggle"
              aria-expanded="false"
              aria-controls="${detailId}"
            >
              <span>${nameHtml}</span>
            </button>
          </h3>
          ${
            c.old_name
              ? `<p class="card-old-name">Formerly: ${oldNameHtml}</p>`
              : ""
          }
        </div>
        <div class="card-badges">
          <span class="status-pill status-${statusCls}">
            <span class="status-dot ${statusCls}" aria-hidden="true"></span>
            <span>${escapeHtml(c.status)}</span>
          </span>
          ${
            badge
              ? `<span class="match-badge ${badge.cls}">${escapeHtml(badge.label)}</span>`
              : ""
          }
        </div>
      </div>

      <div class="card-meta">
        <div class="meta-item">
          <span class="meta-label">State</span>
          <span class="meta-value">${escapeHtml(c.state)}</span>
        </div>
        <div class="meta-item">
          <span class="meta-label">Incorporated</span>
          <span class="meta-value tabular">${escapeHtml(formatDate(c.incorporated))}</span>
        </div>
        <div class="meta-item">
          <span class="meta-label">Paid-up capital</span>
          <span class="meta-value tabular">${escapeHtml(formatIndianCapital(c.paid_up_capital_inr))}</span>
        </div>
      </div>

      <div class="card-bottom">
        <div class="cin-row">
          <span class="meta-label">CIN</span>
          <code class="cin-code">${cinHtml}</code>
          <button
            type="button"
            class="copy-btn"
            data-copy="${escapeHtml(c.company_number)}"
            aria-label="Copy CIN ${escapeHtml(c.company_number)}"
          >
            Copy
          </button>
        </div>
        <button
          type="button"
          class="expand-btn"
          aria-expanded="false"
          aria-controls="${detailId}"
        >
          Details
          <span class="expand-chevron" aria-hidden="true">&#9662;</span>
        </button>
      </div>

      <div id="${detailId}" class="card-details" hidden>
        <dl class="detail-grid">
          <div>
            <dt>Company name</dt>
            <dd>${escapeHtml(c.name)}</dd>
          </div>
          <div>
            <dt>Former name</dt>
            <dd>${c.old_name ? escapeHtml(c.old_name) : "None recorded"}</dd>
          </div>
          <div>
            <dt>CIN (company number)</dt>
            <dd class="mono">${escapeHtml(c.company_number)}</dd>
          </div>
          <div>
            <dt>Status</dt>
            <dd>${escapeHtml(c.status)}</dd>
          </div>
          <div>
            <dt>State</dt>
            <dd>${escapeHtml(c.state)}</dd>
          </div>
          <div>
            <dt>Incorporated</dt>
            <dd class="tabular">${escapeHtml(formatDate(c.incorporated))} (${escapeHtml(c.incorporated)})</dd>
          </div>
          <div>
            <dt>Paid-up capital</dt>
            <dd class="tabular">${escapeHtml(formatIndianCapital(c.paid_up_capital_inr))} (₹${Number(c.paid_up_capital_inr).toLocaleString("en-IN")})</dd>
          </div>
          <div>
            <dt>Why this matched</dt>
            <dd>${escapeHtml(item.reason || "Matched search query")}</dd>
          </div>
        </dl>
      </div>
    </li>`;
  }

  function toggleCardDetails(trigger) {
    const detailId = trigger.getAttribute("aria-controls");
    if (!detailId) return;
    const panel = document.getElementById(detailId);
    const card = trigger.closest(".company-card");
    if (!panel || !card) return;
    const willOpen = panel.hidden;
    panel.hidden = !willOpen;
    card.querySelectorAll(`[aria-controls="${detailId}"]`).forEach((btn) => {
      btn.setAttribute("aria-expanded", String(willOpen));
    });
    card.classList.toggle("is-expanded", willOpen);
  }

  async function copyToClipboard(text, btn) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const temp = document.createElement("textarea");
        temp.value = text;
        temp.style.position = "fixed";
        temp.style.opacity = "0";
        document.body.appendChild(temp);
        temp.select();
        document.execCommand("copy");
        document.body.removeChild(temp);
      }
      const original = btn.dataset.origLabel || btn.textContent.trim();
      btn.dataset.origLabel = original;
      btn.textContent = "Copied";
      btn.classList.add("is-copied");
      clearTimeout(btn._copyTimer);
      btn._copyTimer = setTimeout(() => {
        btn.textContent = original;
        btn.classList.remove("is-copied");
      }, 1600);
    } catch (err) {
      console.error("Copy failed:", err);
      btn.textContent = "Press Ctrl+C";
    }
  }

  async function loadCompanies() {
    showOnly("loading");
    try {
      const response = await fetch(DATA_URL);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      if (!Array.isArray(data)) throw new Error("Expected an array of companies");
      preparedCompanies = prepareCompanies(data);
      if (datasetBadgeEl) {
        datasetBadgeEl.textContent = `Sample dataset · ${preparedCompanies.length} companies`;
      }
      populateFilterOptions();
      applyUrlStateToInputs();
      renderStatusSummary();
      renderResults(searchInput.value, "none");
    } catch (err) {
      console.error("Failed to load companies:", err);
      if (errorMessage) {
        errorMessage.textContent =
          "Couldn't load the company list right now. Check your connection or local server, then try again.";
      }
      showOnly("error");
    }
  }

  searchInput.addEventListener("input", () => {
    enforceMaxLength();
    updateClearButton();
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => renderResults(searchInput.value, "replace"), SCORING.DEBOUNCE_MS);
  });

  if (searchForm) {
    searchForm.addEventListener("submit", (e) => {
      e.preventDefault();
      clearTimeout(debounceTimer);
      renderResults(searchInput.value, "push");
    });
  }

  if (clearBtn) {
    clearBtn.addEventListener("click", () => {
      searchInput.value = "";
      lastWasTruncated = false;
      clearTimeout(debounceTimer);
      renderResults("", "push");
      searchInput.focus();
    });
  }

  if (exampleChipsEl) {
    exampleChipsEl.addEventListener("click", (e) => {
      const chip = e.target.closest("[data-query]");
      if (!chip) return;
      searchInput.value = chip.getAttribute("data-query") || "";
      lastWasTruncated = false;
      clearTimeout(debounceTimer);
      renderResults(searchInput.value, "push");
      searchInput.focus();
    });
  }

  // Global keyboard shortcuts: "/" focuses search, "Esc" clears when focused or non-empty.
  document.addEventListener("keydown", (e) => {
    const tag = document.activeElement?.tagName;
    if (e.key === "/" && tag !== "INPUT" && tag !== "TEXTAREA" && tag !== "SELECT") {
      e.preventDefault();
      searchInput.focus();
      searchInput.select();
    } else if (e.key === "Escape" && (document.activeElement === searchInput || searchInput.value)) {
      if (searchInput.value) {
        searchInput.value = "";
        lastWasTruncated = false;
        clearTimeout(debounceTimer);
        renderResults("", "push");
      }
    }
  });

  resultsEl.addEventListener("click", (e) => {
    const copyBtn = e.target.closest(".copy-btn");
    if (copyBtn) {
      copyToClipboard(copyBtn.getAttribute("data-copy") || "", copyBtn);
      return;
    }
    const toggleBtn = e.target.closest(".card-toggle, .expand-btn");
    if (toggleBtn) {
      toggleCardDetails(toggleBtn);
    }
  });

  if (stateFilterEl) {
    stateFilterEl.addEventListener("change", () => renderResults(searchInput.value, "push"));
  }
  if (statusFilterEl) {
    statusFilterEl.addEventListener("change", () => renderResults(searchInput.value, "push"));
  }
  if (clearFiltersBtn) {
    clearFiltersBtn.addEventListener("click", () => {
      if (stateFilterEl) stateFilterEl.value = "";
      if (statusFilterEl) statusFilterEl.value = "";
      renderResults(searchInput.value, "push");
    });
  }
  if (activeFiltersEl) {
    activeFiltersEl.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-clear-filter]");
      if (!btn) return;
      const which = btn.getAttribute("data-clear-filter");
      if (which === "state" && stateFilterEl) stateFilterEl.value = "";
      if (which === "status" && statusFilterEl) statusFilterEl.value = "";
      renderResults(searchInput.value, "push");
    });
  }
  if (statusSummaryEl) {
    statusSummaryEl.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-status-pick]");
      if (!btn || !statusFilterEl) return;
      statusFilterEl.value = btn.getAttribute("data-status-pick") || "";
      renderResults(searchInput.value, "push");
    });
  }
  if (messagePanelEl) {
    messagePanelEl.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-action]");
      if (!btn) return;
      const action = btn.getAttribute("data-action");
      if (action === "clear-state" && stateFilterEl) stateFilterEl.value = "";
      else if (action === "clear-status" && statusFilterEl) statusFilterEl.value = "";
      else if (action === "clear-filters") {
        if (stateFilterEl) stateFilterEl.value = "";
        if (statusFilterEl) statusFilterEl.value = "";
      } else if (action === "browse-all") {
        searchInput.value = "";
        lastWasTruncated = false;
        if (stateFilterEl) stateFilterEl.value = "";
        if (statusFilterEl) statusFilterEl.value = "Active";
        searchInput.focus();
      }
      renderResults(searchInput.value, "push");
    });
  }

  window.addEventListener("popstate", () => {
    if (!preparedCompanies.length) return;
    applyUrlStateToInputs();
    renderResults(searchInput.value, "none");
  });

  retryBtn.addEventListener("click", loadCompanies);
  loadCompanies();
}

if (typeof document !== "undefined") {
  initApp();
}
