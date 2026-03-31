const STORAGE_KEY = "ghostPlayerEnabled";
const COUNTER_KEY = "ghostPlayerBlockedAds";
const toggleButton = document.getElementById("toggle");
const statusBadge = document.getElementById("status");
const adCount = document.getElementById("adCount");
const engineState = document.getElementById("engineState");

function render(enabled) {
  toggleButton.classList.toggle("enabled", enabled);
  toggleButton.setAttribute("aria-pressed", String(enabled));
  statusBadge.textContent = enabled ? "Active" : "Paused";
  statusBadge.classList.toggle("off", !enabled);
  statusBadge.classList.toggle("active", enabled);
  engineState.textContent = enabled ? "On" : "Off";
}

function updateEnabledState(enabled) {
  chrome.storage.local.set({ [STORAGE_KEY]: enabled }, () => {
    render(enabled);
  });
}

function renderCount(count) {
  adCount.textContent = String(count);
}

chrome.storage.local.get([STORAGE_KEY, COUNTER_KEY], (result) => {
  const enabled = result[STORAGE_KEY] !== false;
  const count = Number(result[COUNTER_KEY]) || 0;
  render(enabled);
  renderCount(count);
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== "local") {
    return;
  }

  if (changes[STORAGE_KEY]) {
    render(changes[STORAGE_KEY].newValue !== false);
  }

  if (changes[COUNTER_KEY]) {
    renderCount(Number(changes[COUNTER_KEY].newValue) || 0);
  }
});

toggleButton.addEventListener("click", () => {
  const nextEnabled = !toggleButton.classList.contains("enabled");
  updateEnabledState(nextEnabled);
});
