# Clarifi Chrome extension

Select a client's message on any web page, right-click it and choose **Send to Clarifi**. A side panel opens and shows the same review the Clarifi workspace gives: the highlighted message, the Confirmed / Unclear / Missing board, the drafted client message and questions, and the trackers.

## How it works

- `background.js` adds the **Send to Clarifi** right-click item for selected text, opens the side panel and queues the selection in `chrome.storage.session`.
- `sidepanel.html` embeds the Clarifi web app's `/extension` page in an iframe and passes it the selection with `postMessage`.
- `/extension` (`src/app/extension`, `src/components/ExtensionPanel.tsx`) runs the text through the same OpenRouter (Nemotron) pipeline as the workspace via `/api/demo/analyze`, and renders it with the workspace components. It only accepts messages from a `chrome-extension://` parent.

Nothing is saved to your Clarifi account. The last 8 results stay in the panel until you click **Clear**.

## Install (unpacked)

1. Open `chrome://extensions` in Chrome.
2. Turn on **Developer mode** (top right).
3. Click **Load unpacked** and pick this `chrome-extension` folder.
4. Pin Clarifi from the puzzle-piece menu if you want the toolbar button.

After pulling changes to this folder, press the reload icon on the Clarifi card in `chrome://extensions`.

## Which server it uses

By default the panel loads `https://clarifi-briefready.vercel.app/extension`. The live site needs a deploy that includes the `/extension` page.

To use your local dev server instead, run `npm run dev` in the repo, then open the extension's **Options** (right-click the toolbar icon → Options) and pick **Local dev (localhost:3000)**.

## Limits

- Uses the public demo endpoint: up to 4,000 characters per review (longer selections are trimmed, with a notice), and about 8 reviews per 10 minutes per IP.
- Reviews use the generic freelancer profile, not your signed-in profile.
- Chrome 116 or newer (side panel API).
