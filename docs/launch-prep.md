# Launch clean-up script

`scripts/launch-prep.mjs` tidies the production database before launch:

- deletes the test listings **"Luxury Penthouse Prague"** and **"DADA"**, with their reservations, booking requests and guest-info records, and removes them from favourites and cleaner assignments;
- sets **High Town Road** to **Hidden** (kept with all its data, just not on the site);
- leaves **Edith Road** alone unless you ask it to archive it (see below).

It is a **dry run by default**: it prints what it would do and changes nothing.

## Run it

Deploy the integration branch and run `npx prisma db push` first (the `visibility` field must exist). Then, from the repo, with `DATABASE_URL` pointing at production (in `.env` or the shell):

```bash
npm run launch-prep                  # dry run: read the list
npm run launch-prep -- --apply       # make the changes
```

The first line printed is the database host (without the password). **Check it's the one you mean before using `--apply`.**

The script stops without changing anything if:
- two listings share one of these titles (sort it out on the Manage page);
- a test listing has an upcoming paid reservation. Check it's test data, then add `--force`;
- High Town Road can't be found.

It is safe to run again: finished steps show "already deleted" or "already hidden".

Take a backup first (Actions → Backup → Run workflow) if the backup workflow is set up.

## Account check

Every run also prints a read-only account check. It changes nothing:

- **Accounts whose emails differ only by case** (e.g. `Host@…` and `host@…`). Before the sign-up fix, someone could register a look-alike of an `ADMIN_EMAILS` address and get admin. Keep the real account (usually the oldest) and delete the others in Atlas → `User` collection, after checking with whoever owns them.
- **`ADMIN_EMAILS` addresses with no account yet.** Whoever signs up with one first becomes admin, so sign up with each one before (or straight after) adding it.

Set `ADMIN_EMAILS` in your shell as it is in Vercel when you run the script, so admin addresses are checked too.

## Archiving Edith Road (after the sale)

Archived listings disappear from the site but keep their history, and their past and upcoming reservations stay in place. Do it once the sale completes and there are no more stays to honour, in either of these ways:

- On the website: **Manage listings → Edith Road → Visibility → Archived**.
- Or with the script: `npm run launch-prep -- --apply --archive-edith-road`. It lists any upcoming reservations it keeps.

Also remember to stop the Airbnb calendar sync for it (Manage → Calendar sync) and remove the export link from Airbnb.
