# Contributing

How work gets into Maidenhead Central. Short on purpose: it's a small site with one maintainer.

## Branches

- `master` is what's live. Vercel deploys every push to `master` to production, so it must always build and pass the checks below.
- Work on a short-lived branch off `master`, named for the kind of change:
  - `feature/…` new behaviour (`feature/manual-blocks`)
  - `fix/…` bug fixes (`fix/check-in-email-claims`)
  - `chore/…` tooling, dependencies, CI
  - `docs/…`, `content/…`, `test/…` as the name says
- One issue per branch where possible. If a branch needs another unmerged branch, say so at the top of the PR ("Built on `feature/x`, merge that first").

## Pull requests

- One PR per branch, into `master`.
- Title in plain words, saying what changes for someone using the site ("Let admins block dates…"), not the code ("Add BlockedDatesManager").
- Description: what was wrong or missing, what changed, any database or environment changes, how it was tested, how to check it by hand. Put `Closes #n` for each issue it finishes.
- Keep secrets out: no `.env` files, Airbnb calendar links (they contain a token), API keys or real guest details in code, PRs, issues or screenshots.

## Checks

Run before pushing (CI runs the first three on every PR):

```bash
npm run lint
npm run typecheck
npm test          # unit tests (Vitest)
npm run e2e       # end-to-end tests (Playwright); needs Docker, see docs/e2e.md
```

Add tests with the change: unit tests next to the code (`thing.test.ts`), and an E2E step when a page or flow changes.

MongoDB gotcha worth a test: Prisma doesn't write optional fields it wasn't given, and a `field: null` filter doesn't match a missing field. Filter with `OR: [{ field: null }, { field: { isSet: false } }]` (see `app/libs/checkInEmail.ts`).

## Database changes

The database is MongoDB, so there are no migrations. New fields should be optional (`String?`) so existing documents keep working. After merging a schema change, run `npx prisma db push` against production only if the change adds an index or a unique constraint; say in the PR whether it's needed.

## Releases

- Merging to `master` deploys. Check the Vercel deployment and `/api/health` afterwards.
- For milestones, tag the merge commit and write a short changelog in the GitHub release:

```bash
git tag -a v1.0.0 -m "v1.0.0: Stonefield Park live"
git push origin v1.0.0
```

Version numbers: `v1.x.0` for new features, `v1.x.y` for fixes only.

## Environment variables

New environment variables go in `.env.example` with a comment, and in the PR description so they can be added in Vercel before merging.
