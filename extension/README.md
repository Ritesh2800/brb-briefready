# Clarifi for Google Meet (extension)

Runs beside a Google Meet call, reads the live captions, and streams them into BriefReady.

## Install (2 minutes)
1. Open `chrome://extensions`, switch on **Developer mode**.
2. **Load unpacked** and pick this `extension/` folder.
3. Open BriefReady (`npm run dev`, usually http://localhost:5173) and reload it once.

## Use
1. Finish both follow-up rounds on a brief. A popup offers **Connect Meet**.
2. Click **Connect Meet**. A Meet tab opens, captions switch on, and a Clarifi panel appears in the call.
3. Keep the BriefReady tab open (put it on a second screen or snap it beside Meet). Transcript, What's told, Unclear and What's missing update live, and the Confirmed / Unclear / Missing columns on the brief fill in as people speak.
4. Click **End call & summarize** (or leave the meeting) to open the **Summarized Meet** window.

No extension? Choose **Demo meeting** in the popup to see the whole flow with a scripted call.

## Deploying the site
`manifest.json` only injects `site.js` on localhost. For a hosted URL, add it to both
`host_permissions` and the `site.js` `matches` list, and to `SITE_PATTERNS` in `background.js`.

## If captions stop flowing
Google changes Meet's markup now and then. Everything markup-dependent is in the `SELECTORS` block at the top of `meet.js`.
Captions must be in English or another language Meet supports.
