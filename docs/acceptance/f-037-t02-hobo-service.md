# F-037-T02: install the Hobo service and connect it to NERV

Half an hour, in a Terminal on the Mac that runs NERV. Your current Hobo data is copied, never changed or deleted. If a step prints something else than expected, stop and paste it to the agent.

Before you start:

- NERV sends what it reads from Hobo to the chat model it uses: place names, descriptions and coordinates, and for a trip its name, dates, start and end, with their coordinates. The start and end can be your home address. If that model is in the cloud, they leave the Mac. Your notes and private notes are never sent.
- The service's data has no backup outside this Mac yet. That is F-019: choose a destination and load the schedule, with `~/.hobo/data` as the data folder, then the restore drill F-019-T03. Until then keep the original `server/data` folder: it is a copy of today's data.

1. Bring Hobo's folder to main. If `npm run server` runs in another window, stop it there first (Ctrl+C). Paste:

   ```sh
   cd ~/Projects/NERV/hobo && git status --short && git fetch && git merge --ff-only origin/main && npm ci && git log -1 --format=%h
   ```

   Expected: no changed files listed, no error, and a commit number on the last line.

2. Install. Paste:

   ```sh
   npm run service -- install
   ```

   Expected, after about a minute: `Copied N places, N trips, N images from …/hobo/server/data to …/.hobo/data; the original is unchanged.`, then `Hobo is running: page http://127.0.0.1:4330, tools for NERV http://127.0.0.1:4330/mcp`. Are the numbers yours? `is in use by process …` means step 1's server still runs.

3. Check. Paste:

   ```sh
   npm run service -- status; open http://127.0.0.1:4330
   ```

   Expected: `Hobo is running`, the commit of step 1 and the same numbers; the start page shows those numbers of places and trips, and each link opens them. Use this address from now on.

4. Connect NERV. Paste:

   ```sh
   nerv tools add hobo http://127.0.0.1:4330/mcp
   nerv tools grant hobo/list_places
   nerv tools grant hobo/get_trip
   nerv tools grant hobo/trip_totals
   nerv tools grant hobo/hobo_find_place
   ```

   Expected: `MCP server hobo added.`, then four lines `hobo.… granted as a read (Pattern Green), EVA-00.`

5. Let NERV propose changes, each on an approval card. Paste:

   ```sh
   nerv tools grant hobo/hobo_add_place_to_trip --effect irreversible
   nerv tools grant hobo/hobo_set_place_image --effect irreversible
   ```

   Expected, twice: `granted as irreversible (Pattern Blue: you approve each call on a card), EVA-01.` Do not use another `--effect`: only this one always asks you.

6. Ask NERV. Paste:

   ```sh
   nerv chat "Quali posti ho salvato in Hobo?"
   ```

   Expected: a line with `hobo.list_places`, then an answer in Italian that names the places you see in step 3 (or says there are none, if step 2 counted 0), without an approval card.

7. Restart the Mac when it suits you, log in, and paste:

   ```sh
   cd ~/Projects/NERV/hobo && npm run service -- status
   ```

   Expected: `Hobo is running`, the same numbers.

Then tell the agent: `F-037-T02 done`, with the output of steps 2 and 6 (numbers only, no place names needed).

## If an update fails

If the message ends with `the previous version runs again`, nothing is lost: paste it to the agent.

If it says `Do not install again yet`, the new version has not answered within a minute. It may only be slow. Paste:

```sh
cd ~/Projects/NERV/hobo && npm run service -- status
```

`Hobo is running` and nothing about missing data: the update worked, nothing more to do. Anything else: go back to the data and the version from before the update. Paste:

```sh
npm run service -- restore && npm run service -- status
```

Expected: `Back to the data from before the update:` with your numbers, then the numbers of the data it replaced and where that is kept (nothing is deleted), then twice `Hobo is running`. Paste both outputs to the agent before any other install.

If it says `data is missing`, the new version runs but has fewer places, trips or images than before. Did you delete them yourself just now? Then paste `npm run service -- keep`. If not, go back with the `restore` line above.

If `status` says `An update or a restore is not finished`, paste the `restore` line again.

If `restore` itself ends with an error, your data is still there: the snapshot in `~/.hobo/before-update/backups`, and the present data in `~/.hobo/data` or `~/.hobo/data.failed-…`. Paste the same command once more; if it fails again, stop, delete nothing, and paste the error to the agent.

## Later

After a new Hobo version, steps 1 and 2 again update it, and step 2 then says `Kept the service's data`. `npm run service -- uninstall` removes the service and keeps the data in `~/.hobo/data`. `npm run server` still works for development, on the old copy in `server/data`: what you change there does not reach the service or NERV.
