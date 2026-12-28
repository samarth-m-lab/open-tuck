# npm Release Checklist (`opentuck`)

**Package name:** `opentuck` (MIT license, zero runtime hosting cost)
**Current version:** `0.1.0`
**Status:** Name checked unclaimed (`E404` on `registry.npmjs.org`) on 2026-12-28.

## One-time setup (founder)

1. Create or sign in to your free npm account at [npmjs.com](https://www.npmjs.com/) and enable 2FA.
2. Confirm `opentuck` is still available:
   ```bash
   npm view opentuck version
   ```
   Expected when unclaimed: `E404 Not Found`.
3. Create a granular access token (or configure npm Trusted Publishing for `samarth-m-lab/open-tuck` / `.github/workflows/release.yml`) scoped only to publishing `opentuck`.
4. If using a token, add it in GitHub repository settings under **Settings -> Secrets and variables -> Actions** as `NPM_TOKEN`. Never paste tokens into chat or commit them.

## Pre-flight check (local or CI dry-run)

```bash
npm ci
npm run typecheck
npm run build
npm test
npm pack --dry-run
```

Confirm the tarball only ships `dist/`, `assets/`, `README.md`, `LICENSE`, and `SECURITY.md` (no `.db`, `.keystore`, `.env`, or `demo/` files).

You can also run the GitHub Actions workflow **Release (npm)** manually via **Actions -> Run workflow** with `dry_run: true` to verify the full package build before publishing.

## First publish (reserves `opentuck`)

Either:
- **Tag-based (recommended):**
  ```bash
  git checkout main && git pull
  git tag v0.1.0
  git push origin v0.1.0
  ```
  This triggers `.github/workflows/release.yml`, which runs `npm ci`, typecheck, build, tests, `npm pack --dry-run`, and `npm publish --provenance --access public`.
- **Manual fallback:**
  ```bash
  npm login
  npm publish --access public
  ```

## Post-publish verification

```bash
npx opentuck@0.1.0 --version
npx opentuck@0.1.0 --help
```

Check that [npmjs.com/package/opentuck](https://www.npmjs.com/package/opentuck) displays the README, MIT license, and `https://www.opentuck.com/` homepage.
