# End-to-end tests

Playwright tests in `e2e/` run the real app (`next build && next start` on port 3100)
against a throwaway local MongoDB replica set. Emails go to a mock Resend server on port 4010,
so nothing is sent and no real secrets are needed. Card payments go to a mock of SumUp on port 4011, and
texts to a mock of The SMS Works on port 4012.

## Run locally

```bash
npm run e2e:db   # once: starts mongo:8 in Docker on port 27018 as replica set rs0
npm run e2e      # builds, seeds the e2e database, runs the tests
```

Set `E2E_SKIP_BUILD=1` to reuse the last build while iterating on tests.
Set `E2E_DATABASE_URL` to use another database. The seed **wipes** it, so never point it at production.

Stop the database with `docker stop maidenhead-e2e-mongo`.

## What is covered

- Guest: homepage shows only published listings, no secrets in page HTML, unknown listing links,
  picking dates, the terms checkbox, sending a booking request (host and guest emails).
- Host: accepting (payment details email), marking paid, generating a door code,
  accepted dates blocked in the calendar, changing price, hiding and publishing a listing.
- Card payments: paying, a declined card, paying twice, paying after cancelling, the wrong amount,
  and SumUp being down (`card-payments.spec.ts`).
- Door code texts: sending, arriving, failing, and guests without a UK mobile (`check-in-day.spec.ts`).
- Non-admins can't reach listing management (page and API).
- Error alerts: a failed form or broken script sends one email, and an ordinary refusal none (`error-alerts.spec.ts`).

The tests run in order with one worker: the host tests carry on from the guest's request.

CI runs the same thing in `.github/workflows/e2e.yml`.
