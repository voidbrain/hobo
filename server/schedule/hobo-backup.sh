#!/bin/sh
# Scheduled Hobo backup (F-019-T02): a local snapshot with retention, then an off-host copy.
# Run by the launchd or systemd template next to this file; nothing here installs a schedule.
#   HOBO_BACKUP_DIR      local backup folder (required)
#   HOBO_BACKUP_OFFHOST  rsync destination off this host, for example `backup-host:hobo-backups/`
#                        over SSH on the tailnet (required: the owner chooses it)
#   HOBO_BACKUP_KEEP     backups kept, locally and off-host (default 7)
#   HOBO_DATA_DIR        the data folder, when not the default `server/data/`
set -eu
: "${HOBO_BACKUP_DIR:?set HOBO_BACKUP_DIR to the local backup folder}"
: "${HOBO_BACKUP_OFFHOST:?set HOBO_BACKUP_OFFHOST to the off-host rsync destination}"
here=$(cd "$(dirname "$0")" && pwd)
node "$here/../backup-cli.ts" "$HOBO_BACKUP_DIR" --keep "${HOBO_BACKUP_KEEP:-7}"
# The destination mirrors the local folder, so it keeps the same backups; a partial run is never copied.
# SSH carries the copy encrypted, and a tailnet host is reachable only from the owner's devices.
rsync -a --delete --exclude '.partial-*' "$HOBO_BACKUP_DIR/" "$HOBO_BACKUP_OFFHOST"
