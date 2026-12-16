#!/usr/bin/env bash
# Decrypts a backup downloaded from the "Database backup" GitHub Action.
# Usage: scripts/decrypt-backup.sh maidenhead-central-....archive.gz.gpg
# Prompts for BACKUP_PASSPHRASE and writes the .archive.gz next to it.
set -euo pipefail

if [ $# -ne 1 ] || [ ! -f "$1" ]; then
    echo "Usage: $0 <backup .gpg file>" >&2
    exit 1
fi

out="${1%.gpg}"
gpg --decrypt --output "$out" "$1"
echo "Decrypted to $out"
echo "Restore with: mongorestore --uri=\"<connection string>\" --archive=\"$out\" --gzip"
