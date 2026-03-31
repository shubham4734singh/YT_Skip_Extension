const STORAGE_KEY = "ghostPlayerEnabled";
const COUNTER_KEY = "ghostPlayerBlockedAds";

function pingTab(tabId) {
  chrome.tabs.sendMessage(tabId, { type: "ghost-player-ping" }, () => {
    void chrome.runtime.lastError;
  });
}

function broadcastToggle(enabled) {
  chrome.tabs.query({ url: "*://*.youtube.com/*" }, (tabs) => {
    if (chrome.runtime.lastError || !tabs.length) {
      return;
    }

    for (const tab of tabs) {
      if (typeof tab.id === "number") {
        chrome.tabs.sendMessage(
          tab.id,
          { type: "ghost-player-toggle", enabled },
          () => {
            void chrome.runtime.lastError;
          }
        );
      }
    }
  });
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.get([STORAGE_KEY, COUNTER_KEY], (result) => {
    if (chrome.runtime.lastError) {
      return;
    }

    if (typeof result[STORAGE_KEY] === "undefined") {
      chrome.storage.local.set({ [STORAGE_KEY]: true });
    }

    if (typeof result[COUNTER_KEY] === "undefined") {
      chrome.storage.local.set({ [COUNTER_KEY]: 0 });
    }
  });
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== "local" || !changes[STORAGE_KEY]) {
    return;
  }

  broadcastToggle(changes[STORAGE_KEY].newValue !== false);
});

// Ping YouTube tabs after navigation completes so the content script can
// re-check its observers and style injection on history navigation events.
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (!tab.url || !tab.url.includes("youtube.com")) {
    return;
  }

  if (changeInfo.status === "complete") {
    pingTab(tabId);
  }
});

// Ping the active YouTube tab whenever the user switches back to it so the
// content logic can re-arm itself after tab changes or suspended activity.
chrome.tabs.onActivated.addListener(({ tabId }) => {
  chrome.tabs.get(tabId, (tab) => {
    if (chrome.runtime.lastError || !tab?.url || !tab.url.includes("youtube.com")) {
      return;
    }

    pingTab(tabId);
  });
});
