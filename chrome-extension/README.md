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

Keep your Clarifi workspace open in a tab (signed in) for the whole call. Put it on a second screen or beside the Meet window to watch the boards fill in.

Start a call from either side:

- **From Clarifi:** click **Connect Meet** (bottom right of a brief), optionally paste the Meet link, and click **Connect Meet**. Meet opens in a new tab. Clarifi also offers this by itself once a brief has used both written follow-up rounds.
- **From Meet:** join a meeting. A Clarifi card asks **Transcribe this Meet with Clarifi?** Choose **Yes, transcribe**, pick the brief to save the call to (or **A new brief**) and **Start transcribing**.

During the call, Clarifi turns on Meet's captions and shows a small panel in the Meet tab with the latest transcript and the three boards. The workspace shows the same as a live panel beside the brief.

Click **End call & summarize** in Clarifi, or just leave the meeting. Then:

- On an analysed brief, review cards the call answered move to Confirmed (their questions and to-dos follow), each topic told gets a Confirmed card and a fact in the trackers, vague wording becomes Unclear cards and topics that never came up become Missing cards.
- On a new or draft brief, the transcript becomes the client's message and gets the full AI review.
- The **Summarized Meet** window opens: overview, told, decisions, action items, still unclear, still missing and the full transcript, with **Copy summary**. **Call summary** (bottom right) reopens it later. Call summaries are kept in this browser.

No extension, or no client to call? **Connect Meet → Demo meeting** plays a scripted call through the same flow.

Captions must be in a language Meet supports. Meet's markup changes now and then; everything that depends on it is in the `SELECTORS` block at the top of `meet.js`.

## How it works

### Send to Clarifi

- `background.js` adds the **Send to Clarifi** right-click item for selected text, opens the side panel and queues the selection in `chrome.storage.session`.
- `sidepanel.html` embeds the Clarifi web app's `/extension` page in an iframe and passes it the selection with `postMessage`.
- `/extension` (`src/app/extension`, `src/components/ExtensionPanel.tsx`) checks your Clarifi session. If you're signed in, it creates a brief (`POST /api/briefs`) and analyses it (`POST /api/briefs/:id/analyze`). That's the same pipeline, profile and tone as the workspace. It renders the result with the workspace components, and saves card moves, draft edits and ticked to-dos back to the brief. It only accepts messages from a `chrome-extension://` parent.
- An open workspace tab picks up briefs created or changed from the panel. It checks when you switch back to the tab and every 20 seconds while the tab is visible (`GET /api/briefs?summary=1`).

### Meet

- `meet.js` runs on `meet.google.com`. In a meeting room it offers to transcribe, turns on captions, reads them and sends each line to `background.js`. Its panel shows what the workspace sends back.
- `site.js` runs on the Clarifi site (top frame only). It relays `window.postMessage` between the workspace page and `background.js`. The protocol is in `src/lib/meetBridge.ts`.
- `background.js` pairs one workspace tab with one Meet tab and keeps the transcript in `chrome.storage.session` until the call ends, so nothing is lost while the workspace tab is in the background. The call ends when you end it in Clarifi, leave the meeting, or close either tab.
- The workspace (`src/components/MeetMode.tsx`, `src/lib/meetEngine.ts`) works out the boards, the summary and the brief update. Nothing about the call is sent anywhere until it ends, and then only the brief update (and, for a draft brief, the transcript for its AI review).

### Permissions

| Permission | Why |
| --- | --- |
| `contextMenus` | The **Send to Clarifi** right-click item |
| `sidePanel` | The Clarifi side panel |
| `storage` | Hands the selection to the panel (session storage only, cleared when Chrome closes) |
| `activeTab`, `scripting` | Reads the selected text from the page you right-clicked, keeping its line breaks |
| `https://clarifi-briefready.vercel.app/*` | Chrome only sends your Clarifi login cookie to the embedded page when the extension has access to the site. Meet mode also uses it to talk to your open workspace tab |
| `https://meet.google.com/*` | Meet mode: turns on captions and reads them, only after you choose to transcribe a call |

The extension reads a page only when you choose **Send to Clarifi** on it, and only the text you selected. In Meet it reads captions only during a call you chose to transcribe.

## Developing against a local server

The extension always talks to `https://clarifi-briefready.vercel.app`. To point it at `npm run dev`, use `http://localhost:3000` instead in `APP_URL` (`sidepanel.js`), `APP_ORIGIN` (`background.js`), and in `manifest.json` both `host_permissions` and the `site.js` content script's `matches`. Then reload the extension. Don't commit that change.

## Limits

- Up to 20,000 characters per review, the same as the workspace. Longer selections are trimmed, with a notice.
- Chrome 116 or newer (side panel API).
