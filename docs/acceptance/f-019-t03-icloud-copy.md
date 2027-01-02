# F-019-T03: Hobo's encrypted copy in iCloud Drive, and one restore

Twenty minutes, in a Terminal on the Mac that runs Hobo, after [the Hobo service](f-037-t02-hobo-service.md) is installed. Your places and trips are not touched. If a step prints something else than expected, stop and paste it to the agent.

1. iCloud Drive (shared with 🚁 FPVBuddy, F-016-T05). Paste:

   ```sh
   ls -d "$HOME/Library/Mobile Documents/com~apple~CloudDocs" && mkdir -p "$HOME/Library/Mobile Documents/com~apple~CloudDocs/NERV-backups" && echo ready
   ```

   Expected: `ready`. `No such file or directory` means iCloud Drive is off: System Settings > your name > iCloud > iCloud Drive > on (sign in first if asked), wait a minute, paste again.

2. The backup key, one for 𖣂 NERV and Hobo. If you already made it (𖣂 NERV F-062-T07), skip this. Connect a USB stick or disk that does not stay with this Mac, put its name in place of `YOUR-DISK`, and paste:

   ```sh
   nerv backup keygen --out /Volumes/YOUR-DISK/nerv-backup-key.pem
   ```

   It asks twice for a new passphrase of 12 or more characters: keep it in your password manager. Expected: `Backup key created`, then a block with `"publicKey": "…"`. Without that file and passphrase nobody can open the copies, you included.

3. Update Hobo, so that the installed one knows the copies. Paste:

   ```sh
   cd ~/Projects/NERV/hobo && git status --short && git fetch && git merge --ff-only origin/main && npm ci && npm run service -- install
   ```

   Expected: `Kept the service's data:` with your numbers, then `Hobo is running`.

4. Give Hobo the public key: the text between the quotes after `"publicKey":` in step 2 (later it is in the `backup` part of `~/.nerv/config.json`). Paste, with it in place of `PUBLIC-KEY`:

   ```sh
   cd ~/Projects/NERV/hobo && npm run service -- backup-key 'PUBLIC-KEY'
   ```

   If macOS asks whether node may use iCloud Drive, click Allow. Expected: `Last copy in the iCloud Drive folder: <today>…, encrypted.` If it warns that the copy is still being made, wait a minute and paste `npm run service -- status`.

5. Try one restore, into a folder of its own. Paste, with your disk's name:

   ```sh
   D=$(mktemp -d) && COPIES=$(plutil -extract EnvironmentVariables.HOBO_COPY_DIR raw ~/Library/LaunchAgents/com.voidbrain.hobo.plist) && COPY=$(ls "$COPIES"/hobo-backup-*.nbk | tail -1) && nerv backup decrypt "$COPY" --key /Volumes/YOUR-DISK/nerv-backup-key.pem --out "$D/hobo.sqlite" && npm run backup -- restore "$D/hobo.sqlite" "$D/data" && rm "$D/hobo.sqlite" && HOBO_PORT=4331 HOBO_DATA_DIR="$D/data" npm run server
   ```

   It takes the newest copy of this Mac; each Mac has its own `mac-…` folder. It asks for the passphrase. Expected: `Decrypted and verified`, `Restored …`, `Hobo server on http://127.0.0.1:4331`. It keeps running: go on in a second Terminal window.

6. Compare. In the second window, paste:

   ```sh
   for p in 4330 4331; do for k in places trips; do echo "$p $k $(curl -s http://127.0.0.1:$p/api/$k | python3 -c 'import json,sys; print(len(json.load(sys.stdin)))')"; done; done
   ```

   Expected: the same number of places on 4330 (Hobo) and 4331 (the restored copy), and the same number of trips, if you changed nothing since step 4.

7. In the first window press Ctrl+C, then paste `rm -r "$D"`. The decrypted files are your places in plain text: do not leave them behind. Take the disk with the key away from the Mac.

Then tell the agent: `F-019-T03 done`, with the output of step 6.

The copy holds places, trips, settings and images. It does not hold `~/.hobo/config.local.json` with your API keys: on a new Mac you enter those again. Hobo makes a copy every night and keeps seven. The start page and `npm run service -- status` show the last one's date, and warn when it is older than two days or when something keeps a new one from being made. Hobo sees that the copy is in the iCloud Drive folder, not that Apple has uploaded it: in Finder, a cloud with an arrow next to the file means that it is still waiting.
