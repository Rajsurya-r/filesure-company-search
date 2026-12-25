// FileSure Company Search — Prompt 1: load data/companies.json with loading/error states.

const DATA_URL = "data/companies.json";
const statusEl = document.getElementById("status");
const retryBtn = document.getElementById("retry-btn");

let companies = [];

async function loadCompanies() {
  statusEl.textContent = "Loading company data…";
  retryBtn.hidden = true;

  try {
    const response = await fetch(DATA_URL);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const data = await response.json();
    if (!Array.isArray(data)) {
      throw new Error("Expected an array of companies");
    }
    companies = data;
    statusEl.textContent = `${companies.length} companies loaded`;
  } catch (err) {
    console.error("Failed to load companies:", err);
    statusEl.textContent =
      "Couldn't load company list. Please refresh or click Retry. (Note: open via START.bat or a local HTTP server, not file://)";
    retryBtn.hidden = false;
  }
}

retryBtn.addEventListener("click", loadCompanies);
loadCompanies();
