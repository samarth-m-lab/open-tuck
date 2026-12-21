/**
 * Renders the self-contained, offline-ready, beginner-friendly Open Tuck v0.1
 * workspace UI served strictly on 127.0.0.1:3141.
 * Zero external CDN dependencies so it runs cleanly without internet access.
 */
export function renderWorkspaceHtml(): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Open Tuck — Your Private AI Workspace</title>
  <style>
    :root {
      --bg: #f7f7f5;
      --card: #ffffff;
      --border: #e5e5e0;
      --fg: #18181b;
      --muted: #52525b;
      --primary: #18181b;
      --primary-fg: #ffffff;
      --soft: #f0f0ec;
      --ok: #15803d;
      --ok-bg: #dcfce7;
      --warn: #b45309;
      --warn-bg: #fef3c7;
      --err: #b91c1c;
      --err-bg: #fee2e2;
      --radius: 16px;
    }
    @media (prefers-color-scheme: dark) {
      :root {
        --bg: #111113;
        --card: #1a1a1f;
        --border: #2b2b33;
        --fg: #f4f4f5;
        --muted: #a1a1aa;
        --primary: #f4f4f5;
        --primary-fg: #111113;
        --soft: #232329;
        --ok: #4ade80;
        --ok-bg: #142c1e;
        --warn: #fbbf24;
        --warn-bg: #2e2411;
        --err: #f87171;
        --err-bg: #2f1717;
      }
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: var(--bg);
      color: var(--fg);
      line-height: 1.5;
      -webkit-font-smoothing: antialiased;
    }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 12px; }
    .wrap { max-width: 1180px; margin: 0 auto; padding: 16px; display: flex; flex-direction: column; gap: 16px; }
    .card { background: var(--card); border: 1px solid var(--border); border-radius: var(--radius); }
    .row { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
    .between { justify-content: space-between; }
    .pill {
      display: inline-flex; align-items: center; gap: 6px;
      font-size: 12px; font-weight: 500; padding: 4px 10px;
      border-radius: 999px; border: 1px solid var(--border); background: var(--bg);
    }
    .dot { width: 8px; height: 8px; border-radius: 50%; background: var(--ok); display: inline-block; }
    .dot.warn { background: var(--warn); }
    .dot.err { background: var(--err); }
    button, input, textarea, select {
      font: inherit; color: var(--fg);
    }
    .btn {
      font-size: 13px; font-weight: 500; padding: 8px 14px; border-radius: 12px;
      border: 1px solid var(--border); background: var(--card); cursor: pointer;
    }
    .btn:hover { background: var(--soft); }
    .btn.primary { background: var(--primary); color: var(--primary-fg); border-color: var(--primary); }
    .btn.primary:hover { opacity: 0.9; }
    .btn.danger { color: var(--err); border-color: var(--err-bg); background: var(--err-bg); font-size: 12px; padding: 4px 10px; }
    .topbar { padding: 14px 18px; }
    .logo {
      width: 36px; height: 36px; border-radius: 12px;
      background: var(--primary); color: var(--primary-fg);
      display: flex; align-items: center; justify-content: center; font-weight: 700; flex-shrink: 0;
    }
    .steps { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
    .step { padding: 10px 14px; display: flex; align-items: center; gap: 10px; font-size: 13px; }
    .step-num {
      width: 24px; height: 24px; border-radius: 50%; flex-shrink: 0;
      background: var(--primary); color: var(--primary-fg);
      display: flex; align-items: center; justify-content: center; font-weight: 600; font-size: 12px;
    }
    .grid { display: grid; grid-template-columns: 280px 1fr; gap: 16px; align-items: start; }
    .grid.with-drawer { grid-template-columns: 260px 1fr 340px; }
    @media (max-width: 960px) {
      .steps { grid-template-columns: 1fr; }
      .grid, .grid.with-drawer { grid-template-columns: 1fr; }
    }
    .section { padding: 16px; display: flex; flex-direction: column; gap: 12px; }
    .label { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: var(--muted); }
    .muted { color: var(--muted); font-size: 12px; }
    .scope-btn {
      width: 100%; text-align: left; padding: 10px 12px; border-radius: 12px;
      border: 1px solid var(--border); background: var(--bg); cursor: pointer;
    }
    .scope-btn.active { border: 2px solid var(--primary); background: var(--card); }
    .input {
      width: 100%; padding: 9px 12px; border-radius: 12px;
      border: 1px solid var(--border); background: var(--bg); font-size: 13px;
    }
    textarea.input { resize: vertical; min-height: 78px; }
    .safety-card {
      border-radius: 16px; border: 2px solid var(--warn); background: var(--bg); overflow: hidden;
    }
    .safety-card.blocked { border-color: var(--err); }
    .safety-head { padding: 10px 14px; border-bottom: 1px solid var(--border); display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .safety-badge {
      font-size: 11px; font-weight: 700; padding: 3px 9px; border-radius: 999px;
      background: var(--warn-bg); color: var(--warn);
    }
    .safety-card.blocked .safety-badge { background: var(--err-bg); color: var(--err); }
    .safety-grid { padding: 12px 14px; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; font-size: 12px; }
    @media (max-width: 640px) { .safety-grid { grid-template-columns: 1fr; } }
    .safety-box { background: var(--card); border: 1px solid var(--border); border-radius: 12px; padding: 10px; }
    .safety-foot { padding: 10px 14px; border-top: 1px solid var(--border); background: var(--card); display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; }
    .banner {
      padding: 10px 14px; border-radius: 12px; border: 1px solid var(--border);
      background: var(--bg); font-size: 13px; display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap;
    }
    .msg { padding: 12px 14px; border-radius: 14px; border: 1px solid var(--border); background: var(--bg); font-size: 14px; white-space: pre-wrap; }
    .msg.user { background: var(--soft); }
    .list-item {
      padding: 10px 12px; border-radius: 12px; border: 1px solid var(--border);
      background: var(--bg); font-size: 12px; display: flex; justify-content: space-between; align-items: start; gap: 8px;
    }
    pre.payload {
      margin: 0; padding: 12px; border-radius: 12px; border: 1px solid var(--border);
      background: var(--bg); font-size: 12px; white-space: pre-wrap; word-break: break-word;
    }
    .hidden { display: none !important; }
    .dev-only { display: none; }
    body.dev-mode .dev-only { display: block; }
    .seg { display: inline-flex; padding: 3px; border-radius: 12px; border: 1px solid var(--border); background: var(--bg); gap: 2px; }
    .seg button { font-size: 12px; padding: 5px 10px; border: 0; border-radius: 9px; background: transparent; cursor: pointer; color: var(--muted); font-weight: 500; }
    .seg button.active { background: var(--primary); color: var(--primary-fg); }
  </style>
</head>
<body>
  <div class="wrap">
    <header class="card topbar row between">
      <div class="row">
        <div class="logo" aria-hidden="true">OT</div>
        <div>
          <div class="row">
            <strong>Open Tuck</strong>
            <span class="pill" id="flowPill"><span class="dot" id="flowDot"></span><span id="flowText">Protected &amp; ready</span></span>
          </div>
          <div class="muted">Your private AI notebook — switch AIs without copying &amp; pasting.</div>
        </div>
      </div>
      <div class="row">
        <div class="seg" role="group" aria-label="Display mode">
          <button type="button" id="simpleModeBtn" class="active">Simple view</button>
          <button type="button" id="devModeBtn">Developer details</button>
        </div>
        <button type="button" class="btn" id="toggleInspectorBtn">See what gets sent</button>
      </div>
    </header>

    <section class="steps">
      <div class="card step"><span class="step-num">1</span><div><strong>Pick a project</strong><div class="muted">Folders stay strictly separate</div></div></div>
      <div class="card step"><span class="step-num">2</span><div><strong>Chat with peace of mind</strong><div class="muted">Private info is caught before sending</div></div></div>
      <div class="card step"><span class="step-num">3</span><div><strong>Switch AI anytime</strong><div class="muted">Save your spot &amp; resume cleanly</div></div></div>
    </section>

    <div class="grid" id="mainGrid">
      <!-- Left pane: Projects + Continuity -->
      <aside style="display:flex;flex-direction:column;gap:16px;">
        <div class="card section">
          <div class="row between"><span class="label">My Projects</span><span class="muted">Private</span></div>
          <div id="scopesList" style="display:flex;flex-direction:column;gap:8px;"></div>
          <div class="muted">Your AI can only read the project you choose. Other folders stay locked out.</div>
        </div>

        <div class="card section">
          <div class="row between"><span class="label">Saved Progress</span><span class="muted" id="stepBadge">Not saved yet</span></div>
          <div class="muted">Save your spot to continue in Claude, ChatGPT, or another AI without copy-pasting.</div>
          <input class="input" id="taskIdInput" value="task-1" placeholder="Task name" />
          <input class="input" id="goalInput" value="Continue work safely" placeholder="What are you working on?" />
          <div class="row">
            <select class="input" id="clientSelect" style="flex:1;">
              <option value="claude">Claude</option>
              <option value="chatgpt">ChatGPT</option>
              <option value="gemini">Gemini</option>
              <option value="cursor">Cursor</option>
            </select>
            <button type="button" class="btn primary" id="checkpointBtn">Save spot</button>
          </div>
          <button type="button" class="btn" id="resumeBtn">Resume latest spot</button>
          <div id="continuityMsg" class="muted"></div>
          <div class="dev-only mono muted" id="continuityDev"></div>
        </div>
      </aside>

      <!-- Center pane: Calm Workspace -->
      <main class="card section">
        <div class="row between" style="border-bottom:1px solid var(--border);padding-bottom:12px;">
          <div>
            <strong id="activeScopeTitle">Loading project…</strong>
            <div class="muted" id="destSubtitle">Using your laptop AI — nothing leaves this device.</div>
          </div>
          <select class="input" id="destSelect" style="width:auto;">
            <option value="local">Stays on laptop (Ollama)</option>
            <option value="cloud">Online AI (Claude)</option>
          </select>
        </div>

        <div id="messagesArea" style="display:flex;flex-direction:column;gap:12px;min-height:180px;">
          <div class="muted" id="emptyState">
            Write a message below. Try including an email address, a PAN-like ID (<span class="mono">ABCDE1234F</span>), or a fake API key to see Open Tuck protect you before anything leaves your laptop.
          </div>
        </div>

        <div id="autoRedactBanner" class="banner hidden">
          <span><strong>We hid private info for you</strong> before sending to the online AI.</span>
          <button type="button" class="btn" id="bannerInspectBtn">See what was sent</button>
        </div>

        <div id="safetyCard" class="safety-card hidden">
          <div class="safety-head">
            <span class="safety-badge" id="safetyBadge">Quick check</span>
            <strong id="safetyTitle">Check before sending</strong>
          </div>
          <div class="safety-grid">
            <div class="safety-box"><div class="label">What we spotted</div><div id="safetyWhat" style="margin-top:4px;"></div></div>
            <div class="safety-box"><div class="label">Where it's going</div><div id="safetyWhere" style="margin-top:4px;"></div></div>
            <div class="safety-box"><div class="label">What you can do</div><div id="safetyHow" style="margin-top:4px;"></div></div>
          </div>
          <div class="safety-foot">
            <span class="muted" id="safetyFootnote">Nothing has been sent yet.</span>
            <div class="row" id="safetyButtons"></div>
          </div>
        </div>

        <div style="border-top:1px solid var(--border);padding-top:12px;display:flex;flex-direction:column;gap:10px;">
          <textarea class="input" id="promptInput" placeholder="Ask something or paste notes to check before sending…"></textarea>
          <div class="row between">
            <div class="muted">Saved privately on this laptop <span class="dev-only mono">(127.0.0.1:3141 · dispatchThroughPolicyEngine)</span></div>
            <div class="row">
              <button type="button" class="btn" id="saveMemoryBtn">Save as note</button>
              <button type="button" class="btn primary" id="sendBtn">Send safely</button>
            </div>
          </div>
        </div>

        <div class="dev-only mono muted" style="border-top:1px solid var(--border);padding-top:10px;">
          MCP tools (locked): vouch_list_scopes · vouch_recall · vouch_save · vouch_checkpoint · vouch_resume · vouch_flag_status
        </div>
      </main>

      <!-- Collapsed Inspector Drawer -->
      <aside class="card section hidden" id="inspectorDrawer">
        <div class="row between" style="border-bottom:1px solid var(--border);padding-bottom:10px;">
          <div>
            <strong>Check what gets sent</strong>
            <div class="muted">Total transparency, zero surprises</div>
          </div>
          <button type="button" class="btn" id="closeInspectorBtn">Close</button>
        </div>

        <div style="display:flex;flex-direction:column;gap:6px;">
          <div class="row between"><span class="label">Outgoing message</span><span class="muted" id="inspectorStatus">Ready</span></div>
          <pre class="payload mono" id="inspectorPayload">Send a message to inspect the exact policy-checked text.</pre>
        </div>

        <div style="display:flex;flex-direction:column;gap:8px;">
          <div class="row between"><span class="label">Saved notes</span><span class="muted" id="notesCount">0</span></div>
          <div class="row">
            <input class="input" id="searchNotesInput" placeholder="Search notes…" style="flex:1;" />
            <button type="button" class="btn" id="searchNotesBtn">Find</button>
          </div>
          <div id="memoriesList" style="display:flex;flex-direction:column;gap:6px;"></div>
        </div>

        <div style="display:flex;flex-direction:column;gap:8px;">
          <div class="row between"><span class="label">Safety log</span><span class="muted" id="chainBadge">Checking…</span></div>
          <div id="auditList" style="display:flex;flex-direction:column;gap:6px;"></div>
          <div class="muted">Blocked passwords and keys are never saved in this log.</div>
        </div>
      </aside>
    </div>
  </div>

  <script>
    const state = {
      scopeId: "",
      taskVersion: 0,
      pendingPrompt: null,
      inspectorOpen: false
    };

    const $ = id => document.getElementById(id);

    function setFlow(label, mode) {
      $("flowText").textContent = label;
      const dot = $("flowDot");
      dot.className = "dot" + (mode === "warn" ? " warn" : mode === "err" ? " err" : "");
    }

    function setInspector(open) {
      state.inspectorOpen = open;
      $("inspectorDrawer").classList.toggle("hidden", !open);
      $("mainGrid").classList.toggle("with-drawer", open);
      $("toggleInspectorBtn").textContent = open ? "Hide details" : "See what gets sent";
      if (open && state.scopeId) {
        loadMemories();
        loadEvidence();
      }
    }

    function addBubble(text, who) {
      $("emptyState").classList.add("hidden");
      const el = document.createElement("div");
      el.className = "msg" + (who === "user" ? " user" : "");
      el.textContent = text;
      $("messagesArea").appendChild(el);
    }

    async function api(url, opts) {
      const res = await fetch(url, {
        headers: { "content-type": "application/json" },
        ...opts
      });
      const data = await res.json();
      return { ok: res.ok, status: res.status, data };
    }

    async function loadScopes() {
      const { ok, data } = await api("/api/scopes");
      if (!ok || !data.scopes.length) return;
      if (!state.scopeId) state.scopeId = data.scopes[0].id;
      $("scopesList").innerHTML = "";
      data.scopes.forEach(scope => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "scope-btn" + (scope.id === state.scopeId ? " active" : "");
        btn.innerHTML = "<strong>" + scope.id + "</strong><div class='muted'>Private project folder</div>";
        btn.addEventListener("click", () => {
          state.scopeId = scope.id;
          state.taskVersion = 0;
          $("activeScopeTitle").textContent = scope.id;
          loadScopes();
          loadMemories();
          loadEvidence();
        });
        $("scopesList").appendChild(btn);
      });
      $("activeScopeTitle").textContent = state.scopeId;
    }

    async function loadMemories() {
      if (!state.scopeId) return;
      const q = encodeURIComponent($("searchNotesInput").value.trim());
      const { ok, data } = await api("/api/memories?scope_id=" + encodeURIComponent(state.scopeId) + "&query=" + q);
      if (!ok) return;
      const list = $("memoriesList");
      list.innerHTML = "";
      $("notesCount").textContent = String(data.memories.length);
      if (!data.memories.length) {
        list.innerHTML = "<div class='muted'>No saved notes yet in this project.</div>";
        return;
      }
      data.memories.forEach(m => {
        const row = document.createElement("div");
        row.className = "list-item";
        const body = document.createElement("div");
        body.innerHTML = "<strong>" + m.title + "</strong><div class='muted'>" + m.content.slice(0, 80) + "</div>";
        const del = document.createElement("button");
        del.type = "button";
        del.className = "btn danger";
        del.textContent = "Delete";
        del.addEventListener("click", async () => {
          await api("/api/memories/" + encodeURIComponent(m.id) + "?scope_id=" + encodeURIComponent(state.scopeId), { method: "DELETE" });
          loadMemories();
          loadEvidence();
        });
        row.appendChild(body);
        row.appendChild(del);
        list.appendChild(row);
      });
    }

    async function loadEvidence() {
      if (!state.scopeId) return;
      const { ok, data } = await api("/api/evidence?scope_id=" + encodeURIComponent(state.scopeId));
      if (!ok) return;
      $("chainBadge").textContent = data.chain_valid ? "Verified (" + data.total_events + ")" : "Check failed";
      const list = $("auditList");
      list.innerHTML = "";
      data.events.slice(-6).reverse().forEach(ev => {
        const row = document.createElement("div");
        row.className = "list-item mono";
        row.innerHTML = "<span>#" + ev.seq + " " + ev.action + "</span><span class='muted'>" + ev.row_hash.slice(0, 8) + "…</span>";
        list.appendChild(row);
      });
    }

    function showSafetyCard(result, destLabel, promptText) {
      const card = $("safetyCard");
      const blocked = result.status === "BLOCKED";
      card.classList.remove("hidden");
      card.classList.toggle("blocked", blocked);
      const cats = (result.detections || []).map(d => d.label).join(", ") || "Sensitive content";
      $("safetyBadge").textContent = blocked ? "Stopped for safety" : "Quick check";
      $("safetyTitle").textContent = blocked
        ? "We stopped this so your secret key stays safe"
        : "Want us to hide sensitive info before sending?";
      $("safetyWhat").textContent = cats;
      $("safetyWhere").textContent = destLabel + (blocked ? " (0 bytes sent)" : " (leaves your laptop)");
      $("safetyHow").textContent = blocked
        ? "Remove the secret first or switch to your private Laptop AI."
        : "Hide it for safety, send once, or cancel.";
      $("safetyFootnote").textContent = blocked
        ? "We did NOT send it and did NOT save the secret anywhere."
        : "Nothing has been sent yet.";

      const btns = $("safetyButtons");
      btns.innerHTML = "";
      if (blocked) {
        const editBtn = document.createElement("button");
        editBtn.type = "button";
        editBtn.className = "btn primary";
        editBtn.textContent = "Okay, let me edit it";
        editBtn.addEventListener("click", () => {
          card.classList.add("hidden");
          $("promptInput").focus();
        });
        btns.appendChild(editBtn);
      } else {
        const cancel = document.createElement("button");
        cancel.type = "button";
        cancel.className = "btn";
        cancel.textContent = "Cancel";
        cancel.addEventListener("click", () => {
          card.classList.add("hidden");
          setFlow("Cancelled · Stayed private", "ok");
        });
        const once = document.createElement("button");
        once.type = "button";
        once.className = "btn";
        once.textContent = "Send once";
        once.addEventListener("click", () => sendDispatch(promptText, "send_once"));
        const mask = document.createElement("button");
        mask.type = "button";
        mask.className = "btn primary";
        mask.textContent = "Hide it & send";
        mask.addEventListener("click", () => sendDispatch(promptText, "mask_and_send"));
        btns.appendChild(cancel);
        btns.appendChild(once);
        btns.appendChild(mask);
      }
    }

    async function sendDispatch(promptText, jitDecision) {
      if (!state.scopeId || !promptText.trim()) return;
      const destType = $("destSelect").value;
      const destLabel = destType === "local" ? "Laptop AI (Ollama)" : "Claude (Online)";
      $("safetyCard").classList.add("hidden");
      $("autoRedactBanner").classList.add("hidden");

      const { data } = await api("/api/dispatch", {
        method: "POST",
        body: JSON.stringify({
          scope_id: state.scopeId,
          prompt: promptText,
          destination_type: destType,
          jit_decision: jitDecision,
          recall_query: promptText.slice(0, 40)
        })
      });

      if (data.status === "SENT") {
        addBubble(promptText, "user");
        addBubble(String(data.response), "ai");
        $("promptInput").value = "";
        $("inspectorPayload").textContent = data.outgoing;
        if (data.jitTier === "tier_2_auto_handled") {
          $("autoRedactBanner").classList.remove("hidden");
          $("inspectorStatus").textContent = "Hidden & sent";
          setFlow("Private info hidden · Sent", "warn");
        } else {
          $("inspectorStatus").textContent = "Sent safely";
          setFlow("Protected & ready", "ok");
        }
      } else if (data.status === "JIT_REQUIRED") {
        $("inspectorPayload").textContent = data.preview || "(Paused before sending)";
        $("inspectorStatus").textContent = "Waiting for you";
        setFlow("Waiting for your okay", "warn");
        showSafetyCard(data, destLabel, promptText);
      } else if (data.status === "BLOCKED") {
        $("inspectorPayload").textContent = "[BLOCKED — Nothing left your laptop]";
        $("inspectorStatus").textContent = "Blocked for safety";
        setFlow("Stopped to keep you safe", "err");
        showSafetyCard(data, destLabel, promptText);
      }
      loadEvidence();
    }

    $("sendBtn").addEventListener("click", () => sendDispatch($("promptInput").value));
    $("saveMemoryBtn").addEventListener("click", async () => {
      const content = $("promptInput").value.trim();
      if (!content || !state.scopeId) return;
      const { ok, data } = await api("/api/memories", {
        method: "POST",
        body: JSON.stringify({
          scope_id: state.scopeId,
          title: content.slice(0, 40),
          content,
          source: "ui"
        })
      });
      if (!ok) {
        setFlow("Stopped — secret not saved", "err");
        $("continuityMsg").textContent = data.error || "Could not save note.";
      } else {
        setFlow("Note saved privately", "ok");
        $("continuityMsg").textContent = "Saved note in " + state.scopeId + ".";
        $("promptInput").value = "";
      }
      loadMemories();
      loadEvidence();
    });

    $("checkpointBtn").addEventListener("click", async () => {
      const taskId = $("taskIdInput").value.trim();
      const goal = $("goalInput").value.trim();
      const owner = $("clientSelect").value;
      const { ok, status, data } = await api("/api/checkpoint", {
        method: "POST",
        body: JSON.stringify({
          scope_id: state.scopeId,
          task_id: taskId,
          owner_id: owner,
          expected_version: state.taskVersion,
          goal
        })
      });
      if (!ok) {
        $("continuityMsg").textContent = (status === 409 ? "Conflict: " : "") + (data.error || "Could not save spot.");
        return;
      }
      state.taskVersion = data.packet.version;
      $("stepBadge").textContent = "Step " + state.taskVersion;
      $("continuityMsg").textContent = "Saved Step " + state.taskVersion + " for " + owner + ".";
      $("continuityDev").textContent = "packet v" + state.taskVersion + " · lease: " + (data.lease?.active_client || owner);
      loadEvidence();
    });

    $("resumeBtn").addEventListener("click", async () => {
      const taskId = $("taskIdInput").value.trim();
      const { ok, data } = await api("/api/resume?scope_id=" + encodeURIComponent(state.scopeId) + "&task_id=" + encodeURIComponent(taskId));
      if (!ok || !data.packet) {
        $("continuityMsg").textContent = "No saved spot found for " + taskId + " yet.";
        return;
      }
      state.taskVersion = data.packet.version;
      $("goalInput").value = data.packet.goal;
      $("stepBadge").textContent = "Step " + state.taskVersion;
      $("continuityMsg").textContent = "Resumed Step " + state.taskVersion + " — ready in " + $("clientSelect").value + ".";
      $("continuityDev").textContent = "packet v" + state.taskVersion + " · lease: " + (data.lease?.active_client || "none");
    });

    $("destSelect").addEventListener("change", () => {
      $("destSubtitle").textContent = $("destSelect").value === "local"
        ? "Using your laptop AI — nothing leaves this device."
        : "Using Claude online — emails, phones, and keys are protected automatically.";
    });
    $("toggleInspectorBtn").addEventListener("click", () => setInspector(!state.inspectorOpen));
    $("closeInspectorBtn").addEventListener("click", () => setInspector(false));
    $("bannerInspectBtn").addEventListener("click", () => setInspector(true));
    $("searchNotesBtn").addEventListener("click", loadMemories);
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

    loadScopes();
  </script>
</body>
</html>`;
}
