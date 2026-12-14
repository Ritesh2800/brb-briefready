# Clarifi Chrome extension

The extension has two modes:

- **Send to Clarifi:** select a client's message on any web page, right-click it and choose **Send to Clarifi**. A side panel opens with the same review the Clarifi workspace gives: the highlighted message, the Confirmed / Unclear / Missing board, the drafted client message and questions, and the trackers.
- **Meet:** Clarifi listens to a Google Meet call with your client. It reads Meet's live captions, sorts what's said into What's told / Unclear / What's missing as you talk, and when the call ends puts it into the brief and writes a call summary.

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

## Send to Clarifi

1. Log in to Clarifi in a normal tab (first time only). The panel uses that login.
2. On any page (an email, a Fiverr or Upwork message, a chat), select the client's message.
3. Right-click the selection and choose **Send to Clarifi**.
4. The side panel opens and reviews the message, which takes up to a minute. You can also click the toolbar icon to open the panel and paste a message into the box at the bottom.
5. Move cards between Confirmed, Unclear and Missing, edit the drafted message and tick off to-dos. Changes are saved to the brief. **Open in workspace** opens the full brief in Clarifi.

If you're logged out, the panel shows **Log in to Clarifi**, which opens Clarifi in a tab. Your selection waits and is reviewed as soon as you're signed in. New accounts must finish onboarding first.

## Meet

1. Join a Google Meet call.
2. Click the Clarifi toolbar icon. In a Meet call the side panel opens as **Live call** and starts listening: Clarifi turns on Meet's captions and the toolbar icon shows a red **LIVE** badge.
3. As people talk, the panel fills in three columns: **Confirmed** (said on the call, with the quote and who said it), **Unclear** (mentioned, but vague) and **Missing** (not mentioned yet, with the question to ask). A coverage bar, decisions, action items and the transcript sit around them.
4. Click **End call** in the panel, or just leave the meeting. The panel shows a short summary and saves the call:
   - **Review as a new brief**: the transcript becomes a brief's client message and gets the full AI review, shown in the panel like a Send to Clarifi review.
   - **Or add it to a brief**: the call goes into an analysed brief. Review cards it answered move to Confirmed (their questions and to-dos follow), what was told, stayed vague or never came up is added, and answered to-dos are ticked off.

You can close the panel during the call: Clarifi keeps listening (the **LIVE** badge stays) and the panel picks up where it was when you open it again. On other tabs the panel is the normal Send to Clarifi panel. The live board works signed out; saving the call needs your Clarifi account.

Captions must be in a language Meet supports. Meet's markup changes now and then; everything that depends on it is in the `SELECTORS` block at the top of `meet.js`.

## How it works

### Send to Clarifi

- `background.js` adds the **Send to Clarifi** right-click item for selected text, opens the side panel and queues the selection in `chrome.storage.session`.
- `sidepanel.html` embeds the Clarifi web app's `/extension` page in an iframe and passes it the selection with `postMessage`.
- `/extension` (`src/app/extension`, `src/components/ExtensionPanel.tsx`) checks your Clarifi session. If you're signed in, it creates a brief (`POST /api/briefs`) and analyses it (`POST /api/briefs/:id/analyze`). That's the same pipeline, profile and tone as the workspace. It renders the result with the workspace components, and saves card moves, draft edits and ticked to-dos back to the brief. It only accepts messages from a `chrome-extension://` parent.
- An open workspace tab picks up briefs created or changed from the panel. It checks when you switch back to the tab and every 20 seconds while the tab is visible (`GET /api/briefs?summary=1`).

### Meet

- In a Meet call (`meet.google.com/abc-defg-hij`), `background.js` gives that tab its own side panel, `meetpanel.html`. It runs the same `sidepanel.js`, which loads `/extension?mode=meet`.
- Opening it starts the capture: `background.js` tells `meet.js` (on `meet.google.com`) to turn on captions. `meet.js` reads each caption line and sends it to `background.js`, which keeps the call and its lines in `chrome.storage.session` per tab.
- `sidepanel.js` forwards the call to the page whenever it changes. The page (`src/components/MeetCallPanel.tsx`, `src/lib/meetEngine.ts`) works out the board as you talk. Nothing about the call leaves your browser until you save it.
- The call ends when you click **End call**, leave the meeting or close the tab. A finished call stays in that tab's panel until you save it, start a new call or join another meeting.

### Permissions

| Permission | Why |
| --- | --- |
| `contextMenus` | The **Send to Clarifi** right-click item |
| `sidePanel` | The Clarifi side panel |
| `storage` | Hands the selection to the panel (session storage only, cleared when Chrome closes) |
| `activeTab`, `scripting` | Reads the selected text from the page you right-clicked, keeping its line breaks |
| `https://clarifi-briefready.vercel.app/*` | Chrome only sends your Clarifi login cookie to the embedded page when the extension has access to the site |
| `https://meet.google.com/*` | Meet mode: gives a call its side panel, then turns on captions and reads them while that panel is listening |

The extension reads a page only when you choose **Send to Clarifi** on it, and only the text you selected. In Meet it reads captions only after you open Clarifi's panel in that call, until the call ends.

## Developing against a local server

The extension always talks to `https://clarifi-briefready.vercel.app`. To point it at `npm run dev`, use `http://localhost:3000` instead in `APP_URL` (`sidepanel.js`) and in `host_permissions` (`manifest.json`). Then reload the extension. Don't commit that change.

## Limits

- Up to 20,000 characters per review, the same as the workspace. Longer selections are trimmed, with a notice.
- Chrome 116 or newer (side panel API).
