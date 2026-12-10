# Clarifi Chrome extension

Select a client's message on any web page, right-click it and choose **Send to Clarifi**. A side panel opens with the same review the Clarifi workspace gives: the highlighted message, the Confirmed / Unclear / Missing board, the drafted client message and questions, and the trackers.

You need to be logged in to Clarifi. Every review is saved as a brief in your workspace.

## How it works

- `background.js` adds the **Send to Clarifi** right-click item for selected text, opens the side panel and queues the selection in `chrome.storage.session`.
- `sidepanel.html` embeds the Clarifi web app's `/extension` page in an iframe and passes it the selection with `postMessage`.
- `/extension` (`src/app/extension`, `src/components/ExtensionPanel.tsx`) checks your Clarifi session. If you're signed in, it creates a brief (`POST /api/briefs`) and analyses it (`POST /api/briefs/:id/analyze`). That's the same Nemotron pipeline, profile and tone as the workspace. It renders the result with the workspace components, and saves card moves, draft edits and ticked to-dos back to the brief. It only accepts messages from a `chrome-extension://` parent.
- An open workspace tab picks up briefs created or changed from the panel. It checks when you switch back to the tab and every 20 seconds while the tab is visible (`GET /api/briefs?summary=1`). **Open in workspace** in the panel opens `/?brief=<id>`.

### Login

The panel uses your normal Clarifi login cookie. Chrome only sends that cookie to a page embedded in an extension when the extension has host permission for the site. So the manifest grants `https://clarifi-briefready.vercel.app/*` and `http://localhost:3000/*`. Any other URL set on the Options page asks for permission once.

If you're logged out, the panel shows **Log in to Clarifi**, which opens Clarifi in a tab. Your selection waits and is reviewed as soon as you're signed in. New accounts must finish onboarding first.

## Install (unpacked)

1. Open `chrome://extensions` in Chrome.
2. Turn on **Developer mode** (top right).
3. Click **Load unpacked** and pick this `chrome-extension` folder.
4. Pin Clarifi from the puzzle-piece menu if you want the toolbar button.

After pulling changes to this folder, press the reload icon on the Clarifi card in `chrome://extensions`.

## Which server it uses

By default the panel loads `https://clarifi-briefready.vercel.app/extension`. The live site needs a deploy that includes the `/extension` page.

To use your local dev server instead, run `npm run dev` in the repo. Then open the extension's **Options** (right-click the toolbar icon → Options), pick **Local dev (localhost:3000)** and save. Log in at `http://localhost:3000` in a normal tab.

## Limits

- Up to 20,000 characters per review, the same as the workspace. Longer selections are trimmed, with a notice.
- Chrome 116 or newer (side panel API).
