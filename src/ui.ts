/**
 * Renders the self-contained, offline-ready Open Tuck local workspace UI
 * served strictly on loopback (127.0.0.1:3141).
 *
 * Visual system follows the locked Carbon & Zinc foundation with Cobalt, Indigo,
 * and Yellow accents (src/styles/tokens.css) and the canonical Tucked Fold SVG
 * assets (assets/logo-dark.svg, assets/logo-light.svg, assets/favicon.svg).
 *
 * Zero external CDN dependencies so the core workspace operates offline.
 * All dynamic data is rendered via textContent / safe DOM APIs (no innerHTML injection).
 */
export function renderWorkspaceHtml(): string {
  const faviconSvg = encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" fill="none"><rect width="32" height="32" rx="8" fill="#0A0B0E"/><path d="M8 8.5A2 2 0 0 1 10 6.5H18L24 12.5V23.5A2 2 0 0 1 22 25.5H10A2 2 0 0 1 8 23.5V8.5Z" fill="#121317" stroke="#FAFAFA" stroke-width="2" stroke-linejoin="round"/><path d="M18 6.5V11A1.5 1.5 0 0 0 19.5 12.5H24L18 6.5Z" fill="#FACC15" stroke="#FACC15" stroke-width="1" stroke-linejoin="round"/><path d="M12 17H20" stroke="#6366F1" stroke-width="2" stroke-linecap="round"/><path d="M12 21H16.5" stroke="#3B82F6" stroke-width="2" stroke-linecap="round"/></svg>`
  );

  return `<!DOCTYPE html>
<html lang="en" data-theme="dark">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Open Tuck: Governed AI Workspace</title>
  <meta name="description" content="Open Tuck local workspace: keep each AI project separate, review prompts before sending, hand off checkpoints cleanly, and export tamper-evident Evidence Reports." />
  <link rel="icon" type="image/svg+xml" href="data:image/svg+xml,${faviconSvg}" />
  <style>
    :root, [data-theme="dark"] {
      color-scheme: dark;
      --bg-canvas: #0A0B0E;
      --bg-surface: #121317;
      --bg-elevated: #181A20;
      --border-subtle: #27272A;
      --text-primary: #FAFAFA;
      --text-muted: #A1A1AA;
      --accent-cobalt: #3B82F6;
      --accent-indigo: #6366F1;
      --accent-yellow: #FACC15;
      --trust-local: #10B981;
      --trust-local-bg: rgba(16, 185, 129, 0.12);
      --trust-cloud: #F59E0B;
      --trust-cloud-bg: rgba(245, 158, 11, 0.12);
      --trust-block: #EF4444;
      --trust-block-bg: rgba(239, 68, 68, 0.12);
      --trust-unverified: #71717A;
      --font-sans: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      --font-mono: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      --radius: 12px;
    }
    [data-theme="light"] {
      color-scheme: light;
      --bg-canvas: #FAFAFA;
      --bg-surface: #FFFFFF;
      --bg-elevated: #F4F4F5;
      --border-subtle: #E4E4E7;
      --text-primary: #0A0B0E;
      --text-muted: #52525B;
      --accent-cobalt: #2563EB;
      --accent-indigo: #4F46E5;
      --accent-yellow: #CA8A04;
      --trust-local: #059669;
      --trust-local-bg: rgba(5, 150, 105, 0.10);
      --trust-cloud: #D97706;
      --trust-cloud-bg: rgba(217, 119, 6, 0.10);
      --trust-block: #DC2626;
      --trust-block-bg: rgba(220, 38, 38, 0.10);
      --trust-unverified: #71717A;
    }

    * { box-sizing: border-box; }
    html, body { height: 100%; overflow-x: clip; }
    body {
      margin: 0;
      background: var(--bg-canvas);
      color: var(--text-primary);
      font-family: var(--font-sans);
      font-size: 14px;
      line-height: 1.5;
      -webkit-font-smoothing: antialiased;
    }
    button, input, textarea, select { font: inherit; color: var(--text-primary); }
    :focus-visible { outline: 2px solid var(--accent-cobalt); outline-offset: 2px; }
    code, pre, .mono { font-family: var(--font-mono); font-size: 12px; font-variant-numeric: slashed-zero tabular-nums; }
    blockquote, .quote { hanging-punctuation: first allow-end; }
    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; }
    }
    .muted { color: var(--text-muted); font-size: 12px; }
    .hidden { display: none !important; }
    .dev-only { display: none; }
    body.dev-mode .dev-only { display: block; }
    body.dev-mode span.dev-only { display: inline; }

    /* Shell Layout: calm 2-pane default + collapsed right inspector */
    .shell { display: grid; grid-template-rows: auto 1fr; min-height: 100vh; min-height: 100svh; }
    .topbar {
      display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap;
      padding: 10px 18px;
      background: var(--bg-surface);
      border-bottom: 1px solid var(--border-subtle);
      position: sticky; top: 0; z-index: 20;
    }
    .brand { display: flex; align-items: center; gap: 10px; }
    .logo-light { display: none; }
    [data-theme="light"] .logo-dark { display: none; }
    [data-theme="light"] .logo-light { display: block; }
    .workspace {
      display: grid;
      grid-template-columns: 272px minmax(0, 1fr);
      min-height: calc(100vh - 58px);
      min-height: calc(100svh - 58px);
    }
    .workspace.with-inspector {
      grid-template-columns: 272px minmax(0, 1fr) 360px;
    }
    @media (max-width: 1040px) {
      .workspace, .workspace.with-inspector { grid-template-columns: 1fr; }
      .sidebar { border-right: none !important; border-bottom: 1px solid var(--border-subtle); }
      .inspector { border-left: none !important; border-top: 1px solid var(--border-subtle); }
    }

    .sidebar {
      background: var(--bg-surface);
      border-right: 1px solid var(--border-subtle);
      padding: 14px;
      display: flex; flex-direction: column; gap: 16px;
    }
    .main {
      padding: 18px 22px;
      display: flex; flex-direction: column; gap: 16px;
      max-width: 1080px; width: 100%; margin: 0 auto;
    }
    .inspector {
      background: var(--bg-surface);
      border-left: 1px solid var(--border-subtle);
      padding: 14px;
      display: flex; flex-direction: column; gap: 14px;
      overflow-y: auto;
    }

    .row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
    .between { justify-content: space-between; }
    .stack { display: flex; flex-direction: column; gap: 10px; }
    .label {
      font-size: 11px; font-weight: 700; text-transform: uppercase;
      letter-spacing: 0.06em; color: var(--text-muted);
    }

    .card {
      background: var(--bg-surface);
      border: 1px solid var(--border-subtle);
      border-radius: var(--radius);
      padding: 14px;
    }
    .card.elevated { background: var(--bg-elevated); }

    .btn {
      display: inline-flex; align-items: center; justify-content: center; gap: 6px;
      font-size: 12.5px; font-weight: 500;
      padding: 7px 12px; border-radius: 9px;
      border: 1px solid var(--border-subtle);
      background: var(--bg-elevated);
      cursor: pointer; white-space: nowrap;
      transition: border-color 0.12s, background 0.12s;
    }
    .btn:hover { border-color: var(--text-muted); }
    .btn.primary {
      background: #2563EB; border-color: #2563EB; color: #FFFFFF;
      box-shadow: 0 2px 10px rgba(37, 99, 235, 0.24);
    }
    .btn.primary:hover { opacity: 0.94; box-shadow: 0 4px 14px rgba(37, 99, 235, 0.34); }
    .btn.indigo { background: #4F46E5; border-color: #4F46E5; color: #FFFFFF; }
    .btn.danger { color: #FCA5A5; border-color: rgba(239, 68, 68, 0.35); background: rgba(239, 68, 68, 0.14); }
    [data-theme="light"] .btn.danger { color: #B91C1C; border-color: rgba(220, 38, 38, 0.30); background: rgba(220, 38, 38, 0.10); }
    .btn.sm { padding: 4px 9px; font-size: 12px; border-radius: 7px; }
    .btn.ghost { background: transparent; border-color: transparent; }
    .btn.ghost:hover { background: var(--bg-elevated); border-color: var(--border-subtle); }

    .input {
      width: 100%; padding: 8px 11px; border-radius: 9px;
      border: 1px solid var(--border-subtle);
      background: var(--bg-canvas);
      font-size: 13px;
    }
    textarea.input { resize: vertical; min-height: 76px; }
    select.input { cursor: pointer; }

    .pill {
      display: inline-flex; align-items: center; gap: 6px;
      font-size: 11.5px; font-weight: 600;
      padding: 3px 9px; border-radius: 999px;
      border: 1px solid var(--border-subtle);
      background: var(--bg-elevated);
    }
    .pill.local { color: var(--trust-local); border-color: var(--trust-local); background: var(--trust-local-bg); }
    .pill.cloud { color: var(--trust-cloud); border-color: var(--trust-cloud); background: var(--trust-cloud-bg); }
    .pill.block { color: var(--trust-block); border-color: var(--trust-block); background: var(--trust-block-bg); }
    .pill.indigo { color: #818CF8; border-color: var(--accent-indigo); background: rgba(99,102,241,0.12); }
    [data-theme="light"] .pill.indigo { color: var(--accent-indigo); }
    .dot { width: 7px; height: 7px; border-radius: 50%; background: var(--trust-local); display: inline-block; }
    .dot.warn { background: var(--trust-cloud); }
    .dot.err { background: var(--trust-block); }
    .dot.muted { background: var(--trust-unverified); }

    .seg {
      display: inline-flex; padding: 2px; border-radius: 9px;
      border: 1px solid var(--border-subtle); background: var(--bg-canvas); gap: 2px;
    }
    .seg button {
      border: 0; background: transparent; color: var(--text-muted);
      font-size: 12px; font-weight: 500; padding: 4px 9px; border-radius: 7px; cursor: pointer;
    }
    .seg button.active { background: var(--bg-elevated); color: var(--text-primary); }

    .nav-btn, .scope-btn {
      width: 100%; text-align: left; padding: 8px 10px; border-radius: 9px;
      border: 1px solid transparent; background: transparent; cursor: pointer;
      display: flex; align-items: center; justify-content: space-between; gap: 8px;
      font-size: 13px; color: var(--text-muted);
    }
    .nav-btn:hover, .scope-btn:hover { background: var(--bg-elevated); color: var(--text-primary); }
    .nav-btn.active { background: var(--bg-elevated); color: var(--text-primary); border-color: var(--border-subtle); font-weight: 600; }
    .scope-btn { border-color: var(--border-subtle); background: var(--bg-canvas); color: var(--text-primary); flex-direction: column; align-items: stretch; gap: 2px; }
    .scope-btn.active { border-color: var(--accent-cobalt); background: var(--bg-elevated); }

    .msg {
      padding: 12px 14px; border-radius: 12px; border: 1px solid var(--border-subtle);
      background: var(--bg-elevated); white-space: pre-wrap; word-break: break-word; font-size: 13.5px;
    }
    .msg.user { background: var(--bg-surface); border-left: 3px solid var(--accent-cobalt); }
    .msg.ai { border-left: 3px solid var(--accent-indigo); }

    .safety-card {
      border-radius: 12px; border: 2px solid var(--trust-cloud);
      background: var(--bg-elevated); overflow: hidden;
    }
    .safety-card.blocked { border-color: var(--trust-block); }
    .safety-head { padding: 10px 14px; border-bottom: 1px solid var(--border-subtle); display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .safety-grid { padding: 12px 14px; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
    @media (max-width: 720px) { .safety-grid { grid-template-columns: 1fr; } }
    .safety-box { background: var(--bg-surface); border: 1px solid var(--border-subtle); border-radius: 9px; padding: 10px; font-size: 12.5px; }
    .safety-foot { padding: 10px 14px; border-top: 1px solid var(--border-subtle); background: var(--bg-surface); display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; }

    .banner {
      padding: 10px 12px; border-radius: 10px; border: 1px solid var(--trust-cloud);
      background: var(--trust-cloud-bg); font-size: 12.5px;
      display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap;
    }
    .banner.err { border-color: var(--trust-block); background: var(--trust-block-bg); }
    .banner.ok { border-color: var(--trust-local); background: var(--trust-local-bg); }

    .grid-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
    @media (max-width: 760px) { .grid-2 { grid-template-columns: 1fr; } }

    .list-item {
      padding: 10px 12px; border-radius: 10px;
      border: 1px solid var(--border-subtle); background: var(--bg-canvas);
      display: flex; flex-direction: column; gap: 6px;
    }

    pre.code {
      margin: 0; padding: 10px; border-radius: 9px;
      border: 1px solid var(--border-subtle); background: var(--bg-canvas);
      font-family: var(--font-mono); font-size: 11.5px;
      white-space: pre-wrap; word-break: break-word; max-height: 260px; overflow: auto;
    }

    table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
    th, td { text-align: left; padding: 8px 8px; border-bottom: 1px solid var(--border-subtle); vertical-align: top; }
    th { font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; color: var(--text-muted); }

    .toast-bar {
      position: fixed; bottom: 16px; right: 16px; z-index: 40;
      max-width: 380px; padding: 10px 14px; border-radius: 10px;
      border: 1px solid var(--border-subtle); background: var(--bg-elevated);
      box-shadow: 0 10px 30px rgba(0,0,0,0.35); font-size: 12.5px;
    }
    .boundary-note {
      padding: 9px 12px; border-radius: 9px;
      border: 1px solid var(--border-subtle); background: var(--bg-elevated);
      font-size: 12px; color: var(--text-muted);
    }

    dialog.ob-dialog {
      max-width: 680px; width: calc(100% - 28px);
      background: var(--bg-surface); color: var(--text-primary);
      border: 1px solid var(--border-subtle); border-radius: 16px;
      padding: 22px; box-shadow: 0 24px 64px rgba(0, 0, 0, 0.52);
    }
    dialog.ob-dialog::backdrop { background: rgba(10, 11, 14, 0.72); backdrop-filter: blur(4px); }
    .ob-steps { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 14px; }
    .ob-step-pill { font-size: 11px; font-weight: 600; padding: 3px 9px; border-radius: 999px; border: 1px solid var(--border-subtle); color: var(--text-muted); }
    .ob-step-pill.active { border-color: var(--accent-blue); color: var(--text-primary); background: var(--bg-elevated); }
    .ob-step-pill.done { border-color: var(--ok); color: var(--ok); }
    .ob-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
    @media (max-width: 680px) { .ob-grid { grid-template-columns: 1fr; } }
    .ob-choice {
      text-align: left; padding: 12px; border-radius: 12px;
      border: 1px solid var(--border-subtle); background: var(--bg-elevated);
      cursor: pointer; display: flex; flex-direction: column; gap: 6px;
      transition: border-color 0.16s ease;
    }
    .ob-choice:hover, .ob-choice.active { border-color: var(--accent-blue); }
    .ob-checklist { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
    @media (max-width: 820px) { .ob-checklist { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    @media (max-width: 520px) { .ob-checklist { grid-template-columns: 1fr; } }
    .ob-check-item {
      display: flex; align-items: center; justify-content: space-between; gap: 8px;
      padding: 8px 10px; border-radius: 9px;
      border: 1px solid var(--border-subtle); background: var(--bg-canvas);
      font-size: 12px;
    }
    .ob-check-item.done { border-color: var(--ok); color: var(--ok); }
    .ob-banner { border-color: var(--accent-blue); margin-bottom: 12px; }
  </style>
</head>
<body>
  <div class="shell">
    <header class="topbar">
      <div class="brand">
        <svg class="logo-dark" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="28" height="28" fill="none" aria-hidden="true">
          <path d="M4.5 5A2 2 0 0 1 6.5 3H14L19.5 8.5V19A2 2 0 0 1 17.5 21H6.5A2 2 0 0 1 4.5 19V5Z" fill="#121317" stroke="#FAFAFA" stroke-width="2" stroke-linejoin="round"/>
          <path d="M14 3V7A1.5 1.5 0 0 0 15.5 8.5H19.5L14 3Z" fill="#FACC15" stroke="#FACC15" stroke-width="1" stroke-linejoin="round"/>
          <path d="M8.25 12.75H15.75" stroke="#6366F1" stroke-width="2" stroke-linecap="round"/>
          <path d="M8.25 16.5H12.75" stroke="#3B82F6" stroke-width="2" stroke-linecap="round"/>
        </svg>
        <svg class="logo-light" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="28" height="28" fill="none" aria-hidden="true">
          <path d="M4.5 5A2 2 0 0 1 6.5 3H14L19.5 8.5V19A2 2 0 0 1 17.5 21H6.5A2 2 0 0 1 4.5 19V5Z" fill="#FFFFFF" stroke="#0A0B0E" stroke-width="2" stroke-linejoin="round"/>
          <path d="M14 3V7A1.5 1.5 0 0 0 15.5 8.5H19.5L14 3Z" fill="#EAB308" stroke="#CA8A04" stroke-width="1" stroke-linejoin="round"/>
          <path d="M8.25 12.75H15.75" stroke="#4F46E5" stroke-width="2" stroke-linecap="round"/>
          <path d="M8.25 16.5H12.75" stroke="#2563EB" stroke-width="2" stroke-linecap="round"/>
        </svg>
        <div>
          <div class="row">
            <strong style="font-size:15px;">Open Tuck</strong>
            <span class="pill local" id="flowPill" role="status" aria-live="polite"><span class="dot" id="flowDot"></span><span id="flowText">Protected &amp; ready</span></span>
          </div>
          <div class="muted">Trust every context. Continue every task.</div>
        </div>
      </div>

      <div class="row">
        <div class="seg" role="group" aria-label="Display mode">
          <button type="button" id="simpleModeBtn" class="active">Simple view</button>
          <button type="button" id="devModeBtn">Developer details</button>
        </div>
        <button type="button" class="btn sm" id="openOnboardingBtn">Setup guide</button>
        <button type="button" class="btn sm" id="themeToggleBtn" title="Toggle light or dark theme">Light mode</button>
        <button type="button" class="btn sm" id="toggleInspectorBtn">See what gets sent</button>
      </div>
    </header>

    <div class="workspace" id="workspaceGrid">
      <!-- Left Navigation Pane -->
      <aside class="sidebar">
        <div class="stack" style="gap:6px;">
          <div class="row between">
            <span class="label">Projects</span>
            <button type="button" class="btn sm" id="newProjectToggleBtn">+ New</button>
          </div>
          <div id="newProjectForm" class="card elevated stack hidden" style="padding:10px;gap:8px;">
            <input class="input" id="newScopeId" name="scope_id" aria-label="Project ID" placeholder="project-id (lowercase, hyphens)" />
            <input class="input" id="newScopeName" name="scope_name" aria-label="Project display name" placeholder="Project display name" />
            <input class="input" id="newScopeDesc" name="scope_description" aria-label="Project description" placeholder="Short description (optional)" />
            <div class="row between">
              <button type="button" class="btn sm" id="cancelNewProjectBtn">Cancel</button>
              <button type="button" class="btn primary sm" id="createProjectBtn">Create project</button>
            </div>
          </div>
          <div id="scopesList" class="stack" style="gap:6px;"></div>
        </div>

        <div class="stack" style="gap:4px;">
          <span class="label" style="margin-bottom:2px;">Workspace</span>
          <button type="button" class="nav-btn active" data-view="chat"><span>Chat &amp; Dispatch</span></button>
          <button type="button" class="nav-btn" data-view="memory"><span>Tuck Memory &amp; Files</span><span class="muted mono" id="navMemoryCount">0</span></button>
          <button type="button" class="nav-btn" data-view="continuity"><span>Tuck Continuity</span><span class="muted mono" id="navTaskCount">0</span></button>
          <button type="button" class="nav-btn" data-view="providers"><span>Providers &amp; MCP</span></button>
          <button type="button" class="nav-btn" data-view="trust"><span>Shield &amp; Trust Evidence</span></button>
        </div>

        <div class="card elevated stack" style="gap:6px;margin-top:auto;">
          <div class="row between">
            <span class="label">Activity Ledger</span>
            <span class="mono" id="sidebarChainStatus">Checking…</span>
          </div>
          <div class="muted">Local SQLite + FTS5 on <span class="mono">127.0.0.1</span>. Only actions passing through Open Tuck are governed and logged.</div>
          <div class="dev-only mono muted" style="font-size:11px;">
            MCP: tuck_list_scopes · tuck_recall · tuck_save · tuck_checkpoint · tuck_resume · tuck_flag_status
          </div>
        </div>
      </aside>

      <!-- Center Main Content -->
      <main class="main">
        <!-- Guided First-Task Checklist Banner (shown during Step 4 until finished/dismissed) -->
        <section id="onboardingChecklistBanner" class="card ob-banner stack hidden" aria-label="Getting started checklist" style="gap:10px;">
          <div class="row between">
            <div>
              <strong style="font-size:14px;">First five minutes checklist</strong>
              <div class="muted" id="obChecklistProgress">0 of 6 completed</div>
            </div>
            <div class="row">
              <button type="button" class="btn sm" id="obRunSampleBtn">Run harmless sample</button>
              <button type="button" class="btn sm" id="obResetDemoBtn">Reset demo</button>
              <button type="button" class="btn primary sm" id="obFinishBtn">Finish setup</button>
            </div>
          </div>
          <div class="ob-checklist" id="obChecklistGrid"></div>
          <div class="small" style="color:var(--text-muted);">Boundary: direct pastes into external AI web apps outside Open Tuck are not covered.</div>
        </section>

        <!-- VIEW: CHAT & DISPATCH -->
        <section id="view-chat" class="stack" style="gap:14px;">
          <div class="card row between" style="gap:10px;">
            <div style="min-width:180px;flex:1;">
              <div class="row">
                <strong style="font-size:16px;" id="activeScopeTitle">Loading project...</strong>
                <span class="pill local" id="destBadge"><span class="dot" id="destDot"></span><span id="destBadgeText">On device · Policy Sandbox</span></span>
              </div>
              <div class="muted" id="activeScopeDesc">Strictly isolated project space.</div>
            </div>
            <div class="row" style="flex-wrap:wrap;min-width:0;max-width:100%;">
              <select class="input" id="destSelect" name="destination" style="flex:1 1 180px;width:auto;min-width:0;max-width:280px;" aria-label="Choose model destination"></select>
              <button type="button" class="btn sm ghost" id="clearChatBtn" title="Clear persisted messages for this project">Clear chat</button>
              <button type="button" class="btn danger sm" id="deleteProjectBtn" title="Delete this project (dashboard only)">Delete</button>
            </div>
          </div>

          <div class="card stack" style="min-height:240px;">
            <div id="messagesArea" class="stack" style="gap:10px;min-height:140px;">
              <div class="muted" id="emptyState">
                Select a project and provider above, then send a message. All outbound requests pass through the single policy engine chokepoint before any model is called. Try an email, phone number, PAN (<span class="mono">ABCDE1234F</span>), or fake API key to verify protection.
              </div>
            </div>

            <div id="autoRedactBanner" class="banner hidden">
              <span><strong>Private info automatically hidden</strong> before dispatch.</span>
              <button type="button" class="btn sm" id="bannerInspectBtn">Inspect outgoing text</button>
            </div>

            <div id="safetyCard" class="safety-card hidden" tabindex="-1">
              <div class="safety-head">
                <span class="pill block" id="safetyBadge">Quick check</span>
                <strong id="safetyTitle">Review before sending</strong>
              </div>
              <div class="safety-grid">
                <div class="safety-box"><div class="label">What we spotted</div><div id="safetyWhat" style="margin-top:4px;"></div></div>
                <div class="safety-box"><div class="label">Where it's going</div><div id="safetyWhere" style="margin-top:4px;"></div></div>
                <div class="safety-box"><div class="label">What you can do</div><div id="safetyHow" style="margin-top:4px;"></div></div>
              </div>
              <div style="padding:0 14px 12px;" id="safetyDiffWrap" class="hidden">
                <div class="label" style="margin-bottom:4px;">Preview if masked</div>
                <pre class="code" id="safetyDiffPre"></pre>
              </div>
              <div class="safety-foot">
                <span class="muted" id="safetyFootnote">Nothing has been sent yet.</span>
                <div class="row" id="safetyButtons"></div>
              </div>
            </div>

            <div class="stack" style="border-top:1px solid var(--border-subtle);padding-top:12px;">
              <div class="row">
                <select class="input" id="attachTaskSelect" style="width:auto;min-width:190px;" aria-label="Include task checkpoint context">
                  <option value="">No checkpoint attached</option>
                </select>
                <label class="row muted" style="cursor:pointer;">
                  <input type="checkbox" id="useRecallCheckbox" checked />
                  <span>Include matching project memory</span>
                </label>
                <span class="muted" id="attachedFilesLabel"></span>
              </div>
              <textarea class="input" id="promptInput" placeholder="Write a prompt, paste notes to save, or ask a connected model... (Ctrl+Enter or Cmd+Enter to send)"></textarea>
              <div class="row between">
                <div class="row">
                  <label class="btn sm" style="cursor:pointer;">
                    Attach file
                    <input type="file" id="composerFileInput" accept=".txt,.md,.json,.csv,.ts,.js,.py,.yml,.yaml,.sql,.html,.css,.log,.docx,.pdf" class="hidden" />
                  </label>
                  <button type="button" class="btn sm" id="saveMemoryQuickBtn">Save as memory</button>
                </div>
                <button type="button" class="btn primary" id="sendBtn">Send through shield</button>
              </div>
              <div class="dev-only mono muted" style="font-size:11px;">
                Chokepoint: POST /api/dispatch -> dispatchThroughPolicyEngine() -> src/providers/registry.ts
              </div>
            </div>
          </div>

          <div class="card stack">
            <div class="row between">
              <span class="label">Project Instructions</span>
              <button type="button" class="btn sm" id="saveInstructionsBtn">Save instructions</button>
            </div>
            <textarea class="input" id="projectInstructionsInput" style="min-height:60px;" placeholder="Optional system instructions applied when dispatching to models inside this project…"></textarea>
          </div>
        </section>

        <!-- VIEW: TUCK MEMORY & FILES -->
        <section id="view-memory" class="stack hidden" style="gap:14px;">
          <div class="card row between">
            <div>
              <strong style="font-size:16px;">Tuck Memory &amp; Project Files</strong>
              <div class="muted">Human-readable, provenance-tracked, strictly scoped to <strong id="memoryScopeName"></strong>.</div>
            </div>
            <div class="row">
              <select class="input" id="memoryStatusFilter" style="width:auto;">
                <option value="active">Active memories</option>
                <option value="quarantined">Quarantined review</option>
                <option value="all">All</option>
              </select>
              <input class="input" id="memorySearchInput" name="memory_query" aria-label="Search project memories" placeholder="Search memories…" style="width:200px;" />
              <button type="button" class="btn sm" id="memorySearchBtn">Search</button>
            </div>
          </div>

          <div class="grid-2">
            <div class="card stack">
              <span class="label" id="memoryFormTitle">Add Project Memory</span>
              <input class="input" id="memTitleInput" placeholder="Short title" />
              <textarea class="input" id="memContentInput" placeholder="Decision, fact, constraint, or project note…"></textarea>
              <input class="input" id="memSourceInput" value="ui" placeholder="Source (e.g. ui, claude, meeting-notes)" />
              <div class="row between">
                <button type="button" class="btn sm hidden" id="memCancelEditBtn">Cancel edit</button>
                <button type="button" class="btn primary sm" id="memSaveBtn">Save memory</button>
              </div>
              <div class="muted" id="memFormMsg"></div>
            </div>

            <div class="card stack">
              <span class="label">Add Text / Code Artifact</span>
              <input class="input" id="fileNameInput" placeholder="Filename (e.g. architecture-notes.md)" />
              <textarea class="input" id="fileContentInput" placeholder="Paste file text or upload below. Scanned for secrets before storage."></textarea>
              <div class="row between">
                <label class="btn sm" style="cursor:pointer;">
                  Load local file
                  <input type="file" id="projectFileInput" accept=".txt,.md,.json,.csv,.ts,.js,.py,.yml,.yaml,.sql,.html,.css,.log,.docx,.pdf" class="hidden" />
                </label>
                <button type="button" class="btn primary sm" id="fileSaveBtn">Save artifact</button>
              </div>
              <div class="muted" id="fileFormMsg"></div>
            </div>
          </div>

          <div class="card stack">
            <span class="label">Stored Memories</span>
            <div id="memoryFullList" class="stack" style="gap:8px;"></div>
          </div>

          <div class="card stack">
            <span class="label">Project Files &amp; Artifacts</span>
            <div id="projectFilesList" class="stack" style="gap:8px;"></div>
          </div>
        </section>

        <!-- VIEW: TUCK CONTINUITY -->
        <section id="view-continuity" class="stack hidden" style="gap:14px;">
          <div class="card row between">
            <div>
              <strong style="font-size:16px;">Tuck Continuity: Versioned Handoff Packets</strong>
              <div class="muted">Explicit work-state snapshots with separate transactional leases. Does not clone hidden provider sessions.</div>
            </div>
          </div>

          <div class="grid-2">
            <div class="card stack">
              <div class="row between">
                <span class="label">Create / Advance Checkpoint</span>
                <span class="pill indigo" id="cpVersionPill">New (v0 → v1)</span>
              </div>
              <input class="input" id="cpTaskIdInput" placeholder="Task ID (e.g. auth-audit-v1)" value="task-1" />
              <input class="input" id="cpOwnerInput" placeholder="Agent / Client owner (e.g. antigravity, gemini, claude)" value="ui" />
              <textarea class="input" id="cpGoalInput" style="min-height:56px;" placeholder="Goal of this task"></textarea>
              <input class="input" id="cpLastCompletedInput" placeholder="Last completed step" />
              <textarea class="input" id="cpDecisionsInput" style="min-height:54px;" placeholder="Locked decisions (one per line)"></textarea>
              <textarea class="input" id="cpOpenStepsInput" style="min-height:54px;" placeholder="Open steps remaining (one per line)"></textarea>
              <input class="input" id="cpArtifactsInput" placeholder="Artifacts / files (comma-separated)" />
              <input class="input" id="cpVerificationInput" placeholder="Verification status (e.g. pending, passed: 38 tests)" />
              <div class="row between">
                <div class="row">
                  <button type="button" class="btn sm" id="cpResumeBtn">Resume latest</button>
                  <button type="button" class="btn sm" id="cpReleaseLeaseBtn">Release lease</button>
                </div>
                <button type="button" class="btn indigo sm" id="cpSaveBtn">Save checkpoint</button>
              </div>
              <div class="muted" id="cpStatusMsg"></div>
            </div>

            <div class="card stack">
              <div class="row between">
                <span class="label">Active Tasks in Project</span>
                <button type="button" class="btn sm" id="refreshTasksBtn">Refresh</button>
              </div>
              <div id="tasksList" class="stack" style="gap:8px;"></div>
            </div>
          </div>

          <div class="card stack">
            <div class="row between">
              <span class="label">Packet Version History &amp; Cross-Client Handoff</span>
              <div class="row">
                <button type="button" class="btn sm" id="copyHandoffMdBtn">Copy Markdown brief</button>
                <button type="button" class="btn sm" id="copyHandoffBtn">Copy packet JSON</button>
              </div>
            </div>
            <div id="versionHistoryList" class="stack" style="gap:8px;">
              <div class="muted">Select or resume a task to inspect immutable version history.</div>
            </div>
          </div>

          <div class="card stack" id="collabPanel" style="gap:12px;">
            <div class="row between" style="flex-wrap:wrap;gap:8px;">
              <div>
                <strong style="font-size:15px;">3-Agent Collaboration Record (Human-Relayed)</strong>
                <div class="muted">One driver (Antigravity), two reviewers (ChatGPT &amp; Gemini), Founder approves. No direct API or web-app contact.</div>
              </div>
              <div class="row" style="flex-wrap:wrap;">
                <button type="button" class="btn sm" id="collabLoadBtn">Refresh record</button>
                <button type="button" class="btn sm" id="collabCopyBriefBtn">Copy 3-Agent Brief</button>
                <button type="button" class="btn sm" id="collabCopyTemplateBtn">Copy reply template</button>
              </div>
            </div>

            <div class="grid-2">
              <div class="stack" style="gap:6px;">
                <span class="label">1. Shared Task Record (Objective / Constraints / Criteria)</span>
                <textarea class="input" id="collabObjectiveInput" style="min-height:48px;" placeholder="Objective: what are we trying to achieve?"></textarea>
                <textarea class="input" id="collabConstraintsInput" style="min-height:48px;" placeholder="Constraints (one per line: what must not change)"></textarea>
                <textarea class="input" id="collabCriteriaInput" style="min-height:48px;" placeholder="Acceptance criteria (one per line)"></textarea>
                <div class="row between">
                  <span class="muted" id="collabSpecMsg">Linked to active Task ID above.</span>
                  <button type="button" class="btn sm" id="collabSaveSpecBtn">Save task record</button>
                </div>
              </div>

              <div class="stack" style="gap:6px;">
                <span class="label">2. Submit Relayed Agent Response</span>
                <div class="row">
                  <select class="input sm" id="collabRoleSelect" style="width:auto;" aria-label="Agent role">
                    <option value="chatgpt">ChatGPT (architect · manual_relay)</option>
                    <option value="gemini">Gemini (reviewer · manual_relay)</option>
                    <option value="antigravity">Antigravity (builder · builder_session)</option>
                  </select>
                  <span class="pill" id="collabRelayPill">manual_relay</span>
                </div>
                <textarea class="input" id="collabRawReplyInput" style="min-height:110px;" placeholder="Paste the reply from ChatGPT or Gemini using the compact template (Markdown, JSON, or plain text). Scanned by Tuck Shield; always saved as PROPOSED, never auto-approved."></textarea>
                <div class="row between">
                  <span class="muted" id="collabReplyMsg"></span>
                  <button type="button" class="btn primary sm" id="collabSubmitReplyBtn">Submit response</button>
                </div>
              </div>
            </div>

            <div class="grid-2">
              <div class="stack" style="gap:6px;">
                <span class="label">Proposals (Awaiting Founder Approval)</span>
                <div id="collabProposalsList" class="stack" style="gap:6px;">
                  <div class="muted">No proposals recorded for this task yet.</div>
                </div>
              </div>
              <div class="stack" style="gap:6px;">
                <span class="label">Disagreements &amp; Founder Decisions</span>
                <div id="collabDisagreementsList" class="stack" style="gap:6px;">
                  <div class="muted">No disagreements recorded.</div>
                </div>
                <div id="collabDecisionsList" class="stack" style="gap:6px;"></div>
              </div>
            </div>

            <div class="stack" style="gap:6px;border-top:1px solid var(--border-subtle);padding-top:10px;">
              <span class="label">Record Disagreement or Execution Evidence</span>
              <div class="grid-2">
                <div class="stack" style="gap:6px;">
                  <input class="input sm" id="collabDisTopicInput" placeholder="Disagreement topic (kept OPEN until founder resolves)" />
                  <textarea class="input" id="collabDisPosInput" style="min-height:46px;" placeholder="Positions (one per line, e.g. ChatGPT: ... / Gemini: ...)"></textarea>
                  <button type="button" class="btn sm" id="collabAddDisBtn">Record disagreement</button>
                </div>
                <div class="stack" style="gap:6px;">
                  <input class="input sm" id="collabEvSummaryInput" placeholder="Execution summary (what actually changed)" />
                  <div class="row">
                    <input class="input sm" id="collabEvRefInput" placeholder="PR or commit SHA" style="flex:1;" />
                    <input class="input sm" id="collabEvTestsInput" placeholder="Tests run (e.g. 57/57 pass)" style="flex:1;" />
                  </div>
                  <button type="button" class="btn sm" id="collabAddEvBtn">Record evidence</button>
                </div>
              </div>
              <div id="collabEvidenceList" class="stack" style="gap:6px;"></div>
            </div>

            <div id="collabQuarantineNote" class="muted hidden"></div>
          </div>
        </section>

        <!-- VIEW: PROVIDERS & MCP -->
        <section id="view-providers" class="stack hidden" style="gap:14px;">
          <div class="card">
            <strong style="font-size:16px;">Model Inference Providers</strong>
            <div class="muted" style="margin-top:4px;">
              Model APIs are kept strictly separate from MCP coding-agent integrations. Open Tuck does not proxy consumer web logins. Privacy properties remain marked <strong>Not verified</strong> until backed by endpoint-specific evidence.
            </div>
            <div class="muted" id="secretStorageNote" style="margin-top:6px;"></div>
          </div>

          <div id="providersList" class="grid-2"></div>

          <div class="card">
            <strong style="font-size:16px;">Coding-Agent MCP Integrations (stdio)</strong>
            <div class="muted" style="margin-top:4px;">
              Connect Antigravity, Claude Desktop, Cursor, or any compatible MCP host to Open Tuck's six locked <span class="mono">tuck_*</span> tools. Remote Streamable HTTP MCP is planned for Remote Mode.
            </div>
          </div>

          <div id="mcpClientsList" class="grid-2"></div>
        </section>

        <!-- VIEW: SHIELD & TRUST EVIDENCE -->
        <section id="view-trust" class="stack hidden" style="gap:14px;">
          <div class="card row between">
            <div>
              <strong style="font-size:16px;">Tuck Shield &amp; Trust Evidence</strong>
              <div class="muted">Project policies, remembered choices, hash-chained Activity Ledger, and printable Evidence Report.</div>
            </div>
            <div class="row">
              <button type="button" class="btn sm" id="exportEvidenceBtn">Export Evidence Report (JSON)</button>
              <a class="btn primary sm" id="openReportLink" target="_blank" rel="noopener noreferrer" style="text-decoration:none;">Open Evidence Report</a>
            </div>
          </div>

          <div class="boundary-note">
            <strong>Security boundary:</strong> Open Tuck governs and records operations passing through this workspace and connected MCP tools. It does not inspect direct prompts, uploads, or chats sent directly to external providers outside Open Tuck. Secret detection is heuristic and not comprehensive DLP.
          </div>

          <div class="grid-2">
            <div class="card stack">
              <span class="label">Policy Matrix: <span id="policyScopeLabel"></span></span>
              <table>
                <thead><tr><th>Category</th><th>Local</th><th>External Cloud</th></tr></thead>
                <tbody id="policyMatrixBody"></tbody>
              </table>
              <div class="muted">Hard invariant: <span class="mono">api_keys_secrets</span> on External Cloud is locked to <span class="mono">BLOCK</span>.</div>
            </div>

            <div class="card stack">
              <span class="label">Remembered Choices (Project + Destination + Category)</span>
              <div id="rememberedRulesList" class="stack" style="gap:6px;"></div>
            </div>
          </div>

          <div class="card stack">
            <div class="row between">
              <div class="row">
                <span class="label">Hash-Chained Activity Ledger</span>
                <span class="pill local" id="trustChainBadge">Checking...</span>
              </div>
              <div class="row">
                <select class="input" id="auditActionFilter" name="audit_action" aria-label="Filter Activity Ledger by action" style="width:auto;">
                  <option value="">All actions</option>
                  <option value="blocked">blocked</option>
                  <option value="save_blocked">save_blocked</option>
                  <option value="checkpoint_blocked">checkpoint_blocked</option>
                  <option value="checkpoint">checkpoint</option>
                  <option value="checkpoint_conflict">checkpoint_conflict</option>
                  <option value="memory_save">memory_save</option>
                  <option value="memory_quarantined">memory_quarantined</option>
                  <option value="memory_purge">memory_purge</option>
                  <option value="sent">sent</option>
                  <option value="sent_redacted">sent_redacted</option>
                  <option value="response_flagged">response_flagged</option>
                </select>
                <button type="button" class="btn sm" id="refreshAuditBtn">Verify &amp; refresh</button>
              </div>
            </div>
            <div style="overflow-x:auto;">
              <table>
                <thead><tr><th>Seq</th><th>Time (UTC)</th><th>Dest</th><th>Action</th><th>Tier</th><th>Decision / Details</th><th>Hash</th></tr></thead>
                <tbody id="trustAuditBody"></tbody>
              </table>
            </div>
          </div>
        </section>
      </main>

      <!-- Collapsed Right Payload & Policy Inspector Drawer -->
      <aside class="inspector hidden" id="inspectorDrawer">
        <div class="row between" style="border-bottom:1px solid var(--border-subtle);padding-bottom:10px;">
          <div>
            <strong>Payload &amp; Policy Inspector</strong>
            <div class="muted">Exact text evaluated by Tuck Shield</div>
          </div>
          <button type="button" class="btn sm" id="closeInspectorBtn">Close</button>
        </div>

        <div class="stack" style="gap:6px;">
          <div class="row between"><span class="label">Outgoing payload</span><span class="muted" id="inspectorStatus">Idle</span></div>
          <pre class="code" id="inspectorPayload">Send a message to inspect the exact policy-checked payload.</pre>
        </div>

        <div class="stack" style="gap:6px;">
          <span class="label">Detections</span>
          <div id="inspectorDetections" class="stack" style="gap:4px;">
            <div class="muted">None yet.</div>
          </div>
        </div>

        <div class="stack" style="gap:6px;">
          <div class="row between"><span class="label">Recent safety log</span><span class="muted" id="inspectorChainBadge">n/a</span></div>
          <div id="inspectorAuditList" class="stack" style="gap:4px;"></div>
          <div class="muted">Raw blocked secrets are never persisted or shown in logs.</div>
        </div>
      </aside>
    </div>
  </div>

  <dialog id="onboardingDialog" class="ob-dialog" aria-labelledby="obTitle">
    <div class="row between" style="margin-bottom:10px;">
      <div class="ob-steps" id="obStepPills" aria-label="Setup steps" style="margin-bottom:0;">
        <span class="ob-step-pill" data-ob-pill="welcome">1. Welcome</span>
        <span class="ob-step-pill" data-ob-pill="mode">2. Start mode</span>
        <span class="ob-step-pill" data-ob-pill="project">3. First project</span>
      </div>
      <button type="button" class="btn sm" id="obSkipBtn">Skip for now</button>
    </div>

    <!-- Step 1: Welcome -->
    <div id="obStep-welcome" class="stack" style="gap:12px;">
      <h2 id="obTitle" style="margin:0;font-size:20px;">Welcome to Open Tuck</h2>
      <p style="margin:0;color:var(--text-primary);font-size:14px;">
        Open Tuck keeps project context and task handoffs organised across supported AI assistants, with local policy checks.
      </p>
      <div class="boundary-note">
        <strong>What is local and what is not covered:</strong> Your projects, memories, checkpoints, and activity ledger stay locally in SQLite on this computer by default. Connected AI hosts decide when to call Open Tuck tools. Direct pastes or uploads into external AI web apps outside Open Tuck are not covered.
      </div>
      <div class="row between" style="margin-top:4px;">
        <button type="button" class="btn" id="obExploreDemoBtn">Explore a safe demo</button>
        <button type="button" class="btn primary" id="obStartSetupBtn">Set up Open Tuck</button>
      </div>
    </div>

    <!-- Step 2: Choose how to start -->
    <div id="obStep-mode" class="stack hidden" style="gap:12px;">
      <h2 style="margin:0;font-size:19px;">Choose how to start</h2>
      <p class="muted" style="margin:0;">You do not need an API key, account, or payment to create a project, save memories, checkpoint, resume, or inspect evidence.</p>
      <div class="ob-grid">
        <button type="button" class="ob-choice active" data-ob-mode="sandbox">
          <span class="pill local" style="align-self:flex-start;">Recommended</span>
          <strong>Try offline (Policy Sandbox)</strong>
          <span class="muted">Zero API key, zero network call, zero cost. Best way to complete your first task safely.</span>
        </button>
        <button type="button" class="ob-choice" data-ob-mode="local">
          <span class="pill" style="align-self:flex-start;">On-device / Self-hosted</span>
          <strong>Connect a local model</strong>
          <span class="muted">Ollama, LM Studio, or vLLM. Only loopback URLs stay on this device; remote URLs are external destinations.</span>
        </button>
        <button type="button" class="ob-choice" data-ob-mode="cloud">
          <span class="pill cloud" style="align-self:flex-start;">API billing</span>
          <strong>Connect a cloud API</strong>
          <span class="muted">OpenAI, Gemini, or Anthropic API keys are separate from consumer ChatGPT, Gemini, or Claude subscriptions.</span>
        </button>
      </div>
      <div class="row between" style="margin-top:4px;">
        <button type="button" class="btn" id="obBackToWelcomeBtn">Back</button>
        <button type="button" class="btn primary" id="obContinueModeBtn">Continue</button>
      </div>
    </div>

    <!-- Step 3: Create first Project -->
    <div id="obStep-project" class="stack hidden" style="gap:12px;">
      <h2 style="margin:0;font-size:19px;">Create your first Project</h2>
      <p class="muted" style="margin:0;">Each Project is a separate context boundary so notes from one client or task never mix into another.</p>
      <div class="stack" style="gap:8px;">
        <label class="label" for="obProjectName">Project name</label>
        <input class="input" id="obProjectName" placeholder="For example: Website Launch or Client A" />
        <label class="label" for="obProjectDesc">Short description (optional)</label>
        <input class="input" id="obProjectDesc" placeholder="What work belongs in this project?" />
      </div>
      <div class="boundary-note" id="obProjectError" style="border-color:var(--err);color:var(--err);" hidden></div>
      <div class="row between" style="margin-top:4px;">
        <button type="button" class="btn" id="obBackToModeBtn">Back</button>
        <div class="row">
          <button type="button" class="btn" id="obUseSampleBtn">Use sample project</button>
          <button type="button" class="btn primary" id="obCreateProjectBtn">Create &amp; start checklist</button>
        </div>
      </div>
    </div>
  </dialog>

  <div id="toastBar" class="toast-bar hidden" role="status" aria-live="polite"></div>

  <script>
    const state = {
      scopeId: "",
      scopes: [],
      providers: [],
      mcpClients: [],
      tasks: [],
      files: [],
      attachedFileIds: [],
      activeView: "chat",
      editingMemoryId: null,
      taskVersion: 0,
      latestPacket: null,
      inspectorOpen: false,
      onboarding: {
        completed: false,
        dismissed: false,
        mode: "sandbox",
        step: "welcome",
        created_scope_id: null,
        checklist: {
          saved_memory: false,
          recalled_memory: false,
          checkpointed: false,
          resumed: false,
          viewed_ledger: false,
          viewed_report: false
        }
      }
    };

    const $ = id => document.getElementById(id);

    function el(tag, attrs, text) {
      const node = document.createElement(tag);
      if (attrs) {
        for (const [k, v] of Object.entries(attrs)) {
          if (k === "class") node.className = v;
          else if (k === "style") node.style.cssText = v;
          else node.setAttribute(k, String(v));
        }
      }
      if (text !== undefined) node.textContent = text;
      return node;
    }

    function clear(node) {
      while (node.firstChild) node.removeChild(node.firstChild);
    }

    let toastTimer = null;
    function showToast(message) {
      const bar = $("toastBar");
      bar.textContent = message;
      bar.classList.remove("hidden");
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => bar.classList.add("hidden"), 3500);
    }

    function setFlow(label, mode) {
      $("flowText").textContent = label;
      const pill = $("flowPill");
      const dot = $("flowDot");
      pill.className = "pill " + (mode === "err" ? "block" : mode === "warn" ? "cloud" : "local");
      dot.className = "dot" + (mode === "err" ? " err" : mode === "warn" ? " warn" : "");
    }

    async function api(url, opts) {
      try {
        const res = await fetch(url, {
          headers: { "content-type": "application/json" },
          ...opts
        });
        const text = await res.text();
        let data = {};
        try {
          data = text ? JSON.parse(text) : {};
        } catch {
          data = { error: text.slice(0, 200) || ("HTTP " + res.status) };
        }
        return { ok: res.ok, status: res.status, data };
      } catch (err) {
        return { ok: false, status: 0, data: { error: (err && err.message) || "Network error" } };
      }
    }

    function setView(name) {
      state.activeView = name;
      document.querySelectorAll(".nav-btn").forEach(btn => {
        btn.classList.toggle("active", btn.getAttribute("data-view") === name);
      });
      ["chat", "memory", "continuity", "providers", "trust"].forEach(v => {
        $("view-" + v).classList.toggle("hidden", v !== name);
      });
      if (name === "memory") { loadMemoriesFull(); loadProjectFiles(); }
      if (name === "continuity") { loadTasks(); }
      if (name === "providers") { loadProviders(); }
      if (name === "trust") { loadPolicies(); loadTrustLedger(); }
    }

    function setInspector(open) {
      state.inspectorOpen = open;
      $("inspectorDrawer").classList.toggle("hidden", !open);
      $("workspaceGrid").classList.toggle("with-inspector", open);
      $("toggleInspectorBtn").textContent = open ? "Hide details" : "See what gets sent";
      if (open && state.scopeId) refreshInspectorAudit();
    }

    function selectedProvider() {
      const id = $("destSelect").value;
      return state.providers.find(p => p.id === id) || state.providers[0] || null;
    }

    function updateDestinationBadge() {
      const p = selectedProvider();
      if (!p) return;
      const isCloud = p.destination_type === "cloud";
      $("destBadge").className = "pill " + (isCloud ? "cloud" : "local");
      $("destDot").className = "dot" + (isCloud ? " warn" : "");
      if (p.id === "sandbox") {
        $("destBadgeText").textContent = "On device · Policy Sandbox (dry-run)";
      } else if (isCloud) {
        $("destBadgeText").textContent = "External Cloud · Leaves this device · " + p.label;
      } else {
        $("destBadgeText").textContent = "Local loopback · " + p.label;
      }
    }

    function addBubble(text, who) {
      $("emptyState").classList.add("hidden");
      $("messagesArea").appendChild(el("div", { class: "msg " + who }, text));
    }

    async function loadHealth() {
      const { ok, data } = await api("/api/health");
      if (!ok) return;
      $("sidebarChainStatus").textContent = data.chain_valid
        ? "Verified (" + data.total_events + ")"
        : "Chain broken";
      $("sidebarChainStatus").style.color = data.chain_valid ? "var(--trust-local)" : "var(--trust-block)";
    }

    async function loadScopes() {
      const { ok, data } = await api("/api/scopes");
      if (!ok) return;
      state.scopes = data.scopes || [];
      if (!state.scopeId && state.scopes.length) state.scopeId = state.scopes[0].id;
      if (state.scopeId && !state.scopes.some(s => s.id === state.scopeId) && state.scopes.length) {
        state.scopeId = state.scopes[0].id;
      }

      const list = $("scopesList");
      clear(list);
      state.scopes.forEach(scope => {
        const btn = el("button", {
          type: "button",
          class: "scope-btn" + (scope.id === state.scopeId ? " active" : "")
        });
        const top = el("div", { class: "row between" });
        top.appendChild(el("strong", { style: "font-size:13px;" }, scope.name || scope.id));
        top.appendChild(el("span", { class: "muted mono" }, scope.memory_count + "m · " + scope.task_count + "t"));
        btn.appendChild(top);
        btn.appendChild(el("div", { class: "muted mono", style: "font-size:11px;" }, scope.id));
        btn.addEventListener("click", () => selectScope(scope.id));
        list.appendChild(btn);
      });

      const active = state.scopes.find(s => s.id === state.scopeId);
      if (active) {
        $("activeScopeTitle").textContent = active.name || active.id;
        $("activeScopeDesc").textContent = active.description || "Isolated project scope (" + active.id + ").";
        $("memoryScopeName").textContent = active.name || active.id;
        $("policyScopeLabel").textContent = active.name || active.id;
        $("projectInstructionsInput").value = active.instructions || "";
        $("navMemoryCount").textContent = String(active.memory_count || 0);
        $("navTaskCount").textContent = String(active.task_count || 0);
        $("openReportLink").setAttribute("href", "/api/report?scope_id=" + encodeURIComponent(active.id));
      }
    }

    async function selectScope(scopeId) {
      state.scopeId = scopeId;
      state.taskVersion = 0;
      state.latestPacket = null;
      state.attachedFileIds = [];
      $("attachedFilesLabel").textContent = "";
      $("safetyCard").classList.add("hidden");
      await loadScopes();
      await loadTasks();
      await loadMessages();
      if (state.activeView === "memory") { await loadMemoriesFull(); await loadProjectFiles(); }
      if (state.activeView === "trust") { await loadPolicies(); await loadTrustLedger(); }
      if (state.inspectorOpen) await refreshInspectorAudit();
    }

    async function loadProviders() {
      const { ok, data } = await api("/api/providers");
      if (!ok) return;
      state.providers = data.providers || [];
      state.mcpClients = data.mcp_clients || [];
      $("secretStorageNote").textContent = data.secret_storage_note || "";

      const prevSel = $("destSelect").value;
      const sel = $("destSelect");
      clear(sel);
      state.providers.forEach(p => {
        const label = p.id === "sandbox"
          ? "Sandbox · Dry-run (No external call)"
          : p.label + (p.configured ? " (" + p.model + ")" : " (needs key)");
        sel.appendChild(el("option", { value: p.id }, label));
      });
      if (prevSel && state.providers.some(p => p.id === prevSel)) sel.value = prevSel;
      else sel.value = "sandbox";
      updateDestinationBadge();

      const pList = $("providersList");
      clear(pList);
      state.providers.forEach(p => {
        const card = el("div", { class: "card stack" });
        const head = el("div", { class: "row between" });
        head.appendChild(el("strong", {}, p.label));
        const badgeClass = p.id === "sandbox" ? "local" : p.destination_type === "cloud" ? "cloud" : "local";
        head.appendChild(el("span", { class: "pill " + badgeClass },
          p.id === "sandbox" ? "Dry-run" : p.destination_type === "cloud" ? "External" : "Loopback"
        ));
        card.appendChild(head);
        card.appendChild(el("div", { class: "muted" }, p.description));

        const statusRow = el("div", { class: "row muted" });
        statusRow.appendChild(el("span", {}, "Key: " + (p.key_source === "none" ? (p.requires_api_key ? "Not set" : "Not required") : p.key_source + " " + (p.key_hint || ""))));
        statusRow.appendChild(el("span", {}, "· Privacy: " + p.privacy_passport.verification_status));
        card.appendChild(statusRow);

        const urlInput = el("input", {
          id: "provider-url-" + p.id,
          name: "base_url",
          "aria-label": p.label + " base URL",
          class: "input mono",
          value: p.base_url,
          placeholder: "Base URL"
        });
        const modelInput = el("input", {
          id: "provider-model-" + p.id,
          name: "model",
          "aria-label": p.label + " model name",
          class: "input mono",
          value: p.model,
          placeholder: "Model name"
        });
        let keyInput = null;
        if (p.id !== "sandbox") {
          const pForm = el("form", { class: "stack", autocomplete: "off", style: "gap:6px;" });
          pForm.addEventListener("submit", ev => ev.preventDefault());
          pForm.appendChild(el("div", { class: "label" }, "Endpoint & Model"));
          pForm.appendChild(urlInput);
          pForm.appendChild(modelInput);
          keyInput = el("input", {
            id: "provider-key-" + p.id,
            name: "api_key",
            "aria-label": p.label + " API key",
            autocomplete: "new-password",
            class: "input mono",
            type: "password",
            placeholder: p.requires_api_key ? "Optional: save API key locally (AES-256-GCM)" : "Optional Bearer token"
          });
          pForm.appendChild(keyInput);
          card.appendChild(pForm);
        }

        const testOut = el("div", { class: "muted" }, p.privacy_passport.data_residency + ". " + p.privacy_passport.note);
        const actions = el("div", { class: "row between" });
        const leftActs = el("div", { class: "row" });
        const testBtn = el("button", { type: "button", class: "btn sm" }, "Test connection");
        testBtn.addEventListener("click", async () => {
          testOut.textContent = "Testing connection…";
          const res = await api("/api/providers/" + encodeURIComponent(p.id) + "/test", { method: "POST" });
          testOut.textContent = (res.data.message || "Test finished") + " (" + (res.data.latency_ms ?? 0) + " ms)";
          testOut.style.color = res.data.reachable ? "var(--trust-local)" : "var(--trust-cloud)";
        });
        leftActs.appendChild(testBtn);
        if (p.key_source === "local_encrypted") {
          const rmKey = el("button", { type: "button", class: "btn danger sm" }, "Remove key");
          rmKey.addEventListener("click", async () => {
            await api("/api/providers/" + encodeURIComponent(p.id) + "/key", { method: "DELETE" });
            showToast("Local key removed for " + p.label);
            loadProviders();
          });
          leftActs.appendChild(rmKey);
        }
        actions.appendChild(leftActs);

        if (p.id !== "sandbox") {
          const saveBtn = el("button", { type: "button", class: "btn primary sm" }, "Save");
          saveBtn.addEventListener("click", async () => {
            const payload = {
              base_url: urlInput.value.trim(),
              model: modelInput.value.trim(),
              enabled: true
            };
            if (keyInput && keyInput.value.trim()) payload.api_key = keyInput.value.trim();
            const res = await api("/api/providers/" + encodeURIComponent(p.id), {
              method: "PUT",
              body: JSON.stringify(payload)
            });
            if (!res.ok) {
              testOut.textContent = res.data.error || "Could not save provider.";
              testOut.style.color = "var(--trust-block)";
              return;
            }
            showToast("Saved " + p.label);
            loadProviders();
          });
          actions.appendChild(saveBtn);
        }
        card.appendChild(actions);
        card.appendChild(testOut);
        pList.appendChild(card);
      });

      const mList = $("mcpClientsList");
      clear(mList);
      mList.appendChild(
        el(
          "div",
          { class: "boundary-note" },
          "Important: Connecting an AI host over MCP is separate from adding a model API key above. Adding an API key does not connect a consumer ChatGPT, Gemini, or Claude web app."
        )
      );
      state.mcpClients.forEach(c => {
        const card = el("div", { class: "card stack" });
        const head = el("div", { class: "row between" });
        head.appendChild(el("strong", {}, c.name));
        head.appendChild(el("span", { class: "pill indigo" }, c.integration_class + " (" + (c.transport || "stdio") + ")"));
        card.appendChild(head);
        card.appendChild(el("div", { class: "muted" }, c.verification_status || c.status));
        if (c.platform_paths) {
          const pBox = el("div", { class: "small mono stack", style: "gap:2px;line-height:1.5;" });
          pBox.appendChild(el("div", {}, "macOS: " + c.platform_paths.macos));
          pBox.appendChild(el("div", {}, "Windows: " + c.platform_paths.windows));
          pBox.appendChild(el("div", {}, "Linux: " + c.platform_paths.linux));
          card.appendChild(pBox);
        }
        card.appendChild(el("pre", { class: "code" }, c.config_json));
        if (c.troubleshooting) {
          card.appendChild(el("div", { class: "small" }, "Troubleshooting: " + c.troubleshooting));
        }
        card.appendChild(el("div", { class: "muted" }, c.note));
        const btnRow = el("div", { class: "row" });
        const copyBtn = el("button", { type: "button", class: "btn sm" }, "Copy config JSON");
        copyBtn.addEventListener("click", () => {
          navigator.clipboard?.writeText(c.config_json);
          showToast("Copied MCP config for " + c.name);
        });
        const checkBtn = el("button", { type: "button", class: "btn sm" }, "Check MCP readiness");
        const checkOut = el("div", { class: "small mono hidden" });
        checkBtn.addEventListener("click", async () => {
          const res = await api("/api/mcp/selftest", { method: "POST" });
          checkOut.classList.remove("hidden");
          if (res.ok && res.data) {
            checkOut.style.color = res.data.entrypoint_exists ? "var(--ok)" : "var(--warn)";
            checkOut.textContent = res.data.message;
          } else {
            checkOut.style.color = "var(--err)";
            checkOut.textContent = (res.data && res.data.error) || "Check failed.";
          }
        });
        btnRow.appendChild(copyBtn);
        btnRow.appendChild(checkBtn);
        card.appendChild(btnRow);
        card.appendChild(checkOut);
        mList.appendChild(card);
      });
    }

    async function loadMemoriesFull() {
      if (!state.scopeId) return;
      const status = $("memoryStatusFilter").value;
      const q = $("memorySearchInput").value.trim();
      const { ok, data } = await api(
        "/api/memories?scope_id=" + encodeURIComponent(state.scopeId) +
        "&status=" + encodeURIComponent(status) +
        "&query=" + encodeURIComponent(q)
      );
      if (!ok) return;
      const list = $("memoryFullList");
      clear(list);
      const memories = data.memories || [];
      if (!memories.length) {
        list.appendChild(el("div", { class: "muted" }, "No memories match this filter in " + state.scopeId + "."));
        return;
      }
      memories.forEach(m => {
        const item = el("div", { class: "list-item" });
        const head = el("div", { class: "row between" });
        const titleWrap = el("div", { class: "row" });
        titleWrap.appendChild(el("strong", {}, m.title));
        titleWrap.appendChild(el("span", { class: "pill " + (m.status === "quarantined" ? "block" : "local") }, m.status));
        head.appendChild(titleWrap);
        head.appendChild(el("span", { class: "muted mono" }, m.source + " · " + m.content_hash.slice(0, 8)));
        item.appendChild(head);
        item.appendChild(el("div", { style: "white-space:pre-wrap;font-size:13px;" }, m.content));

        const acts = el("div", { class: "row" });
        const editBtn = el("button", { type: "button", class: "btn sm" }, "Edit");
        editBtn.addEventListener("click", () => {
          state.editingMemoryId = m.id;
          $("memoryFormTitle").textContent = "Edit Memory";
          $("memTitleInput").value = m.title;
          $("memContentInput").value = m.content;
          $("memSourceInput").value = m.source;
          $("memCancelEditBtn").classList.remove("hidden");
          $("memSaveBtn").textContent = "Update memory";
        });
        acts.appendChild(editBtn);

        if (m.status === "quarantined") {
          const approveBtn = el("button", { type: "button", class: "btn sm primary" }, "Approve to active");
          approveBtn.addEventListener("click", async () => {
            await api("/api/memories/" + encodeURIComponent(m.id) + "/status", {
              method: "POST",
              body: JSON.stringify({ scope_id: state.scopeId, status: "active" })
            });
            showToast("Memory moved to active.");
            loadMemoriesFull(); loadScopes();
          });
          acts.appendChild(approveBtn);
        }

        const delBtn = el("button", { type: "button", class: "btn danger sm" }, "Delete (dashboard only)");
        delBtn.addEventListener("click", async () => {
          if (!window.confirm("Permanently delete memory '" + m.title + "' from " + state.scopeId + "?")) return;
          await api("/api/memories/" + encodeURIComponent(m.id) + "?scope_id=" + encodeURIComponent(state.scopeId), {
            method: "DELETE"
          });
          showToast("Memory deleted from project.");
          loadMemoriesFull(); loadScopes(); loadHealth();
        });
        acts.appendChild(delBtn);
        item.appendChild(acts);
        list.appendChild(item);
      });
    }

    async function loadProjectFiles() {
      if (!state.scopeId) return;
      const { ok, data } = await api("/api/files?scope_id=" + encodeURIComponent(state.scopeId));
      if (!ok) return;
      state.files = data.files || [];
      const list = $("projectFilesList");
      clear(list);
      if (!state.files.length) {
        list.appendChild(el("div", { class: "muted" }, "No text/code artifacts stored in this project yet."));
        return;
      }
      state.files.forEach(f => {
        const item = el("div", { class: "list-item" });
        const head = el("div", { class: "row between" });
        head.appendChild(el("strong", {}, f.name));
        head.appendChild(el("span", { class: "pill " + (f.status === "quarantined" ? "block" : "local") }, f.status + " · " + f.size_bytes + " B"));
        item.appendChild(head);
        item.appendChild(el("pre", { class: "code", style: "max-height:100px;" }, f.content.slice(0, 400)));
        const acts = el("div", { class: "row" });
        const attachBtn = el("button", { type: "button", class: "btn sm" },
          state.attachedFileIds.includes(f.id) ? "Detach from chat" : "Attach to chat"
        );
        attachBtn.addEventListener("click", () => {
          if (state.attachedFileIds.includes(f.id)) {
            state.attachedFileIds = state.attachedFileIds.filter(id => id !== f.id);
          } else {
            state.attachedFileIds.push(f.id);
          }
          $("attachedFilesLabel").textContent = state.attachedFileIds.length
            ? state.attachedFileIds.length + " file(s) attached"
            : "";
          loadProjectFiles();
        });
        acts.appendChild(attachBtn);
        const delBtn = el("button", { type: "button", class: "btn danger sm" }, "Delete");
        delBtn.addEventListener("click", async () => {
          await api("/api/files/" + encodeURIComponent(f.id) + "?scope_id=" + encodeURIComponent(state.scopeId), {
            method: "DELETE"
          });
          state.attachedFileIds = state.attachedFileIds.filter(id => id !== f.id);
          loadProjectFiles();
        });
        acts.appendChild(delBtn);
        item.appendChild(acts);
        list.appendChild(item);
      });
    }

    async function loadTasks() {
      if (!state.scopeId) return;
      const { ok, data } = await api("/api/tasks?scope_id=" + encodeURIComponent(state.scopeId));
      if (!ok) return;
      state.tasks = data.tasks || [];

      const taskSel = $("attachTaskSelect");
      const prevTask = taskSel.value;
      clear(taskSel);
      taskSel.appendChild(el("option", { value: "" }, "No checkpoint attached"));
      state.tasks.forEach(t => {
        taskSel.appendChild(el("option", { value: t.task_id }, "Checkpoint: " + t.task_id + " (v" + t.latest_version + ")"));
      });
      if (prevTask && state.tasks.some(t => t.task_id === prevTask)) taskSel.value = prevTask;

      const list = $("tasksList");
      clear(list);
      if (!state.tasks.length) {
        list.appendChild(el("div", { class: "muted" }, "No checkpoints saved in this project yet."));
        return;
      }
      state.tasks.forEach(t => {
        const item = el("div", { class: "list-item" });
        const head = el("div", { class: "row between" });
        head.appendChild(el("strong", {}, t.task_id + " · v" + t.latest_version));
        head.appendChild(el("span", { class: "pill " + (t.lease && t.lease.active ? "cloud" : "local") },
          t.lease && t.lease.active ? "Lease: " + t.lease.active_client : "Lease open"
        ));
        item.appendChild(head);
        item.appendChild(el("div", { style: "font-size:13px;" }, t.goal));
        if (t.open_steps.length) {
          item.appendChild(el("div", { class: "muted" }, "Open: " + t.open_steps.join(" · ")));
        }
        const acts = el("div", { class: "row" });
        const loadBtn = el("button", { type: "button", class: "btn sm" }, "Open & inspect");
        loadBtn.addEventListener("click", () => {
          $("cpTaskIdInput").value = t.task_id;
          resumeTask(t.task_id);
        });
        acts.appendChild(loadBtn);
        item.appendChild(acts);
        list.appendChild(item);
      });
    }

    async function resumeTask(taskId) {
      if (!state.scopeId || !taskId) return;
      const { ok, data } = await api("/api/tasks/" + encodeURIComponent(taskId) + "/versions?scope_id=" + encodeURIComponent(state.scopeId));
      if (!ok || !data.versions.length) {
        state.taskVersion = 0;
        state.latestPacket = null;
        $("cpVersionPill").textContent = "New (v0 → v1)";
        $("cpStatusMsg").textContent = "No checkpoint found yet for " + taskId + ".";
        return;
      }
      const latest = data.versions[0];
      state.taskVersion = latest.version;
      state.latestPacket = latest;
      $("cpVersionPill").textContent = "v" + latest.version + " loaded";
      $("cpGoalInput").value = latest.goal;
      $("cpLastCompletedInput").value = latest.last_completed || "";
      $("cpDecisionsInput").value = (latest.locked_decisions || []).join("\\n");
      $("cpOpenStepsInput").value = (latest.open_steps || []).join("\\n");
      $("cpArtifactsInput").value = (latest.artifacts || []).join(", ");
      $("cpVerificationInput").value = latest.verification || "";
      $("cpStatusMsg").textContent = "Resumed v" + latest.version + (data.lease ? " · lease held by " + data.lease.active_client : "");

      const hist = $("versionHistoryList");
      clear(hist);
      data.versions.forEach(v => {
        const box = el("div", { class: "list-item" });
        const head = el("div", { class: "row between" });
        head.appendChild(el("strong", { class: "mono" }, "v" + v.version + " · " + v.created_at));
        if (v.packet_hash) head.appendChild(el("span", { class: "muted mono" }, "sha256:" + v.packet_hash.slice(0, 12)));
        box.appendChild(head);
        box.appendChild(el("div", {}, v.goal));
        if (v.last_completed) box.appendChild(el("div", { class: "muted" }, "Done: " + v.last_completed));
        if (v.open_steps.length) box.appendChild(el("div", { class: "muted" }, "Open: " + v.open_steps.join(" · ")));
        if (v.verification) box.appendChild(el("div", { class: "muted" }, "Verification: " + v.verification));
        hist.appendChild(box);
      });
      await loadCollab(taskId);
    }

    async function loadPolicies() {
      if (!state.scopeId) return;
      const { ok, data } = await api("/api/policies?scope_id=" + encodeURIComponent(state.scopeId));
      if (!ok) return;
      const tbody = $("policyMatrixBody");
      clear(tbody);
      const cats = data.categories || [];
      const actions = data.actions || ["ALLOW", "ASK", "REDACT", "BLOCK"];
      const pol = data.policies || { local: {}, cloud: {}, remembered: [] };

      cats.forEach(cat => {
        const tr = el("tr");
        tr.appendChild(el("td", { class: "mono" }, cat));
        ["local", "cloud"].forEach(dt => {
          const td = el("td");
          const sel = el("select", { class: "input sm", style: "padding:4px 6px;font-size:12px;" });
          actions.forEach(act => sel.appendChild(el("option", { value: act }, act)));
          sel.value = (pol[dt] && pol[dt][cat]) || "ASK";
          if (dt === "cloud" && cat === "api_keys_secrets") sel.disabled = true;
          sel.addEventListener("change", async () => {
            const res = await api("/api/policies", {
              method: "PATCH",
              body: JSON.stringify({ scope_id: state.scopeId, destination_type: dt, category: cat, action: sel.value })
            });
            if (!res.ok) {
              showToast(res.data.error || "Could not update policy.");
              loadPolicies();
              return;
            }
            showToast("Updated " + dt + " policy for " + cat);
            loadHealth();
          });
          td.appendChild(sel);
          tr.appendChild(td);
        });
        tbody.appendChild(tr);
      });

      const rList = $("rememberedRulesList");
      clear(rList);
      const rules = pol.remembered || [];
      if (!rules.length) {
        rList.appendChild(el("div", { class: "muted" }, "No remembered exceptions saved for this project."));
      } else {
        rules.forEach(r => {
          const item = el("div", { class: "list-item row between", style: "flex-direction:row;align-items:center;" });
          item.appendChild(el("div", { class: "mono" }, r.destination_id + " · " + r.category + " → " + r.action));
          const rev = el("button", { type: "button", class: "btn danger sm" }, "Revoke");
          rev.addEventListener("click", async () => {
            await api(
              "/api/policies/remember?scope_id=" + encodeURIComponent(state.scopeId) +
              "&destination_id=" + encodeURIComponent(r.destination_id) +
              "&category=" + encodeURIComponent(r.category),
              { method: "DELETE" }
            );
            showToast("Remembered rule revoked.");
            loadPolicies();
          });
          item.appendChild(rev);
          rList.appendChild(item);
        });
      }
    }

    async function loadTrustLedger() {
      if (!state.scopeId) return;
      const action = $("auditActionFilter").value;
      const url = "/api/evidence?scope_id=" + encodeURIComponent(state.scopeId) + (action ? "&action=" + encodeURIComponent(action) : "");
      const { ok, status, data } = await api(url);
      if (!ok) {
        const badge = $("trustChainBadge");
        badge.className = "pill block";
        badge.textContent = "Ledger unavailable (HTTP " + status + ")";
        showToast(data.error || "Could not load evidence ledger.");
        return;
      }
      const badge = $("trustChainBadge");
      badge.className = "pill " + (data.chain_valid ? "local" : "block");
      badge.textContent = data.chain_valid
        ? "Hash chain verified · " + data.total_events + " events"
        : "Chain integrity check failed";

      const tbody = $("trustAuditBody");
      clear(tbody);
      (data.events || []).slice(-60).reverse().forEach(ev => {
        const tr = el("tr");
        tr.appendChild(el("td", { class: "mono" }, "#" + ev.seq));
        tr.appendChild(el("td", { class: "mono" }, ev.ts.slice(0, 19).replace("T", " ")));
        tr.appendChild(el("td", {}, ev.destination));
        tr.appendChild(el("td", { class: "mono" }, ev.action));
        tr.appendChild(el("td", { class: "muted" }, ev.jit_tier));
        tr.appendChild(el("td", { class: "mono muted" }, ev.details));
        tr.appendChild(el("td", { class: "mono muted" }, ev.row_hash.slice(0, 10) + "…"));
        tbody.appendChild(tr);
      });
    }

    async function refreshInspectorAudit() {
      if (!state.scopeId) return;
      const { ok, data } = await api("/api/evidence?scope_id=" + encodeURIComponent(state.scopeId));
      if (!ok) return;
      $("inspectorChainBadge").textContent = data.chain_valid ? "Verified (" + data.total_events + ")" : "Invalid";
      const list = $("inspectorAuditList");
      clear(list);
      (data.events || []).slice(-6).reverse().forEach(ev => {
        const row = el("div", { class: "list-item row between", style: "flex-direction:row;padding:6px 8px;" });
        row.appendChild(el("span", { class: "mono" }, "#" + ev.seq + " " + ev.action));
        row.appendChild(el("span", { class: "muted mono" }, ev.row_hash.slice(0, 8)));
        list.appendChild(row);
      });
    }

    function showSafetyCard(result, dest, promptText) {
      const card = $("safetyCard");
      const blocked = result.status === "BLOCKED";
      card.classList.remove("hidden");
      card.classList.toggle("blocked", blocked);
      const cats = (result.detections || []).map(d => d.label + " (" + d.confidence + ")").join(", ") || (result.firstCloud ? "First external cloud use in this project" : "Sensitive content");
      $("safetyBadge").className = "pill " + (blocked ? "block" : "cloud");
      $("safetyBadge").textContent = blocked ? "Hard BLOCK: Non-overridable" : "Tier 3 Review";
      $("safetyTitle").textContent = blocked ? "Blocked before leaving your device" : "Confirm before sending";
      $("safetyWhat").textContent = cats;
      $("safetyWhere").textContent = dest.label + (blocked ? " (0 bytes dispatched)" : dest.destination_type === "cloud" ? " (External Cloud: leaves device)" : " (Local loopback)");
      $("safetyHow").textContent = blocked
        ? "Remove the secret or switch to a local provider. Hard BLOCK cannot be overridden."
        : "Cancel, mask detected items and send, or send once.";
      $("safetyFootnote").textContent = blocked
        ? "Raw blocked secrets are never persisted in audit logs."
        : "Nothing has been sent yet.";

      if (result.maskedPreview && result.maskedPreview !== result.preview) {
        $("safetyDiffWrap").classList.remove("hidden");
        $("safetyDiffPre").textContent = result.maskedPreview;
      } else {
        $("safetyDiffWrap").classList.add("hidden");
      }

      const btns = $("safetyButtons");
      clear(btns);
      if (blocked) {
        const editBtn = el("button", { type: "button", class: "btn primary sm" }, "Edit message");
        editBtn.addEventListener("click", () => {
          card.classList.add("hidden");
          $("promptInput").focus();
        });
        btns.appendChild(editBtn);
      } else {
        const cancelBtn = el("button", { type: "button", class: "btn sm" }, "Cancel");
        cancelBtn.addEventListener("click", () => {
          card.classList.add("hidden");
          setFlow("Cancelled · Nothing sent", "ok");
        });
        const onceBtn = el("button", { type: "button", class: "btn sm" }, "Send once");
        onceBtn.addEventListener("click", () => sendDispatch(promptText, "send_once"));
        const maskBtn = el("button", { type: "button", class: "btn primary sm" }, "Mask & Send");
        maskBtn.addEventListener("click", () => sendDispatch(promptText, "mask_and_send"));
        btns.appendChild(cancelBtn);
        btns.appendChild(onceBtn);
        btns.appendChild(maskBtn);

        const askCats = result.askCategories || [];
        if (askCats.length === 1 && askCats[0] !== "api_keys_secrets") {
          const remBtn = el("button", { type: "button", class: "btn sm" }, "Remember " + askCats[0] + " → REDACT");
          remBtn.addEventListener("click", async () => {
            await api("/api/policies/remember", {
              method: "POST",
              body: JSON.stringify({
                scope_id: state.scopeId,
                destination_id: dest.id,
                destination_type: dest.destination_type,
                category: askCats[0],
                action: "REDACT"
              })
            });
            showToast("Saved project-scoped rule for " + dest.id + ".");
            sendDispatch(promptText, "mask_and_send");
          });
          btns.appendChild(remBtn);
        }
      }
      card.focus();
    }

    async function sendDispatch(promptText, jitDecision) {
      const dest = selectedProvider();
      if (!state.scopeId || !promptText.trim() || !dest) return;
      $("safetyCard").classList.add("hidden");
      $("autoRedactBanner").classList.add("hidden");
      setFlow("Checking policy…", "warn");

      const { ok, data } = await api("/api/dispatch", {
        method: "POST",
        body: JSON.stringify({
          scope_id: state.scopeId,
          prompt: promptText,
          destination_id: dest.id,
          destination_type: dest.destination_type,
          destination_name: dest.label,
          check_first_cloud: true,
          jit_decision: jitDecision,
          recall_query: $("useRecallCheckbox").checked ? promptText.slice(0, 60) : "",
          task_id: $("attachTaskSelect").value || "",
          file_ids: state.attachedFileIds,
          persist_message: true
        })
      });

      const detWrap = $("inspectorDetections");
      clear(detWrap);
      if (data.detections && data.detections.length) {
        data.detections.forEach(d => detWrap.appendChild(el("div", { class: "list-item mono", style: "padding:5px 8px;" }, d.category + " · " + d.label + " (" + d.confidence + ")")));
      } else {
        detWrap.appendChild(el("div", { class: "muted" }, "No sensitive patterns matched."));
      }

      if (!ok && data.status !== "BLOCKED") {
        setFlow("Dispatch error", "err");
        showToast(data.error || "Provider request failed.");
        addBubble("Error: " + (data.error || "Provider request failed."), "ai");
        loadHealth();
        return;
      }

      if (data.status === "SENT") {
        addBubble(promptText, "user");
        addBubble(String(data.response), "ai");
        if (data.responseWarnings && data.responseWarnings.length) {
          showToast("Warning: provider output triggered a safety indicator.");
        }
        $("promptInput").value = "";
        $("inspectorPayload").textContent = data.outgoing;
        if (data.jitTier === "tier_2_auto_handled") {
          $("autoRedactBanner").classList.remove("hidden");
          $("inspectorStatus").textContent = "Redacted & sent";
          setFlow("Auto-masked · Sent", "warn");
        } else {
          $("inspectorStatus").textContent = "Sent";
          setFlow("Protected & ready", "ok");
        }
      } else if (data.status === "JIT_REQUIRED") {
        $("inspectorPayload").textContent = data.preview || "(Paused before dispatch)";
        $("inspectorStatus").textContent = "Waiting for confirmation";
        setFlow("Waiting for review", "warn");
        showSafetyCard(data, dest, promptText);
      } else if (data.status === "BLOCKED") {
        $("inspectorPayload").textContent = "[BLOCKED: Zero outbound bytes sent]";
        $("inspectorStatus").textContent = "Blocked";
        setFlow("Blocked by Tuck Shield", "err");
        showSafetyCard(data, dest, promptText);
      }
      loadHealth();
      if (state.inspectorOpen) refreshInspectorAudit();
    }

    // Wire events
    document.querySelectorAll(".nav-btn").forEach(btn => {
      btn.addEventListener("click", () => setView(btn.getAttribute("data-view")));
    });
    $("destSelect").addEventListener("change", updateDestinationBadge);
    $("sendBtn").addEventListener("click", () => sendDispatch($("promptInput").value));
    $("toggleInspectorBtn").addEventListener("click", () => setInspector(!state.inspectorOpen));
    $("closeInspectorBtn").addEventListener("click", () => setInspector(false));
    $("bannerInspectBtn").addEventListener("click", () => setInspector(true));

    $("simpleModeBtn").addEventListener("click", () => {
      document.body.classList.remove("dev-mode");
      $("simpleModeBtn").classList.add("active");
      $("devModeBtn").classList.remove("active");
    });
    $("devModeBtn").addEventListener("click", () => {
      document.body.classList.add("dev-mode");
      $("devModeBtn").classList.add("active");
      $("simpleModeBtn").classList.remove("active");
    });
    $("themeToggleBtn").addEventListener("click", () => {
      const html = document.documentElement;
      const next = html.getAttribute("data-theme") === "dark" ? "light" : "dark";
      html.setAttribute("data-theme", next);
      $("themeToggleBtn").textContent = next === "dark" ? "Light mode" : "Dark mode";
    });

    // Project creation & instructions
    $("newProjectToggleBtn").addEventListener("click", () => $("newProjectForm").classList.toggle("hidden"));
    $("cancelNewProjectBtn").addEventListener("click", () => $("newProjectForm").classList.add("hidden"));
    $("createProjectBtn").addEventListener("click", async () => {
      const id = $("newScopeId").value.trim().toLowerCase();
      const name = $("newScopeName").value.trim();
      const description = $("newScopeDesc").value.trim();
      const res = await api("/api/scopes", {
        method: "POST",
        body: JSON.stringify({ id, name, description })
      });
      if (!res.ok) { showToast(res.data.error || "Could not create project."); return; }
      $("newScopeId").value = ""; $("newScopeName").value = ""; $("newScopeDesc").value = "";
      $("newProjectForm").classList.add("hidden");
      showToast("Created project " + res.data.scope.name);
      await selectScope(res.data.scope.id);
      loadHealth();
    });
    $("saveInstructionsBtn").addEventListener("click", async () => {
      if (!state.scopeId) return;
      const res = await api("/api/scopes/" + encodeURIComponent(state.scopeId), {
        method: "PATCH",
        body: JSON.stringify({ instructions: $("projectInstructionsInput").value })
      });
      if (res.ok) showToast("Project instructions saved.");
    });

    // Quick save memory from chat composer
    $("saveMemoryQuickBtn").addEventListener("click", async () => {
      const content = $("promptInput").value.trim();
      if (!content || !state.scopeId) return;
      const res = await api("/api/memories", {
        method: "POST",
        body: JSON.stringify({ scope_id: state.scopeId, title: content.slice(0, 48), content, source: "ui" })
      });
      if (!res.ok) { setFlow("Save blocked", "err"); showToast(res.data.error || "Could not save."); return; }
      $("promptInput").value = "";
      showToast(res.data.quarantined ? "Saved to quarantine for review." : "Saved to project memory.");
      loadScopes(); loadHealth();
    });

    async function fileToBase64(file) {
      const buf = new Uint8Array(await file.arrayBuffer());
      let bin = "";
      for (let i = 0; i < buf.length; i += 0x8000) {
        bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
      }
      return btoa(bin);
    }

    // Composer file attach -> extracts DOCX/PDF locally or saves plain text as project file & attaches
    $("composerFileInput").addEventListener("change", async ev => {
      const file = ev.target.files && ev.target.files[0];
      if (!file || !state.scopeId) return;
      const lower = file.name.toLowerCase();
      const isBinaryDoc = lower.endsWith(".docx") || lower.endsWith(".pdf");
      const res = isBinaryDoc
        ? await api("/api/files/extract", {
            method: "POST",
            body: JSON.stringify({
              scope_id: state.scopeId,
              name: file.name,
              mime_type: file.type || "application/octet-stream",
              content_base64: await fileToBase64(file)
            })
          })
        : await api("/api/files", {
            method: "POST",
            body: JSON.stringify({
              scope_id: state.scopeId,
              name: file.name,
              mime_type: file.type || "text/plain",
              content: await file.text()
            })
          });
      ev.target.value = "";
      if (!res.ok) { setFlow("File blocked", "err"); showToast(res.data.error || "File blocked by secret scan."); return; }
      if (!res.data.quarantined) state.attachedFileIds.push(res.data.file.id);
      $("attachedFilesLabel").textContent = state.attachedFileIds.length ? state.attachedFileIds.length + " file(s) attached" : "";
      showToast(res.data.quarantined ? "File quarantined for review." : (res.data.warning ? "Attached " + file.name + " (note: " + res.data.warning + ")" : "Attached " + file.name));
      loadHealth();
    });

    // Memory view CRUD
    $("memorySearchBtn").addEventListener("click", loadMemoriesFull);
    $("memoryStatusFilter").addEventListener("change", loadMemoriesFull);
    $("memCancelEditBtn").addEventListener("click", () => {
      state.editingMemoryId = null;
      $("memoryFormTitle").textContent = "Add Project Memory";
      $("memTitleInput").value = ""; $("memContentInput").value = "";
      $("memCancelEditBtn").classList.add("hidden");
      $("memSaveBtn").textContent = "Save memory";
    });
    $("memSaveBtn").addEventListener("click", async () => {
      const title = $("memTitleInput").value.trim();
      const content = $("memContentInput").value.trim();
      const source = $("memSourceInput").value.trim() || "ui";
      if (!title || !content || !state.scopeId) return;
      const res = state.editingMemoryId
        ? await api("/api/memories/" + encodeURIComponent(state.editingMemoryId), {
            method: "PATCH",
            body: JSON.stringify({ scope_id: state.scopeId, title, content })
          })
        : await api("/api/memories", {
            method: "POST",
            body: JSON.stringify({ scope_id: state.scopeId, title, content, source })
          });
      if (!res.ok) { $("memFormMsg").textContent = res.data.error || "Save failed."; return; }
      $("memFormMsg").textContent = res.data.quarantined ? "Saved to quarantine (injection indicator)." : "Saved cleanly.";
      state.editingMemoryId = null;
      $("memoryFormTitle").textContent = "Add Project Memory";
      $("memTitleInput").value = ""; $("memContentInput").value = "";
      $("memCancelEditBtn").classList.add("hidden");
      $("memSaveBtn").textContent = "Save memory";
      loadMemoriesFull(); loadScopes(); loadHealth();
    });

    $("projectFileInput").addEventListener("change", async ev => {
      const file = ev.target.files && ev.target.files[0];
      if (!file) return;
      const lower = file.name.toLowerCase();
      if (lower.endsWith(".docx") || lower.endsWith(".pdf")) {
        if (!state.scopeId) { ev.target.value = ""; return; }
        const res = await api("/api/files/extract", {
          method: "POST",
          body: JSON.stringify({
            scope_id: state.scopeId,
            name: file.name,
            mime_type: file.type || "application/octet-stream",
            content_base64: await fileToBase64(file)
          })
        });
        ev.target.value = "";
        if (!res.ok) {
          $("fileFormMsg").textContent = res.data.error || "Extraction or policy scan failed.";
          return;
        }
        $("fileFormMsg").textContent = res.data.quarantined
          ? "Extracted and saved to quarantine (injection indicator)."
          : (res.data.warning ? "Extracted and saved. Note: " + res.data.warning : "Extracted and saved " + file.name + ".");
        loadProjectFiles(); loadHealth();
        return;
      }
      $("fileNameInput").value = file.name;
      $("fileContentInput").value = await file.text();
      ev.target.value = "";
    });
    $("fileSaveBtn").addEventListener("click", async () => {
      const name = $("fileNameInput").value.trim();
      const content = $("fileContentInput").value;
      if (!name || !content || !state.scopeId) return;
      const res = await api("/api/files", {
        method: "POST",
        body: JSON.stringify({ scope_id: state.scopeId, name, content })
      });
      if (!res.ok) { $("fileFormMsg").textContent = res.data.error || "Blocked."; return; }
      $("fileFormMsg").textContent = res.data.quarantined ? "File saved in quarantine." : "Artifact saved.";
      $("fileNameInput").value = ""; $("fileContentInput").value = "";
      loadProjectFiles(); loadHealth();
    });

    // Continuity view
    $("cpSaveBtn").addEventListener("click", async () => {
      const taskId = $("cpTaskIdInput").value.trim();
      const owner = $("cpOwnerInput").value.trim() || "ui";
      const goal = $("cpGoalInput").value.trim();
      if (!taskId || !goal || !state.scopeId) return;
      const res = await api("/api/checkpoint", {
        method: "POST",
        body: JSON.stringify({
          scope_id: state.scopeId,
          task_id: taskId,
          owner_id: owner,
          expected_version: state.taskVersion,
          goal,
          last_completed: $("cpLastCompletedInput").value.trim(),
          locked_decisions: $("cpDecisionsInput").value.split("\\n").map(s => s.trim()).filter(Boolean),
          open_steps: $("cpOpenStepsInput").value.split("\\n").map(s => s.trim()).filter(Boolean),
          artifacts: $("cpArtifactsInput").value.split(",").map(s => s.trim()).filter(Boolean),
          verification: $("cpVerificationInput").value.trim()
        })
      });
      if (!res.ok) {
        $("cpStatusMsg").textContent = (res.status === 409 ? "Conflict (409): " : "") + (res.data.error || "Checkpoint failed.");
        return;
      }
      showToast("Saved checkpoint v" + res.data.packet.version);
      await loadTasks(); await loadScopes(); await loadHealth();
      await resumeTask(taskId);
    });
    $("cpResumeBtn").addEventListener("click", () => resumeTask($("cpTaskIdInput").value.trim()));
    $("cpReleaseLeaseBtn").addEventListener("click", async () => {
      const taskId = $("cpTaskIdInput").value.trim();
      if (!taskId || !state.scopeId) return;
      const res = await api("/api/leases/release", {
        method: "POST",
        body: JSON.stringify({ scope_id: state.scopeId, task_id: taskId })
      });
      if (res.ok) { showToast(res.data.released ? "Lease released." : "No active lease."); loadTasks(); }
    });
    $("refreshTasksBtn").addEventListener("click", loadTasks);
    $("copyHandoffMdBtn").addEventListener("click", () => {
      if (!state.latestPacket) { showToast("Resume a task first."); return; }
      const p = state.latestPacket;
      const lines = [
        "# Open Tuck Handoff Packet",
        "",
        "- **Project:** " + p.scope_id,
        "- **Task:** " + p.task_id + " (v" + p.version + ")",
        "- **Created:** " + p.created_at,
        p.packet_hash ? "- **SHA-256:** " + p.packet_hash : "",
        "",
        "## Goal",
        p.goal,
        "",
        p.last_completed ? "## Last Completed\\n" + p.last_completed + "\\n" : "",
        p.locked_decisions && p.locked_decisions.length ? "## Locked Decisions\\n" + p.locked_decisions.map(d => "- " + d).join("\\n") + "\\n" : "",
        p.open_steps && p.open_steps.length ? "## Open Steps\\n" + p.open_steps.map(s => "- [ ] " + s).join("\\n") + "\\n" : "",
        p.artifacts && p.artifacts.length ? "## Artifacts\\n" + p.artifacts.map(a => "- " + a).join("\\n") + "\\n" : "",
        p.verification ? "## Verification\\n" + p.verification + "\\n" : "",
        "> Inspect actual repository/files before continuing. This packet is an explicit snapshot, not hidden provider session state."
      ].filter(Boolean).join("\\n");
      navigator.clipboard?.writeText(lines);
      showToast("Copied Markdown handoff brief.");
    });
    $("copyHandoffBtn").addEventListener("click", () => {
      if (!state.latestPacket) { showToast("Resume a task first."); return; }
      navigator.clipboard?.writeText(JSON.stringify(state.latestPacket, null, 2));
      showToast("Copied versioned handoff packet JSON.");
    });

    let lastCollabData = null;
    function currentCollabTaskId() {
      return $("cpTaskIdInput").value.trim() || (state.latestPacket && state.latestPacket.task_id) || "task-1";
    }
    function renderCollab(data) {
      lastCollabData = data;
      const s = data.summary;
      if (s.task_spec) {
        $("collabObjectiveInput").value = s.task_spec.objective || "";
        $("collabConstraintsInput").value = (s.task_spec.constraints || []).join("\\n");
        $("collabCriteriaInput").value = (s.task_spec.acceptance_criteria || []).join("\\n");
        $("collabSpecMsg").textContent = "Saved " + s.task_spec.updated_at;
      } else {
        $("collabSpecMsg").textContent = "Linked to task '" + s.task_id + "' (not saved yet).";
      }

      const pList = $("collabProposalsList");
      clear(pList);
      if (!s.proposals.length) {
        pList.appendChild(el("div", { class: "muted" }, "No proposals recorded for this task yet."));
      } else {
        s.proposals.forEach(p => {
          const box = el("div", { class: "list-item stack", style: "gap:4px;" });
          const head = el("div", { class: "row between", style: "gap:6px;flex-wrap:wrap;" });
          head.appendChild(el("strong", {}, p.agent_name + " (" + p.role + ")"));
          head.appendChild(el("span", { class: "pill " + (p.status === "approved" ? "local" : p.status === "rejected" ? "block" : "indigo") }, p.status.toUpperCase() + " · " + p.relay_mode));
          box.appendChild(head);
          if (p.summary) box.appendChild(el("div", {}, p.summary));
          if (p.proposal && p.proposal !== p.summary) box.appendChild(el("div", { class: "muted" }, p.proposal));
          if (p.risks && p.risks.length) box.appendChild(el("div", { class: "muted" }, "Risks: " + p.risks.join("; ")));
          if (p.founder_resolution) {
            box.appendChild(el("div", { class: "muted" }, "Founder (" + p.founder_resolution.decision + "): " + p.founder_resolution.rationale));
          } else {
            const btns = el("div", { class: "row", style: "gap:6px;margin-top:4px;" });
            ["approved", "rejected", "deferred"].forEach(dec => {
              const btn = el("button", { type: "button", class: "btn sm" }, dec === "approved" ? "Approve" : dec === "rejected" ? "Reject" : "Defer");
              btn.addEventListener("click", async () => {
                const rationale = window.prompt("Founder rationale to mark this proposal as " + dec.toUpperCase() + ":", "");
                if (rationale === null) return;
                const res = await api("/api/collab/entries", {
                  method: "POST",
                  body: JSON.stringify({
                    scope_id: state.scopeId,
                    task_id: currentCollabTaskId(),
                    kind: "founder_decision",
                    decision: dec,
                    ref_id: p.id,
                    summary: p.agent_name + ": " + (p.summary || p.proposal.slice(0, 80)),
                    rationale: rationale.trim() || ("Marked " + dec + " by founder.")
                  })
                });
                if (!res.ok) { showToast(res.data.error || "Could not record decision."); return; }
                renderCollab(res.data); loadHealth();
                showToast("Recorded founder decision: " + dec);
              });
              btns.appendChild(btn);
            });
            box.appendChild(btns);
          }
          pList.appendChild(box);
        });
      }

      const dList = $("collabDisagreementsList");
      clear(dList);
      if (!s.disagreements.length) {
        dList.appendChild(el("div", { class: "muted" }, "No disagreements recorded."));
      } else {
        s.disagreements.forEach(d => {
          const box = el("div", { class: "list-item stack", style: "gap:4px;" });
          const head = el("div", { class: "row between", style: "gap:6px;flex-wrap:wrap;" });
          head.appendChild(el("strong", {}, d.topic));
          head.appendChild(el("span", { class: "pill " + (d.status === "open" ? "block" : "local") }, d.status.toUpperCase()));
          box.appendChild(head);
          box.appendChild(el("div", { class: "muted" }, (d.positions || []).join(" | ")));
          if (d.status === "open") {
            const btn = el("button", { type: "button", class: "btn sm" }, "Founder resolve");
            btn.addEventListener("click", async () => {
              const rationale = window.prompt("Founder rationale to resolve disagreement '" + d.topic + "':", "");
              if (!rationale || !rationale.trim()) return;
              const res = await api("/api/collab/entries", {
                method: "POST",
                body: JSON.stringify({
                  scope_id: state.scopeId,
                  task_id: currentCollabTaskId(),
                  kind: "founder_decision",
                  decision: "resolved_by_founder",
                  ref_id: d.id,
                  summary: "Resolved disagreement: " + d.topic,
                  rationale: rationale.trim()
                })
              });
              if (!res.ok) { showToast(res.data.error || "Could not resolve disagreement."); return; }
              renderCollab(res.data); loadHealth();
              showToast("Disagreement resolved by founder.");
            });
            box.appendChild(btn);
          } else if (d.resolution) {
            box.appendChild(el("div", { class: "muted" }, "Resolved: " + d.resolution.rationale));
          }
          dList.appendChild(box);
        });
      }

      const fdList = $("collabDecisionsList");
      clear(fdList);
      s.founder_decisions.forEach(fd => {
        fdList.appendChild(el("div", { class: "muted" }, "[FOUNDER " + fd.decision.toUpperCase() + "] " + fd.summary + (fd.rationale ? " - " + fd.rationale : "")));
      });

      const evList = $("collabEvidenceList");
      clear(evList);
      s.execution_evidence.forEach(ev => {
        evList.appendChild(
          el("div", { class: "list-item muted" },
            ev.agent_name + " (" + ev.relay_mode + "): " + ev.summary +
            (ev.pr_or_commit ? " · ref: " + ev.pr_or_commit : "") +
            (ev.tests_run ? " · tests: " + ev.tests_run : "")
          )
        );
      });

      const qNote = $("collabQuarantineNote");
      if (s.quarantined && s.quarantined.length) {
        qNote.textContent = s.quarantined.length + " relayed item(s) quarantined due to prompt-injection indicators and excluded from active brief.";
        qNote.classList.remove("hidden");
      } else {
        qNote.classList.add("hidden");
      }
    }
    async function loadCollab(taskId) {
      if (!state.scopeId) return;
      const tid = taskId || currentCollabTaskId();
      const { ok, data } = await api("/api/collab?scope_id=" + encodeURIComponent(state.scopeId) + "&task_id=" + encodeURIComponent(tid));
      if (ok) renderCollab(data);
    }
    $("collabRoleSelect").addEventListener("change", () => {
      $("collabRelayPill").textContent = $("collabRoleSelect").value === "antigravity" ? "builder_session" : "manual_relay";
    });
    $("collabLoadBtn").addEventListener("click", () => loadCollab());
    $("collabCopyBriefBtn").addEventListener("click", async () => {
      if (!state.scopeId) return;
      const { ok, data } = await api("/api/collab?scope_id=" + encodeURIComponent(state.scopeId) + "&task_id=" + encodeURIComponent(currentCollabTaskId()));
      if (!ok) { showToast("Could not build 3-agent brief."); return; }
      navigator.clipboard?.writeText(data.brief_markdown);
      showToast("Copied compact 3-agent Markdown brief.");
    });
    $("collabCopyTemplateBtn").addEventListener("click", () => {
      if (!lastCollabData || !lastCollabData.reply_template) { showToast("Refresh record first."); return; }
      navigator.clipboard?.writeText(lastCollabData.reply_template);
      showToast("Copied structured reply template.");
    });
    $("collabSaveSpecBtn").addEventListener("click", async () => {
      const objective = $("collabObjectiveInput").value.trim();
      if (!objective || !state.scopeId) { $("collabSpecMsg").textContent = "Objective is required."; return; }
      const res = await api("/api/collab/entries", {
        method: "POST",
        body: JSON.stringify({
          scope_id: state.scopeId,
          task_id: currentCollabTaskId(),
          kind: "task_spec",
          objective,
          constraints: $("collabConstraintsInput").value.split("\\n").map(s => s.trim()).filter(Boolean),
          acceptance_criteria: $("collabCriteriaInput").value.split("\\n").map(s => s.trim()).filter(Boolean)
        })
      });
      if (!res.ok) { $("collabSpecMsg").textContent = res.data.error || "Could not save task record."; return; }
      renderCollab(res.data); loadHealth();
      showToast("Saved shared task record.");
    });
    $("collabSubmitReplyBtn").addEventListener("click", async () => {
      const raw = $("collabRawReplyInput").value.trim();
      if (!raw || !state.scopeId) { $("collabReplyMsg").textContent = "Paste a reply first."; return; }
      const role = $("collabRoleSelect").value;
      const res = await api("/api/collab/entries", {
        method: "POST",
        body: JSON.stringify({
          scope_id: state.scopeId,
          task_id: currentCollabTaskId(),
          kind: "agent_response",
          role,
          agent_name: role === "chatgpt" ? "ChatGPT" : role === "gemini" ? "Gemini" : "Antigravity",
          relay_mode: role === "antigravity" ? "builder_session" : "manual_relay",
          raw_text: raw
        })
      });
      if (!res.ok) { $("collabReplyMsg").textContent = res.data.error || "Blocked or invalid reply."; return; }
      $("collabRawReplyInput").value = "";
      $("collabReplyMsg").textContent = res.data.quarantined ? "Quarantined (injection indicator)." : "Recorded as PROPOSED.";
      renderCollab(res.data); loadHealth();
      showToast(res.data.quarantined ? "Reply quarantined for review." : "Recorded agent response (proposed).");
    });
    $("collabAddDisBtn").addEventListener("click", async () => {
      const topic = $("collabDisTopicInput").value.trim();
      const positions = $("collabDisPosInput").value.split("\\n").map(s => s.trim()).filter(Boolean);
      if (!topic || !positions.length || !state.scopeId) return;
      const res = await api("/api/collab/entries", {
        method: "POST",
        body: JSON.stringify({
          scope_id: state.scopeId,
          task_id: currentCollabTaskId(),
          kind: "disagreement",
          role: "founder",
          agent_name: "Founder",
          relay_mode: "local_ui",
          topic,
          positions
        })
      });
      if (!res.ok) { showToast(res.data.error || "Could not record disagreement."); return; }
      $("collabDisTopicInput").value = "";
      $("collabDisPosInput").value = "";
      renderCollab(res.data); loadHealth();
      showToast("Disagreement recorded (OPEN).");
    });
    $("collabAddEvBtn").addEventListener("click", async () => {
      const summary = $("collabEvSummaryInput").value.trim();
      if (!summary || !state.scopeId) return;
      const res = await api("/api/collab/entries", {
        method: "POST",
        body: JSON.stringify({
          scope_id: state.scopeId,
          task_id: currentCollabTaskId(),
          kind: "execution_evidence",
          role: "antigravity",
          agent_name: "Antigravity",
          relay_mode: "builder_session",
          summary,
          pr_or_commit: $("collabEvRefInput").value.trim(),
          tests_run: $("collabEvTestsInput").value.trim()
        })
      });
      if (!res.ok) { showToast(res.data.error || "Could not record evidence."); return; }
      $("collabEvSummaryInput").value = "";
      $("collabEvRefInput").value = "";
      $("collabEvTestsInput").value = "";
      renderCollab(res.data); loadHealth();
      showToast("Execution evidence recorded.");
    });

    async function loadMessages() {
      if (!state.scopeId) return;
      const { ok, data } = await api("/api/messages?scope_id=" + encodeURIComponent(state.scopeId));
      if (!ok) return;
      const area = $("messagesArea");
      const empty = $("emptyState");
      Array.from(area.querySelectorAll(".msg")).forEach(n => n.remove());
      const msgs = data.messages || [];
      empty.classList.toggle("hidden", msgs.length > 0);
      msgs.forEach(m => {
        area.appendChild(el("div", { class: "msg " + (m.role === "user" ? "user" : "ai") }, m.content));
      });
    }

    $("clearChatBtn").addEventListener("click", async () => {
      if (!state.scopeId) return;
      if (!window.confirm("Clear saved chat history for project " + state.scopeId + "? Audit ledger events remain intact.")) return;
      const res = await api("/api/messages?scope_id=" + encodeURIComponent(state.scopeId), { method: "DELETE" });
      if (res.ok) { showToast("Chat history cleared."); loadMessages(); loadHealth(); }
    });

    $("deleteProjectBtn").addEventListener("click", async () => {
      if (!state.scopeId) return;
      if (state.scopes.length <= 1) { showToast("Cannot delete the last remaining project."); return; }
      if (!window.confirm("Permanently delete project '" + state.scopeId + "' and all its memories, files, and checkpoints? (Dashboard-only action)")) return;
      const res = await api("/api/scopes/" + encodeURIComponent(state.scopeId), { method: "DELETE" });
      if (!res.ok) { showToast(res.data.error || "Could not delete project."); return; }
      showToast("Deleted project " + state.scopeId);
      state.scopeId = "";
      await loadScopes();
      await loadTasks();
      await loadMessages();
      loadHealth();
    });

    $("promptInput").addEventListener("keydown", ev => {
      if ((ev.ctrlKey || ev.metaKey) && ev.key === "Enter") {
        ev.preventDefault();
        sendDispatch($("promptInput").value);
      }
    });

    // Trust Centre
    $("auditActionFilter").addEventListener("change", loadTrustLedger);
    $("refreshAuditBtn").addEventListener("click", () => { loadTrustLedger(); loadHealth(); });
    $("exportEvidenceBtn").addEventListener("click", async () => {
      const { ok, data } = await api("/api/evidence?scope_id=" + encodeURIComponent(state.scopeId));
      if (!ok) return;
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "opentuck-evidence-" + state.scopeId + ".json";
      a.click();
      URL.revokeObjectURL(url);
    });

    // First-run onboarding wizard & checklist
    let obSelectedMode = "sandbox";

    function slugifyProject(name) {
      const cleaned = String(name || "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 40);
      return cleaned || "my-project";
    }

    function showOnboardingStep(step) {
      ["welcome", "mode", "project"].forEach(s => {
        const panel = $("obStep-" + s);
        if (panel) panel.classList.toggle("hidden", s !== step);
        const pill = document.querySelector("[data-ob-pill='" + s + "']");
        if (pill) {
          pill.classList.toggle("active", s === step);
          const order = ["welcome", "mode", "project"];
          pill.classList.toggle("done", order.indexOf(s) < order.indexOf(step));
        }
      });
    }

    function renderOnboardingChecklist() {
      const ob = state.onboarding;
      const banner = $("onboardingChecklistBanner");
      const showBanner = ob && !ob.completed && !ob.dismissed && ob.step === "task";
      banner.classList.toggle("hidden", !showBanner);
      if (!showBanner) return;

      const items = [
        ["saved_memory", "1. Save a Memory", "memory"],
        ["recalled_memory", "2. Recall Memory", "memory"],
        ["checkpointed", "3. Save Checkpoint", "continuity"],
        ["resumed", "4. Resume Task", "continuity"],
        ["viewed_ledger", "5. Inspect Activity Ledger", "trust"],
        ["viewed_report", "6. Preview Evidence Report", "trust"]
      ];
      const grid = $("obChecklistGrid");
      clear(grid);
      let doneCount = 0;
      items.forEach(([key, label, targetView]) => {
        const done = Boolean(ob.checklist && ob.checklist[key]);
        if (done) doneCount += 1;
        const row = el("div", { class: "ob-check-item" + (done ? " done" : "") });
        row.appendChild(el("span", {}, (done ? "[Done] " : "") + label));
        const btn = el("button", { type: "button", class: "btn sm" }, "Open");
        btn.addEventListener("click", () => {
          setView(targetView);
          if (targetView === "trust") {
            loadTrustLedger();
            saveOnboarding({ checklist: { viewed_ledger: true } });
          }
        });
        row.appendChild(btn);
        grid.appendChild(row);
      });
      $("obChecklistProgress").textContent = doneCount + " of 6 completed in project " + (state.scopeId || "(select one)");
    }

    async function saveOnboarding(patch) {
      const res = await api("/api/onboarding", {
        method: "PATCH",
        body: JSON.stringify(patch)
      });
      if (res.ok && res.data && res.data.onboarding) {
        state.onboarding = res.data.onboarding;
        renderOnboardingChecklist();
      }
      return res;
    }

    async function ensureSampleDemoProject() {
      const existing = state.scopes.find(s => s.id === "sandbox-demo");
      if (existing) {
        state.scopeId = existing.id;
        return existing;
      }
      const res = await api("/api/scopes", {
        method: "POST",
        body: JSON.stringify({
          id: "sandbox-demo",
          name: "Sample Sandbox Project",
          description: "Harmless practice project created explicitly during setup."
        })
      });
      if (res.ok && res.data && res.data.scope) {
        await loadScopes();
        state.scopeId = "sandbox-demo";
        await loadTasks();
        await loadMessages();
        return res.data.scope;
      }
      return null;
    }

    async function loadOnboarding() {
      const res = await api("/api/onboarding");
      if (!res.ok || !res.data || !res.data.onboarding) return;
      state.onboarding = res.data.onboarding;
      obSelectedMode = state.onboarding.mode || "sandbox";
      renderOnboardingChecklist();
      if (!state.onboarding.completed && !state.onboarding.dismissed && state.onboarding.step !== "task") {
        showOnboardingStep(state.onboarding.step === "done" ? "welcome" : state.onboarding.step);
        const dlg = $("onboardingDialog");
        if (dlg && typeof dlg.showModal === "function" && !dlg.open) {
          dlg.showModal();
        }
      }
    }

    $("openOnboardingBtn").addEventListener("click", () => {
      showOnboardingStep(state.onboarding.step === "task" ? "welcome" : state.onboarding.step);
      $("onboardingDialog").showModal();
    });
    $("obSkipBtn").addEventListener("click", async () => {
      await saveOnboarding({ dismissed: true });
      $("onboardingDialog").close();
    });
    $("obStartSetupBtn").addEventListener("click", async () => {
      await saveOnboarding({ step: "mode", dismissed: false });
      showOnboardingStep("mode");
    });
    $("obBackToWelcomeBtn").addEventListener("click", () => showOnboardingStep("welcome"));
    $("obBackToModeBtn").addEventListener("click", () => showOnboardingStep("mode"));

    document.querySelectorAll("[data-ob-mode]").forEach(btn => {
      btn.addEventListener("click", () => {
        obSelectedMode = btn.getAttribute("data-ob-mode") || "sandbox";
        document.querySelectorAll("[data-ob-mode]").forEach(b => {
          b.classList.toggle("active", b === btn);
        });
      });
    });

    $("obContinueModeBtn").addEventListener("click", async () => {
      await saveOnboarding({ mode: obSelectedMode, step: "project" });
      showOnboardingStep("project");
    });

    $("obExploreDemoBtn").addEventListener("click", async () => {
      const demo = await ensureSampleDemoProject();
      if (!demo) {
        showToast("Could not create sample project.");
        return;
      }
      await saveOnboarding({ mode: "sandbox", step: "task", created_scope_id: "sandbox-demo", dismissed: false });
      $("onboardingDialog").close();
      showToast("Ready in offline Policy Sandbox (no API key needed).");
    });

    $("obUseSampleBtn").addEventListener("click", async () => {
      const demo = await ensureSampleDemoProject();
      if (!demo) {
        $("obProjectError").hidden = false;
        $("obProjectError").textContent = "Could not create sample project.";
        return;
      }
      await saveOnboarding({ step: "task", created_scope_id: "sandbox-demo", dismissed: false });
      $("onboardingDialog").close();
      showToast("Created harmless sample project.");
    });

    $("obCreateProjectBtn").addEventListener("click", async () => {
      const name = $("obProjectName").value.trim();
      const desc = $("obProjectDesc").value.trim();
      const errBox = $("obProjectError");
      if (!name) {
        errBox.hidden = false;
        errBox.textContent = "Please enter a plain-language project name (for example: Website Launch).";
        return;
      }
      errBox.hidden = true;
      const slug = slugifyProject(name);
      const res = await api("/api/scopes", {
        method: "POST",
        body: JSON.stringify({ id: slug, name, description: desc })
      });
      if (!res.ok) {
        errBox.hidden = false;
        errBox.textContent = (res.data && res.data.error) || "Could not create project. Try a different name.";
        return;
      }
      await loadScopes();
      state.scopeId = res.data.scope.id;
      await loadTasks();
      await loadMessages();
      await saveOnboarding({ step: "task", created_scope_id: res.data.scope.id, dismissed: false });
      $("onboardingDialog").close();
      if (obSelectedMode === "local" || obSelectedMode === "cloud") {
        setView("providers");
        showToast("Project created. Configure a provider below or stay in Policy Sandbox.");
      } else {
        showToast("Project created. Follow the first five minutes checklist above.");
      }
    });

    $("obRunSampleBtn").addEventListener("click", async () => {
      const targetScope = state.scopeId || (await ensureSampleDemoProject())?.id;
      if (!targetScope) {
        showToast("Create or select a project first.");
        return;
      }
      // Run real harmless end-to-end Sandbox steps inside the active scope.
      const mem = await api("/api/memories", {
        method: "POST",
        body: JSON.stringify({
          scope_id: targetScope,
          title: "Plain-English launch rule",
          content: "Launch checklist stays in plain English for new readers.",
          source: "ui-onboarding"
        })
      });
      const rec = await api("/api/memories?scope_id=" + encodeURIComponent(targetScope) + "&query=checklist");
      const cp = await api("/api/checkpoint", {
        method: "POST",
        body: JSON.stringify({
          scope_id: targetScope,
          task_id: "getting-started-task",
          owner_id: "ui-onboarding",
          expected_version: 0,
          goal: "Verify Open Tuck locally with zero API key",
          locked_decisions: ["Keep project notes isolated"],
          last_completed: "Saved harmless sample memory",
          open_steps: ["Preview Evidence Report"],
          verification: "Completed via offline Policy Sandbox"
        })
      });
      const resm = await api("/api/resume?scope_id=" + encodeURIComponent(targetScope) + "&task_id=getting-started-task");
      const rep = await api("/api/evidence?scope_id=" + encodeURIComponent(targetScope));
      await saveOnboarding({
        checklist: {
          saved_memory: mem.ok,
          recalled_memory: rec.ok,
          checkpointed: cp.ok,
          resumed: resm.ok,
          viewed_ledger: rep.ok,
          viewed_report: rep.ok
        }
      });
      await loadTasks();
      await loadTrustLedger();
      showToast("Completed sample workflow in " + targetScope + " (zero API key used).");
    });

    $("obResetDemoBtn").addEventListener("click", async () => {
      const res = await api("/api/onboarding/reset-demo", { method: "POST" });
      if (res.ok && res.data) {
        state.onboarding = res.data.onboarding;
        await loadScopes();
        await loadTasks();
        await loadMessages();
        renderOnboardingChecklist();
        showToast(res.data.deleted_demo ? "Sample demo data cleared. Real projects untouched." : "Setup checklist reset.");
      }
    });

    $("obFinishBtn").addEventListener("click", async () => {
      await saveOnboarding({ completed: true, step: "done" });
      showToast("Setup complete. Reopen Setup guide anytime from the top bar.");
    });

    // Bootstrap
    (async function init() {
      await loadHealth();
      await loadProviders();
      await loadScopes();
      await loadTasks();
      await loadMessages();
      await loadOnboarding();
    })();
  </script>
</body>
</html>`;
}
