# godev.space

Alessio Occhipinti’s portfolio. English lives at `/` and Italian at `/it/`. The Mission Control simulation and illustrated glossary run entirely in the browser.

## Local development

Use Node.js 24 and npm. No registry access, application secrets or third-party packages are needed for the static build.

```sh
nvm use
npm ci --ignore-scripts --no-audit --no-fund
npm run dev
```

Open [English](http://127.0.0.1:48175/) or [Italian](http://127.0.0.1:48175/it/). Use `npm start -- 48179` for a fixed preview. Restart it after editing.

- Edit the two documents under [site](site/). The source documents use `noindex`. The build removes that instruction and writes the canonical pages, versioned CSS and JS, fonts and migration files to `dist/`.
- Run `npm test` for the flight, interactive examples, language parity, metadata, network, privacy and migration checks. `npm run build` runs the same tests before generating the deployable site.
- For optional local performance checks, put Lighthouse 13.9 and Chrome on the path, start the fixed preview, then run `npm run audit:site -- 48179 "$(mktemp -d)" 3`. Repeat with `ORBITA_DARK=1` before the command to run Chrome with a dark appearance. Expect 12 cold loads per run. The checks include an initial transfer limit of 100 KiB and no cross-origin resource requests.
- With Vercel CLI linked to the existing project, run `vercel build` for a local preview build. Only `dist/` is served. Keep local credentials, reports and design material out of Git and deployment uploads.

## Server-side traffic

Open **Observability → CDN Requests** in the [Vercel dashboard](https://vercel.com/dashboard) and filter to production. [Observability Plus](https://vercel.com/docs/observability/observability-plus#limitations) is active for this project. The 30-day window applies to observability data. Filter by host and exact path to exclude assets. Requests include failures, so also check status codes after release.

Telemetry imports daily totals from Vercel for production HTTP requests to exactly `godev.space/` and `godev.space/it/` over each complete UTC day. Each path is a separate series. All methods and statuses count, including bots, retries, revalidations and prefetch requests that reach the host. A browser cache hit may make no request. The totals cannot establish how many people visited, read a page or made contact.

The private archive and encrypted backups retain the UTC date and per-path totals beyond the dashboard’s 30-day window. They contain no individual request logs or visitor identifiers. The site runs no analytics script and forwards no events to Telemetry.

Keep the two canonical links and the language switch aligned with those paths. Previews, other hosts, assets and redirect sources fall outside the filters. A browser following a redirect can request a counted path. Query strings and fragments are never report dimensions.

The application creates no analytics cookie, cross-site identifier, tracking pixel, fingerprint, session replay or visit database. Switching languages passes the current exercise through tab-scoped session storage, consumed on arrival and ignored after 30 seconds. State stays on the device. The theme follows the OS by default. An explicit light or dark choice saves only that value in local storage under `orbita-theme`. Returning to the system setting removes the key. Provider logs may include network data. The dashboard window and provider data retention are different. Review the provider terms and both notices when changing hosting, retention, embeds or tracking.

The first import covers 18 December 2026 UTC, including the previous site, the Orbita launch and release checks. The first possible full UTC day on Orbita is 19 December. Verify coverage before comparing days. An unavailable or partial day is a gap. Only an explicit count can establish zero.

## Delivery and recovery

[GitHub Actions](.github/workflows/ci.yml) checks pull requests and pushes to `master`. The existing Vercel Git integration builds the same revision using `npm run build` with the same tests. Configure the GitHub `checks` job as a required deployment check where the plan supports it. A failed local build test stops artifact generation on either host. Confirm plan eligibility and approval of the public copy and privacy details before a public push.

On a successful push to `master`, the release job waits for the production domain to return the matching Git revision at `/release.txt`, skips superseded changes and prepares a GitHub Release from Conventional Commits. The migration starts at v0.1.0. Vercel must expose the Git commit SHA to builds. Public releases require GitHub Actions write permission for repository contents.

[Hosting rules](vercel.json) canonicalize the host and language paths. Keep the empty Atom feed and the retirement worker at their old URLs. The worker clears only the previous Eleventy cache namespace and unregisters itself. Verify a returning browser as well as a fresh one. Roll back using the previous verified Vercel deployment if needed. The retired source remains in Git history.
