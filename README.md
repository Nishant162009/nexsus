# NEXUS

Personal AI-powered desktop browser. Electron + React + TypeScript + Vite + Tailwind + Zustand. Budget: ₹0.

## Setup (Windows 10/11, Node.js 20+ and Git installed)

```powershell
npm install react react-dom zustand lucide-react
npm install -D electron electron-vite vite @vitejs/plugin-react typescript tailwindcss @tailwindcss/vite @types/node @types/react @types/react-dom
npm run dev
```

Scripts: `npm run dev`, `npm run typecheck`, `npm test` (node --test shared/*.test.ts database/*.test.ts), `npm run build`, `npm start` (preview production build).

## Architecture in one paragraph

The main process owns all browser state (`electron/browser/TabManager.ts`). Each tab is an engine view
(`ChromiumEngine` -> Electron `WebContentsView`) created lazily. The React interface only displays snapshots
pushed over IPC and sends intents (navigate, new tab, ...). The interface tells the main process WHERE to draw
the page (`setBounds`); the page itself is a native view above the interface. Everything the interface can call
is declared in `shared/ipc.ts` and exposed as `window.nexus`.

## Security rules (apply to every phase)

- Interface window: contextIsolation on, nodeIntegration off, sandbox on, webSecurity on.
- Website views: same, plus NO preload (sites cannot see `window.nexus`), http(s) navigation only,
  `target=_blank` becomes a NEXUS tab, `<webview>` blocked, permissions deny-by-default with per-site prompt.
- Preload exposes only narrow typed functions, never `ipcRenderer`.
- All IPC goes through `handleSecure()` (sender check) and validates every argument.
- Typed address-bar input never navigates to javascript:/file:/data: - it is searched as text.
- API keys will live only in the main process.

## Progress tracker

### Phase 1 - Foundation  ✅ (tested)

### Phase 2 - Browser core  ✅ code delivered, awaiting your test run
- [x] WebContentsView page rendering, isolated persistent profile
- [x] Multiple tabs (new, close, switch), vertical tab list in sidebar
- [x] Address bar: URL vs search detection, https/http indicator
- [x] Back, forward, reload/stop, loading bar, tab spinners, favicons
- [x] Error pages (DNS, offline, refused, timeout, invalid certificate, crash)
- [x] Per-site permission prompt (camera, mic, location, notifications, clipboard)
- [x] Shortcuts: Ctrl+T/W/L/R/B, Ctrl+Tab, Ctrl+1-9, Alt+Left/Right, F5, F12, Ctrl +/-/0
- [x] Right-click menu, target=_blank -> new tab, HTML fullscreen (video)
- [x] Unit tests for URL resolution and shortcut mapping

### Phase 3A - Wallpaper theming + homepage widgets  ✅ code delivered, awaiting your test run
- [x] Wallpaper picker (JPG/PNG), processed in the main process, stored in the user-data folder
- [x] Palette extraction -> tinted dark theme + accent swatches, contrast-checked, applied app-wide
- [x] Native window controls recoloured to match the theme
- [x] Homepage widget canvas: drag, resize, snap, add, remove, reset (Customise button, Esc to finish)
- [x] Widgets: clock, search, quick links, notes, to-do, open tabs
- [x] Settings persisted in a JSON file (sanitized on every load/save); unit tested

### Phase 3 - Personal browser  ✅ code delivered, awaiting your test run
- [x] SQLite (built-in node:sqlite, versioned migrations): bookmarks, history, downloads, workspaces
- [x] Workspaces: own tabs, optional separate logins/cookies, Ctrl+Alt+1-9, manage page
- [x] Bookmarks: star + Ctrl+D, folders, search, move, manager page
- [x] History: recorded per visit, search, per-day groups, delete one / clear by range, on/off switch
- [x] Downloads: progress, pause/resume/cancel, open, show in folder, filename sanitising, risky-file confirmation
- [x] Settings: search engine (incl. custom), privacy (history, cookies), downloads folder, shortcut reference, about
- [x] Homepage widgets: bookmarks, frequently visited, recent activity
- [x] Shortcuts: Ctrl+D, Ctrl+H, Ctrl+J, Ctrl+Shift+O, Ctrl+, , Ctrl+Alt+1-9

### Phase 4 - Advanced features  ✅ (tested)
- [x] Split view: two pages side by side, draggable divider, focus by click or Ctrl+Alt+Left/Right
- [x] Tab groups (colour, name, collapse), pinned tabs, duplicate, close others, move to workspace
- [x] Native right-click menus for tabs and groups
- [x] Tab previews on hover (page snapshot)
- [x] Session restore (tabs, groups, pins, active tab per workspace), lazy loading, Ctrl+Shift+T
- [x] Extensions (experimental): load unpacked Chrome extensions with a permission review
- [x] Light / dark / system theme, interface density, sidebar position and width, startup behaviour

### Phase 5 - AI assistant  ✅ code delivered, awaiting your test run
- [x] Local models through Ollama (`/api/tags`, streaming `/api/chat`), all calls in the main process
- [x] `AiProvider` interface (text in, text out, no tools). Only Ollama exists; no cloud provider is faked
- [x] Side panel beside the page (Ctrl+Shift+A or the sidebar item); the page view shrinks, nothing overlaps
- [x] Summarise page, key facts, explain technical docs, explain selection, free questions, compare up to 5 tabs
- [x] Right-click selected text: "Explain with NEXUS AI"
- [x] Page text read by the main process only (the interface never supplies it), cleaned and length-limited
- [x] Prompt-injection defences: untrusted-data block, forged delimiters neutralised, no tools, plain-text replies (no images or links)
- [x] Stop button, streaming, clear setup guidance (not running / no model / model missing / off)
- [x] Settings: on/off, model, Ollama address (this computer only), context size, read-pages switch, keep history, clear history
- [x] 115 automated tests (settings, prompt pipeline, Ollama client against a fake server, assistant service)

### Phase 6 - Polish  ✅ code delivered, awaiting your test run
- [x] Security audit of every IPC channel, window, navigation and permission path (see below)
- [x] IPC now also refuses calls from any sub-frame; a safety net blocks `<webview>` and native pop-ups in every WebContents
- [x] More download types need confirmation (disk images, shortcuts, macro files, scripts)
- [x] Start-up trimmed: Settings, History, Bookmarks, Downloads, Workspaces, Extensions and the AI panel load on first use
- [x] Sidebar closes if the pointer or focus moves into a page
- [x] Windows installer (NSIS) with icon, Start Menu and desktop shortcuts, choice of install folder
- [x] Electron fuses: `RunAsNode`, `NODE_OPTIONS` and `--inspect` switched off; the app loads only from its sealed `app.asar`
- [x] Verified here: `electron-builder --win --dir` produces a complete `NEXUS.exe` build with the fuses applied

#### Building the installer (on your Windows PC)
```powershell
npm install
npm run dist
```
The installer appears in `release\NEXUS Setup 0.1.0.exe`. `npm run dist:dir` makes a runnable folder without an installer (`release\win-unpacked\NEXUS.exe`), handy for a quick test.
It is **not code-signed** (certificates cost money), so Windows SmartScreen will say "unknown publisher": choose More info > Run anyway. Uninstalling keeps your data in `%APPDATA%\NEXUS` (bookmarks, history, settings).

#### Security audit summary
- Every `ipcMain.handle` goes through `handleSecure` (checked by search: no exceptions). It accepts only the top frame of the NEXUS interface, and every argument is validated.
- Websites: no preload, no Node, sandbox on, `webSecurity` on, http(s) navigation only, pop-ups become NEXUS tabs, permissions denied unless you allow them per site.
- The interface has a strict production CSP (`script-src 'self'`, `connect-src 'self'`). The AI assistant adds no network access to the interface: model calls are in the main process and only to this computer.
- Known and accepted: `style-src 'unsafe-inline'` (React inline styles); extensions are experimental and only load after your approval; the installer is unsigned.

### Not yet built
- [ ] Engine Selector UI + External Browser Launcher
- [ ] Cloud AI providers (would need safeStorage-encrypted keys in the main process; not started)
- [ ] Map-reduce summaries for very long pages (today the middle of a long page is left out, and the panel says so)
- [ ] Persisted site permissions with a review/revoke page
- [ ] Address-bar suggestions, find in page, drag-to-reorder tabs, resumable downloads after restart, shortcut remapping

## Using the AI assistant

1. Install Ollama (ollama.com), start it, then in a terminal: `ollama pull llama3.2` (about 2 GB; pick a model that suits your RAM).
2. In NEXUS press Ctrl+Shift+A, open a web page, and press Summarise.
3. Settings > AI assistant shows the status and lets you choose the model.
