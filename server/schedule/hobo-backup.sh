#!/bin/sh
# Scheduled Hobo backup (F-019-T02): a local snapshot with retention, then an encrypted copy off this host (F-019-T04).
# Run by the launchd or systemd template next to this file; nothing here installs a schedule.
#   HOBO_BACKUP_DIR      local backup folder (required)
#   HOBO_BACKUP_OFFHOST  rsync destination off this host, for example `backup-host:hobo-backups/`
#                        over SSH on the tailnet (required: the owner chooses it)
#   HOBO_BACKUP_PUBLIC_KEY  the public key `nerv backup keygen` printed (required); this host cannot open the copies
#   HOBO_BACKUP_KEEP     backups kept, locally and off-host (default 7)
#   HOBO_DATA_DIR        the data folder, when not the default `server/data/`
set -eu
: "${HOBO_BACKUP_DIR:?set HOBO_BACKUP_DIR to the local backup folder}"
: "${HOBO_BACKUP_OFFHOST:?set HOBO_BACKUP_OFFHOST to the off-host rsync destination}"
: "${HOBO_BACKUP_PUBLIC_KEY:?set HOBO_BACKUP_PUBLIC_KEY to the key nerv backup keygen printed}"
here=$(cd "$(dirname "$0")" && pwd)
node "$here/../backup-cli.ts" "$HOBO_BACKUP_DIR" --keep "${HOBO_BACKUP_KEEP:-7}" --encrypted "$HOBO_BACKUP_DIR/encrypted"
# A folder on this Mac (an external or cloud disk) must exist: never make a local one in its place.
case $HOBO_BACKUP_OFFHOST in
  *:*) ;;
  *) [ -d "$HOBO_BACKUP_OFFHOST" ] || { echo "$HOBO_BACKUP_OFFHOST is not there: nothing was copied" >&2; exit 1; } ;;
esac
# Only the encrypted files leave this host; the destination keeps the same ones, never a partial one.
rsync -a --delete --exclude '.partial-*' "$HOBO_BACKUP_DIR/encrypted/" "$HOBO_BACKUP_OFFHOST"
