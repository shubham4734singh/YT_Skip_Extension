(() => {
  if (window.__ghostPlayerInjected) {
    return;
  }

  window.__ghostPlayerInjected = true;

  const AD_HIDE_STYLE_ID = "ghost-player-ad-style";
  const RECHECK_INTERVAL_MS = 250;
  const FAILSAFE_DELAY_MS = 500;
  const STORAGE_KEY = "ghostPlayerEnabled";
  const COUNTER_KEY = "ghostPlayerBlockedAds";
  let adFailSafeTimer = null;
  let skipObserver = null;
  let videoObserver = null;
  let pollTimer = null;
  let extensionEnabled = true;
  let adSessionTracked = false;

  // Inject CSS at document_start so the ad container and overlays are hidden
  // before they can visibly paint for the user.
  function injectAdBlockStyle() {
    if (document.getElementById(AD_HIDE_STYLE_ID)) {
      return;
    }

    const style = document.createElement("style");
    style.id = AD_HIDE_STYLE_ID;
    style.textContent = `
      .ad-showing,
      .ad-interrupting,
      .ytp-ad-overlay-container,
      .ytp-ad-player-overlay {
        display: none !important;
        visibility: hidden !important;
      }
    `;

    const attachStyle = () => {
      const parent = document.head || document.documentElement;
      if (!parent) {
        return false;
      }

      parent.appendChild(style);
      return true;
    };

    if (!attachStyle()) {
      const headWatcher = new MutationObserver(() => {
        if (attachStyle()) {
          headWatcher.disconnect();
        }
      });

      headWatcher.observe(document.documentElement || document, {
        childList: true,
        subtree: true
      });
    }
  }

  function removeAdBlockStyle() {
    document.getElementById(AD_HIDE_STYLE_ID)?.remove();
  }

  function getPlayerContainer() {
    return (
      document.querySelector(".html5-video-player") ||
      document.querySelector("#movie_player")
    );
  }

  function getVideoElement() {
    return document.querySelector("video");
  }

  function isAdShowing() {
    const player = getPlayerContainer();
    return !!player && player.classList.contains("ad-showing");
  }

  function clearAdFailSafe() {
    if (adFailSafeTimer !== null) {
      clearTimeout(adFailSafeTimer);
      adFailSafeTimer = null;
    }
  }

  function incrementBlockedAds() {
    chrome.storage.local.get(COUNTER_KEY, (result) => {
      if (chrome.runtime.lastError) {
        return;
      }

      const currentCount = Number(result[COUNTER_KEY]) || 0;
      chrome.storage.local.set({ [COUNTER_KEY]: currentCount + 1 });
    });
  }

  function stopObservers() {
    if (skipObserver) {
      skipObserver.disconnect();
      skipObserver = null;
    }

    if (videoObserver) {
      videoObserver.disconnect();
      videoObserver = null;
    }

    if (pollTimer !== null) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
  }

  function scheduleAdFailSafe(video) {
    clearAdFailSafe();

    adFailSafeTimer = window.setTimeout(() => {
      if (!isAdShowing()) {
        return;
      }

      const activeVideo = video || getVideoElement();
      if (!activeVideo) {
        return;
      }

      const duration = Number(activeVideo.duration);
      if (Number.isFinite(duration) && duration > 0) {
        try {
          activeVideo.currentTime = duration;
        } catch (error) {
          console.debug("Ghost-Player: unable to jump ad to end", error);
        }
      }
    }, FAILSAFE_DELAY_MS);
  }

  function clickSkipButton() {
    if (!extensionEnabled) {
      return false;
    }

    const skipButton = document.querySelector(
      ".ytp-ad-skip-button, .ytp-ad-skip-button-modern"
    );
    if (!skipButton) {
      return false;
    }

    skipButton.click();
    clearAdFailSafe();
    return true;
  }

  // When YouTube marks the player as ad-showing, mute it and push playback
  // to 16x so the ad finishes as fast as possible without a network block.
  function applyAdPlaybackState() {
    if (!extensionEnabled) {
      clearAdFailSafe();
      return;
    }

    const video = getVideoElement();
    if (!video) {
      return;
    }

    if (isAdShowing()) {
      if (!adSessionTracked) {
        adSessionTracked = true;
        incrementBlockedAds();
      }

      video.playbackRate = 16.0;
      video.muted = true;

      if (!clickSkipButton()) {
        scheduleAdFailSafe(video);
      }
      return;
    }

    adSessionTracked = false;
    clearAdFailSafe();
  }

  // Watch the DOM for a skip button and click it the moment YouTube injects it.
  function startSkipObserver() {
    if (!extensionEnabled) {
      return;
    }

    if (skipObserver) {
      skipObserver.disconnect();
    }

    skipObserver = new MutationObserver(() => {
      if (isAdShowing()) {
        clickSkipButton();
      }
    });

    skipObserver.observe(document.documentElement, {
      childList: true,
      subtree: true
    });
  }

  // Watch YouTube's SPA player DOM so class changes like `ad-showing`
  // immediately trigger the fast-forward or fail-safe logic.
  function startVideoObserver() {
    if (!extensionEnabled) {
      return;
    }

    if (videoObserver) {
      videoObserver.disconnect();
    }

    videoObserver = new MutationObserver(() => {
      applyAdPlaybackState();
    });

    videoObserver.observe(document.documentElement, {
      attributes: true,
      childList: true,
      subtree: true,
      attributeFilter: ["class"]
    });
  }

  // Polling gives us a backup path in case YouTube updates the player without
  // emitting a mutation we can reliably catch.
  function startPollingLoop() {
    if (!extensionEnabled) {
      return;
    }

    if (pollTimer !== null) {
      clearInterval(pollTimer);
    }

    pollTimer = window.setInterval(() => {
      applyAdPlaybackState();
    }, RECHECK_INTERVAL_MS);
  }

  // Reinitialize on SPA navigation so clicking into a new video keeps the same
  // behavior without requiring a full page refresh.
  function bootstrapGhostPlayer() {
    if (!extensionEnabled) {
      stopObservers();
      removeAdBlockStyle();
      clearAdFailSafe();
      return;
    }

    injectAdBlockStyle();
    startSkipObserver();
    startVideoObserver();
    startPollingLoop();
    applyAdPlaybackState();
  }

  function setExtensionEnabled(nextState) {
    extensionEnabled = nextState;
    if (!nextState) {
      adSessionTracked = false;
    }
    bootstrapGhostPlayer();
  }

  chrome.runtime.onMessage.addListener((message) => {
    if (message?.type === "ghost-player-ping") {
      bootstrapGhostPlayer();
    }

    if (message?.type === "ghost-player-toggle") {
      setExtensionEnabled(Boolean(message.enabled));
    }
  });

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "local" || !changes[STORAGE_KEY]) {
      return;
    }

    setExtensionEnabled(changes[STORAGE_KEY].newValue !== false);
  });

  document.addEventListener("yt-navigate-finish", () => {
    adSessionTracked = false;
    clearAdFailSafe();
    bootstrapGhostPlayer();
  });

  chrome.storage.local.get(STORAGE_KEY, (result) => {
    if (chrome.runtime.lastError) {
      bootstrapGhostPlayer();
      return;
    }

    setExtensionEnabled(result[STORAGE_KEY] !== false);
  });
})();
