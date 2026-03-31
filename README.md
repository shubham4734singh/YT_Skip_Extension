# Ghost-Player

Ghost-Player is a Chrome Manifest V3 extension for YouTube with a minimal popup UI, an on/off toggle, and a local blocked-ad counter.

## Features

- Runs on YouTube at `document_start`
- Popup toggle to enable or pause the engine
- Local `Ads Blocked` counter
- Minimal black-and-white popup design
- Custom extension icon

## Files

- `manifest.json` - Chrome extension manifest
- `content.js` - page logic for YouTube
- `background.js` - tab and storage event handling
- `popup.html` - popup UI
- `popup.js` - popup behavior
- `icon-16.png`, `icon-32.png`, `icon-48.png`, `icon-128.png` - extension icons

## Install Locally In Chrome

1. Open `chrome://extensions`
2. Turn on `Developer mode`
3. Click `Load unpacked`
4. Select this folder:

```text
C:\Users\XXXXXXXXX\OneDrive\Desktop\YT_Skip_Extension
```

5. Pin the extension if you want quick access to the popup

## How To Use

1. Open YouTube
2. Click the extension icon
3. Use the toggle to switch the engine on or off
4. Check the popup to see the current state and blocked count

## How To Test Without Waiting For A Real Ad

Open any YouTube video, then open DevTools and run this in the page console:

```js
document.querySelector("#movie_player")?.classList.add("ad-showing");

const btn = document.createElement("button");
btn.className = "ytp-ad-skip-button";
btn.textContent = "Skip Ad";
btn.style.position = "fixed";
btn.style.top = "20px";
btn.style.left = "20px";
btn.style.zIndex = "999999";
document.body.appendChild(btn);
```

This lets you check:

- the content script is active
- the fake skip button is detected
- the blocked count increases

## Reload After Changes

If you change any extension file:

1. Go to `chrome://extensions`
2. Find `YT_Skip_Extension`
3. Click `Reload`

## Packaging

To share it manually:

1. Select the files in this folder
2. Right-click
3. Choose `Send to > Compressed (zipped) folder`

## Notes

- The blocked count is stored locally with `chrome.storage.local`
- The popup does not need internet access
- Behavior on YouTube can change if YouTube changes its page structure
