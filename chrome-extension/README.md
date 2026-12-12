# Clarifi Chrome extension

Select a client's message on any web page, right-click it and choose **Send to Clarifi**. A side panel opens with the same review the Clarifi workspace gives: the highlighted message, the Confirmed / Unclear / Missing board, the drafted client message and questions, and the trackers.

You need a Clarifi account ([clarifi-briefready.vercel.app](https://clarifi-briefready.vercel.app/)). Every review is saved as a brief in your workspace.

## Install

### From a GitHub release (recommended)

1. Download `clarifi-extension.zip` from the repository's [latest release](../../../releases/latest).
2. Unzip it. You get a `clarifi-extension` folder containing `manifest.json`.
3. Open `chrome://extensions` in Chrome.
4. Turn on **Developer mode** (top right).
5. Click **Load unpacked** and pick the unzipped folder.
6. Pin Clarifi from the puzzle-piece menu if you want the toolbar button.

Keep the folder where it is: Chrome loads the extension from it every time it starts. To update, download the new release, replace the folder and press the reload icon on the Clarifi card in `chrome://extensions`.

### From this repository

Follow steps 3 to 6 and pick this `chrome-extension` folder.

## Use it

1. Log in to Clarifi in a normal tab (first time only). The panel uses that login.
2. On any page (an email, a Fiverr or Upwork message, a chat), select the client's message.
3. Right-click the selection and choose **Send to Clarifi**.
4. The side panel opens and reviews the message, which takes up to a minute. You can also click the toolbar icon to open the panel and paste a message into the box at the bottom.
5. Move cards between Confirmed, Unclear and Missing, edit the drafted message and tick off to-dos. Changes are saved to the brief. **Open in workspace** opens the full brief in Clarifi.

If you're logged out, the panel shows **Log in to Clarifi**, which opens Clarifi in a tab. Your selection waits and is reviewed as soon as you're signed in. New accounts must finish onboarding first.

## How it works

- `background.js` adds the **Send to Clarifi** right-click item for selected text, opens the side panel and queues the selection in `chrome.storage.session`.
- `sidepanel.html` embeds the Clarifi web app's `/extension` page in an iframe and passes it the selection with `postMessage`.
- `/extension` (`src/app/extension`, `src/components/ExtensionPanel.tsx`) checks your Clarifi session. If you're signed in, it creates a brief (`POST /api/briefs`) and analyses it (`POST /api/briefs/:id/analyze`). That's the same pipeline, profile and tone as the workspace. It renders the result with the workspace components, and saves card moves, draft edits and ticked to-dos back to the brief. It only accepts messages from a `chrome-extension://` parent.
- An open workspace tab picks up briefs created or changed from the panel. It checks when you switch back to the tab and every 20 seconds while the tab is visible (`GET /api/briefs?summary=1`).

### Permissions

| Permission | Why |
| --- | --- |
| `contextMenus` | The **Send to Clarifi** right-click item |
| `sidePanel` | The Clarifi side panel |
| `storage` | Hands the selection to the panel (session storage only, cleared when Chrome closes) |
| `activeTab`, `scripting` | Reads the selected text from the page you right-clicked, keeping its line breaks |
| `https://clarifi-briefready.vercel.app/*` | Chrome only sends your Clarifi login cookie to the embedded page when the extension has access to the site |

The extension reads a page only when you choose **Send to Clarifi** on it, and only the text you selected.

## Developing against a local server

The panel always loads `https://clarifi-briefready.vercel.app`. To point it at `npm run dev`, change `APP_URL` in `sidepanel.js` to `http://localhost:3000`, add `"http://localhost:3000/*"` to `host_permissions` in `manifest.json`, then reload the extension. Don't commit that change.

## Limits

- Up to 20,000 characters per review, the same as the workspace. Longer selections are trimmed, with a notice.
- Chrome 116 or newer (side panel API).
