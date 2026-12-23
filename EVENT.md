# Club Z13 event night: running HvZ Christmas Survivors for ~30 people

This is the plan for putting the game on everyone's phone at the club event, with one shared
leaderboard up on a TV or projector. Total setup is about 20 minutes, a week before.
Everything is free: GitHub Pages hosts the game and a Firebase Realtime Database holds the scores.

## The shape of it

```
 30 phones ──play──> https://<you>.github.io/hvz/?event        (static site, GitHub Pages)
     │                                                        
     └─ each finished run POSTs {name, sec, mode, stage, char...} ──> Firebase RTDB /scores
                                                                    /vault/<name>/<secret> (Brains, unlocks)
 TV / projector ──> https://<you>.github.io/hvz/?board&event  (reads /scores every 8 s)
```

* No server to babysit: GitHub serves files, Firebase stores JSON.
* 30 players x maybe 20 runs each = 600 tiny records. The free Firebase tier (1 GB stored,
  10 GB/month download, 100 live connections) is far more than enough.
* If the Wi-Fi or Firebase dies, the game keeps working: scores fall back to each phone's own
  board, and the end screen says "(this device)". Nothing breaks mid-run.

## 1. Put the game online (GitHub Pages), one time

1. Make a free GitHub account if you don't have one, then **New repository**, name it e.g. `hvz`,
   **Public**, no README.
2. In this folder:
   ```powershell
   git remote add origin https://github.com/<you>/hvz.git
   git push -u origin main
   ```
3. On GitHub: **Settings -> Pages -> Build and deployment -> Deploy from a branch -> `main` / `(root)` -> Save.**
4. About a minute later the game is at `https://<you>.github.io/hvz/`. Open it on your own phone to check.

Updating later is just `git push`. Phones pick it up on reload.

## 2. Shared leaderboard + saves (Firebase), one time

1. Go to console.firebase.google.com and **Add project** (name it e.g. `clubz13-hvz`; Analytics off).
2. **Build -> Realtime Database -> Create database**, pick the US location, then **Start in locked mode**.
3. **Rules** tab: paste these rules and **Publish**. They let anyone post a score or save but stop
   junk: scores must look like scores, and nobody can wipe the whole list.
   ```json
   {
     "rules": {
       "scores": {
         ".read": true,
         ".indexOn": ["sec"],
         "$id": {
           ".write": "!data.exists()",
           ".validate": "newData.hasChildren(['name','sec']) && newData.child('name').isString() && newData.child('name').val().length <= 16 && newData.child('sec').isNumber() && newData.child('sec').val() >= 0 && newData.child('sec').val() <= 1000000"
         }
       },
       "saves": {
         "$name": { ".read": true, ".write": false }
       },
       "vault": {
         "$name": {
           "$secret": {
             ".read": true,
             ".write": "newData.exists() && (data.exists() || !root.child('vault').child($name).exists())",
             ".validate": "$name.length <= 16 && $secret.length === 32 && newData.hasChildren(['brains','rev']) && newData.child('brains').isNumber() && newData.child('brains').val() >= 0 && newData.child('rev').isNumber()"
           }
         }
       },
       "claimed": {
         "$name": {
           ".read": true,
           ".write": "!data.exists() && newData.val() === true && root.child('vault').child($name).exists()"
         }
       },
       "runs": {
         ".read": true,
         "$id": {
           ".write": "!data.exists()",
           ".validate": "newData.hasChildren(['sec','v']) && newData.child('sec').isNumber() && newData.child('sec').val() >= 0 && newData.child('sec').val() <= 3600"
         }
       },
       "bugs": {
         ".read": false,
         "$id": {
           ".write": "!data.exists() && newData.exists()",
           ".validate": "newData.hasChildren(['v','date','msg']) && newData.child('v').isString() && newData.child('v').val().length <= 12 && newData.child('date').isNumber() && newData.child('msg').isString() && newData.child('msg').val().length <= 400 && (!newData.child('shot').exists() || (newData.child('shot').isString() && newData.child('shot').val().length <= 130000)) && (!newData.child('info').exists() || (newData.child('info').isString() && newData.child('info').val().length <= 5000))",
           "$other": { ".validate": "$other === 'v' || $other === 'date' || $other === 'msg' || $other === 'shot' || $other === 'info'" }
         }
       }
     }
   }
   ```
   `".indexOn": ["sec"]` lets the board download only the top 300 runs instead of everything.
   `vault` (V24) holds the online saves, one per name, at an address made from the name and its PIN. Nobody can list the
   addresses, a name can only get one, and a save can be changed but not erased. `claimed` lists which names have a PIN.
   `saves` are the open saves from before V24: read only now, and picked up when somebody sets a PIN for that name.
   **Forgotten PIN:** in the console under **Data**, delete the name under both `vault` and `claimed`. The next person to
   use the name sets a new PIN. Progress on their own device is kept; progress that was only online is lost.
   A PIN stops mix-ups and pranks. It does not stop somebody who writes a program to try all 10,000.
   `runs` holds the anonymous run stats (no names) that `stats.html` reads.
   `bugs` (V19) holds the bug reports from REPORT A BUG: anyone can add one, nobody can read them through the game or the
   web. Only you see them, in the console under **Data -> bugs** (`msg` = the comment, `shot` = the picture: paste it into a
   browser address bar, `info` = version, map, phone, sound). Delete old ones there. Until this rule is published, reports wait
   on the player's phone (the last three) and are sent later.
4. Copy the database URL shown at the top of the Data tab (looks like
   `https://clubz13-hvz-default-rtdb.firebaseio.com`) into `config.js`:
   ```js
   leaderboard: { ..., remoteUrl: 'https://clubz13-hvz-default-rtdb.firebaseio.com', ... }
   ```
   and, optionally, the short address you want on the projector:
   ```js
   event: { joinUrl: '<you>.github.io/hvz' },
   ```
5. `git commit -am "event config" && git push`.

**Test it:** play a 30-second run on your phone, then open `.../?board` on a laptop. Your name
should appear within 8 seconds, and the end screen should say "(shared)".

## 3. Night-of settings

| Want | How |
| --- | --- |
| Every stage open from the start (nobody stuck on the Backyard) | Hand out the link with **`?event`**: `https://<you>.github.io/hvz/?event`. Or Settings -> "Unlock all stages" = 1, or `stages.unlockAll: 1` in `config.js` for everyone. |
| Projector / TV leaderboard | `https://<you>.github.io/hvz/?board&event` in a full-screen browser (F11). It refreshes every 8 s, shows the Club Z13 logo, the join address, both boards (tap UPGRADES / HARDCORE) and a "JUST IN" column of the latest runs on wide screens. |
| Getting 30 phones there fast | Make a QR code of the `?event` link (any free QR generator, or the share menu in Chrome / Safari: "Create QR code"). Print it or put it on a slide next to the board. |
| A fair "event" competition | Use the **HARDCORE** board: no upgrades, no unlocks, Survivor only, so a new player's phone has the same chances as a regular's. Upgrades is the "for fun" board. |
| Shorter rounds so the line moves | Settings -> "Run length (s)" (default 600 = 10 minutes) and "Zanta arrives (s)". Change it in `config.js` and push if you want it on every phone. |
| Sound | Phones start muted until the first tap (browser rule). M or the speaker button toggles music; Settings has separate music and effects volumes. Remind people the iPhone ringer switch silences web audio. |

### Names

* Names are the player's identity for the board **and** for their saved Brains/unlocks: same name =
  same progress on any phone. Suggest **first name + last initial** (`Sam K`), 16 characters max.
* It is a club night, not a bank: anyone typing your name gets your save. That's fine here.
  Don't reuse this database for anything public.

## 4. Running the night

1. Before doors: open the `?board&event` screen, play one run yourself so the board isn't empty.
2. Put the QR code up. Tell people: tap the link, type a name, hit PLAY. Landscape or portrait both work;
   on iPhone, **Share -> Add to Home Screen** gives a full-screen app with no browser bars.
3. Prize ideas: longest Hardcore survival, most humans tagged as a zombie (the "tags" column),
   first to beat Zanta, best run on each stage (the board shows the stage under each run).
4. If the board ever shows "This device (shared board unavailable)", the projector lost the
   internet or Firebase. Scores already posted are safe; reload the board page when Wi-Fi is back.

## 5. After the event

* Export: Firebase console -> Realtime Database -> ⋮ -> **Export JSON** (keep the hall of fame).
* Reset the board for next time: delete the `scores` node in the console (saves can stay).
* Lock it down: set rules to `{ "rules": { ".read": false, ".write": false } }`, or delete the project.

## Checklist

- [ ] Repo pushed, Pages on, game loads on an iPhone and an Android phone
- [ ] Firebase database created, rules published, `remoteUrl` in `config.js`, pushed
- [ ] Test run shows on `?board` within 8 s
- [ ] `event.joinUrl` set; QR code made for `...?event`
- [ ] Projector laptop: `?board&event`, full screen, sleep/screensaver off
- [ ] Decide run length + which board the prizes use
