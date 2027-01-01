# Error and downtime alerts

## When a visitor gets an error

Emailed to `ALERT_EMAILS` (or `ADMIN_EMAILS` if that isn't set).

- A new fault is emailed at once. Repeats are counted and sent together, at most once an hour.
  At most 20 new faults a day get their own email; the rest go in the hourly one.
- Counted as errors: pages that crash, scripts that break, and anything the site answers with a 5xx,
  including logging in. Refusals such as "those dates are taken" are not.
- The emails say the page, what failed and the kind of browser. Names, email addresses, phone numbers
  and private links are left out. Faults are deleted 90 days after they last happened.
- Preview copies on Vercel don't send any.

Crashes on the server come through `instrumentation.ts`; errors in the browser through
`instrumentation-client.ts` and `/api/error-report`. Both end up in `app/libs/errorReports.ts`.

## When the site goes down

The site can't report this itself, so it's watched from outside:

- **Uptime service** (main): opens `https://www.maidenheadcentral.com/api/up` every 5 minutes. That
  answers 200 when the site and its database work, and 503 or nothing when they don't.
- **GitHub** (backup): `.github/workflows/uptime.yml` does the same and emails the repo owner. GitHub
  often runs timed jobs late, so this can be an hour or more behind.
