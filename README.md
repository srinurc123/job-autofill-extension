# Job Autofill (Chrome Extension — Manifest V3)

**Job Autofill** is a 100% local, privacy-first Chrome extension that helps you fill job application forms faster without ever auto-submitting.

Open any job application page, click **Start on this page**, and the extension scans visible form fields, fills everything it can from your saved profile, highlights what was filled and what needs your attention, and pauses for your review. On multi-step (stepper) forms, it automatically fills subsequent steps as you advance—and **never** clicks a Submit button.

---

## Privacy & Security Guarantees

- **Zero network requests:** The extension makes no `fetch`, `XMLHttpRequest`, or WebSocket calls, uses no external CDNs, and includes no analytics or telemetry. You can verify this in Chrome DevTools → **Network** tab (filtering by extension or inspecting the service worker/options/popup).
- **100% local storage:** Your profile, saved answers, and settings are stored in `chrome.storage.local`. Your resume file is stored locally in IndexedDB (`idb-keyval`). Multi-step tab state is kept in `chrome.storage.session` and cleared when you click **Stop** or close the tab.
- **Dormant by default:** Although the content script declares `matches: ["<all_urls>"]` (with `allFrames: true`) so it can resume across full-page reloads in multi-step applications, it remains **completely dormant**—reading, scanning, or modifying nothing—until you explicitly click **Start on this page** (or a tab already has an active multi-step session).
- **Never fills passwords or sensitive IDs:** `input[type="password"]`, hidden/honeypot fields, OTPs, CAPTCHAs, SSNs, Aadhaar, PAN, and bank/card fields are skipped.
- **Never auto-submits:** A dedicated `isSubmitLike()` guard blocks clicking any Submit-like or ambiguous button. You always click the final Submit button yourself.

---

## Setup & Commands

From the `job-autofill/` directory:

```bash
npm install
```

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start WXT development mode with hot reload |
| `npm run build` | Build production MV3 bundle to `.output/chrome-mv3` |
| `npm run typecheck` | Run TypeScript strict type checking (`tsc --noEmit`) |
| `npm test` | Run Vitest unit tests |
| `npm run test:pages` | Serve local HTML test pages at `http://localhost:4000` |

---

## Loading Unpacked in Chrome

1. Run `npm run build`.
2. Open Chrome and navigate to `chrome://extensions`.
3. Enable **Developer mode** (top-right toggle).
4. Click **Load unpacked** and select the `job-autofill/.output/chrome-mv3` folder.
5. After making code changes and re-running `npm run build`, click the **Reload** icon on the Job Autofill card in `chrome://extensions` (and refresh any open job tab).

### Testing on `file://` URLs vs Local Server

By default, Chrome blocks content scripts on `file://` URLs unless you enable **Allow access to file URLs** on the extension's Details page in `chrome://extensions`.  
The easiest way to test locally without changing that setting is to run the included static server:

```bash
npm run test:pages
```

Then open:
- `http://localhost:4000/single-step.html` — all field types, honeypots, and password skip check
- `http://localhost:4000/stepper-spa.html` — 4-step JS-swapped SPA form
- `http://localhost:4000/stepper-reload.html` — 3-step full-page-reload form
- `http://localhost:4000/react-style-controlled.html` — React-style controlled inputs + conditional field

---

## Step-by-Step Usage

1. **Set up your profile:** Click the Job Autofill extension icon → **Options** (or **Set up your profile**), fill in your Personal details, Links, Experience, Education, Skills, Preferences, and upload your Resume (PDF/DOCX). Changes autosave locally.
2. **Open a job application:** Navigate to a job form (or one of the test pages above).
3. **Click Start:** Open the Job Autofill popup and click **Start on this page**.
4. **Review highlights & floating panel:**
   - **Green (`✓ Filled`):** Filled with high confidence.
   - **Yellow (`? Check`):** Filled with lower confidence—double-check it.
   - **Red (`! Needs you` / `Manual`):** Unmatched question, missing profile value, or custom control.
   - **Gray (`– Skipped`):** Already had a value (unless *Overwrite existing values* is enabled in Settings).
5. **Save custom answers:** When you type an answer into a red/yellow field and leave the field (blur), the panel offers **Save this answer for next time?** so future forms auto-fill it.
6. **Advance through steps:** Click the site's **Next** button (or the panel's **Continue →** button when a single unambiguous Next button is detected). Each new step is automatically scanned and filled.
7. **Submit yourself:** On the final step, review everything and click the site's **Submit** button yourself. Click **Stop** in the panel anytime to clear highlights and end the session.

---

## Known Limitations (v1)

- **Custom dropdowns:** Non-native controls (`role="combobox"`, React-Select, MUI, Ant Design) are detected and flagged as **Manual** in v1 rather than filled automatically (`engine/customControls.ts` has the extension interface for v2).
- **Repeating sections:** Experience and Education fill the first visible entry; additional "Add another" entries should be added manually.
- **Cross-origin iframes:** Cross-origin iframes run their own content script instance (`allFrames: true`), while the floating panel renders only in the top frame.
- **Site-specific quirks:** Complex proprietary portals like Workday or LinkedIn Easy Apply are not specially adapted in v1.
- **Developer mode banner:** Loading an unpacked extension shows Chrome's standard developer-mode notice.

---

## Roadmap

- Custom dropdown adapters (React-Select, MUI, Ant Design, Headless UI)
- Per-ATS adapters for Greenhouse, Lever, Ashby, and Workday
- Multi-entry repeating section automation (multiple jobs/degrees)
- Optional user-configured local/BYOK AI answer drafting

---

## Contributing & Security

- Never commit exported profile backups (`job-autofill-backup-*.json`), resumes, or `.env` files.
- All extension permissions (`storage`, `activeTab`) are kept minimal; no `eval`, remote scripts, or external network calls are permitted.
- If you discover a security issue, please open an issue or security advisory without posting personal data.

