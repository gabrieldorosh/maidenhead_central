# Database backups

A GitHub Action (`.github/workflows/backup.yml`) backs up the MongoDB
database every day at 03:00 UTC. Each run:

1. dumps the database with `mongodump`,
2. encrypts the dump with your passphrase (GPG, AES-256),
3. **restores it into a throwaway database and checks it has data**, so you
   know the backup actually works,
4. uploads only the encrypted file as a workflow artifact, kept 30 days.

The repo is public, and any signed-in GitHub user can download artifacts, so
the backup is never uploaded unencrypted and is useless without the
passphrase.

## Set up (once)

1. In GitHub: **Settings > Secrets and variables > Actions > New repository secret**:
   - `DATABASE_URL`: the production connection string (a read-only Atlas user is enough).
   - `BACKUP_PASSPHRASE`: a long random passphrase, e.g. `openssl rand -base64 32`.
2. Save the passphrase in your password manager. **Without it the backups
   can't be opened.**
3. In MongoDB Atlas, under **Network Access**, allow `0.0.0.0/0` (GitHub's
   runners don't have fixed IPs), or use the Atlas user's password as the
   only protection. Check what the site already uses: Vercel needs the same.
4. Run it once by hand: **Actions > Database backup > Run workflow**, and
   check it goes green.

## Restore

1. **Actions > Database backup**, open a run, download the artifact (a zip),
   and unzip it.
2. Decrypt: `scripts/decrypt-backup.sh maidenhead-central-....archive.gz.gpg`
   (asks for the passphrase).
3. Restore:
   - Into a test database first: `mongorestore --uri="mongodb://localhost:27017" --archive=<file>.archive.gz --gzip`
   - Into production (overwrites collections in the backup):
     `mongorestore --uri="<production connection string>" --archive=<file>.archive.gz --gzip --drop`

You need the [MongoDB Database Tools](https://www.mongodb.com/docs/database-tools/installation/)
for `mongorestore`.

## Notes

- If a run fails (bad secret, database unreachable, empty restore) GitHub
  emails the repo owner by default.
- Atlas paid tiers also have built-in backups; this works on the free tier.
