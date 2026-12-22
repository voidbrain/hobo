# F-037-T02: install the Hobo service and connect it to NERV

Half an hour, in a Terminal on the Mac that runs NERV. Your current Hobo data is copied, never changed or deleted. If a step prints something else than expected, stop and paste it to the agent.

Before you start:

- NERV sends what it reads from Hobo to the chat model it uses: place names, descriptions and coordinates, and for a trip its name, dates, start and end. If that model is in the cloud, they leave the Mac. Your notes and private notes are never sent.
- Your home is the exception, once you choose it in step 4: the model reads only the word `Home`, without its name, details or coordinates, and distances to and from it are rounded to 10 km and 15 minutes.
- That protection starts when you press **Use as home** and ends if you press **Remove as home**: before and after, your home is sent like any other place, with its name and coordinates. So do step 4 before step 5.
- Even then the model can see: your home's name if you wrote it in a trip's name or in another place's description; how long you stay at home, inside a trip's total time; and which trips use it.
- Once NERV is connected, adding a place at exactly your home's point, or with its name, would confirm to the model that it guessed right. NERV asks you before each such change (step 6): refuse one that you did not ask for.
- Only home is protected. Another private address, such as a friend's house, is sent with its name and coordinates when it is a saved place or a trip's start or end. If you do not want that, delete it from Hobo or save it with a point nearby.
- The service's data has no backup outside this Mac until you do [the iCloud Drive steps](f-019-t03-icloud-copy.md) (F-019-T03). Until then the start page and `status` warn you, and keep the original `server/data` folder.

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

   Expected: `Hobo is running`, the commit of step 1, the same numbers and `WARNING: No copy found in the iCloud Drive folder: the backup key is not set.`; the start page shows those numbers of places and trips, and each link opens them. Use this address from now on.

4. Choose your home, before NERV is connected. On the page of step 3 open **Places**; if your home is not in the list, add it with **Add place**. Press **Use as home** next to it.

   Expected: a **Home** tag next to its name and `… is now home. New trips start and end there.` Trips you already saved from the same place are covered too; a trip whose start is your home typed as a **Custom name** is covered only if the name (capitals and extra spaces do not matter) or the exact point is the same, so look at your trips once. Any other saved place with your home's name is hidden as `Home` too.

5. Connect NERV. Paste:

   ```sh
   nerv tools add hobo http://127.0.0.1:4330/mcp
   nerv tools grant hobo/list_places
   nerv tools grant hobo/get_trip
   nerv tools grant hobo/trip_totals
   nerv tools grant hobo/hobo_find_place
   ```

   Expected: `MCP server hobo added.`, then four lines `hobo.… granted as a read (Pattern Green), EVA-00.`

6. Let NERV propose changes, each on an approval card. Paste:

   ```sh
   nerv tools grant hobo/hobo_add_place_to_trip --effect irreversible
   nerv tools grant hobo/hobo_set_place_image --effect irreversible
   ```

   Expected, twice: `granted as irreversible (Pattern Blue: you approve each call on a card), EVA-01.` Do not use another `--effect`: only this one always asks you.

7. Ask NERV. Paste:

   ```sh
   nerv chat "Quali posti ho salvato in Hobo?"
   ```

   Expected: a line with `hobo.list_places`, then an answer in Italian that names the places you see in step 3, your home only as `Home` or `Casa` (or says there are none, if there are none), without an approval card.

8. Restart the Mac when it suits you, log in, and paste:

   ```sh
   cd ~/Projects/NERV/hobo && npm run service -- status
   ```

   Expected: `Hobo is running`, the same numbers.

Then tell the agent: `F-037-T02 done`, with the output of steps 2 and 7 (numbers only, no place names needed).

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
