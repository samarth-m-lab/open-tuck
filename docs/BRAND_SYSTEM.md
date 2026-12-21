# Open Tuck — Brand and UI System

**Status:** Locked visual direction  
**Palette:** Carbon & Zinc with Cobalt, Indigo and Yellow Spark  
**Default theme:** Dark

## 1. Design intent

Open Tuck uses a restrained, high-contrast workspace palette. Carbon and Zinc establish the neutral surfaces; Cobalt is the primary interaction accent; Indigo identifies Tuck Continuity; Yellow is a limited brand spark. Trust-state colours communicate destination and policy outcomes, not decoration.

## 2. Colour tokens

The canonical CSS tokens live in [`src/styles/tokens.css`](../src/styles/tokens.css).

| Token | Dark | Light | Role |
|---|---|---|---|
| `--bg-canvas` | `#0A0B0E` | `#FAFAFA` | Main app background |
| `--bg-surface` | `#121317` | `#FFFFFF` | Sidebar, chat cards, panels |
| `--bg-elevated` | `#181A20` | `#F4F4F5` | JIT What · Where · How card, Inspector |
| `--border-subtle` | `#27272A` | `#E4E4E7` | Hairlines and dividers |
| `--text-primary` | `#FAFAFA` | `#0A0B0E` | Headings and primary copy |
| `--text-muted` | `#A1A1AA` | `#52525B` | Metadata and secondary labels |
| `--accent-cobalt` | `#3B82F6` | `#2563EB` | Primary actions, links, focus |
| `--accent-indigo` | `#6366F1` | `#4F46E5` | Continuity, checkpoints, handoffs, agent badges |
| `--accent-yellow` | `#FACC15` | `#CA8A04` | Logo fold and restrained JIT highlights |
| `--trust-local` | `#10B981` | `#059669` | On-device, offline, verified local evidence |
| `--trust-cloud` | `#F59E0B` | `#D97706` | External cloud, Tier 2 mask, Tier 3 ASK |
| `--trust-block` | `#EF4444` | `#DC2626` | Hard BLOCK, quarantine, stale lease conflict |
| `--trust-unverified` | `#71717A` | `#71717A` | Privacy Passport fields marked Not verified |

Trust colours must always be paired with explicit labels or icons. Never use colour as the only indication of destination or policy state. A hard BLOCK remains non-overridable regardless of visual treatment.

## 3. Logo assets

- [Dark logo](../assets/logo-dark.svg): dark surfaces and GitHub dark theme.
- [Light logo](../assets/logo-light.svg): light surfaces and GitHub light theme.
- [Favicon](../assets/favicon.svg): self-contained dark tile for browser tabs.

The mark is the **Tucked Fold**: a document with a folded yellow corner and an indigo continuity stroke.

## 4. Typography

- **UI:** Inter, with system sans-serif fallbacks.
- **Technical data:** JetBrains Mono, with system monospace fallbacks. Use for SHA-256 hashes, lease tokens, MCP tool identifiers and payload diffs.

Typography tokens are defined in `src/styles/tokens.css`. Font files or remote font loading are not bundled by this token file.

## 5. Iconography

- **UI icons:** `lucide-react`, stroke width 1.5; monochrome by default.
- **Provider and model marks:** `@lobehub/icons` for consistent provider/model identity, including Claude, OpenAI, Gemini, Ollama, LM Studio, Cursor and MCP.
- Provider marks may use their official brand treatment only where needed for recognition; surrounding UI chrome remains monochrome.

These are implementation standards, not current dependency claims. The existing v0.1 UI is not yet a React application, so do not add React icon packages to `package.json` until the frontend stack is deliberately migrated. The package dependency list remains unchanged by this brand lock.

## 6. README theme-aware mark

The repository README uses GitHub's `prefers-color-scheme` support to select the matching logo asset. See the top of [`README.md`](../README.md).
