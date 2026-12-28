# SoreLoser

A workout app that plans each strength session around what you have recovered from, what hurts and how hard you rode. It runs in the phone's browser, installs to the home screen, and has no account, server or subscription.

## What it does

- **Plans sessions** from your goal, days, equipment, recovery and recent loads, and logs them set by set.
- **Starts at a sensible weight.** Sex, height, body weight and experience set the first weight for a lift, and from then on it goes by what you lifted.
- **Works around injuries.** Hurt muscles and joints rest, and sourced rehab moves take their place as the pain allows.
- **Keeps people apart.** Up to four people share a phone, each with their own plan, log, injuries and body weight.
- **Counts rides and classes.** Log one by hand, from a photo of a Peloton summary, or from Apple Health text. A brought-in workout is never saved until you say whose it was.
- **Plans legs around hard rides.** They wait a day or go lighter, the reason is shown, and one tap undoes it.
- **Tracks the week.** Hard sets for each muscle, and easy and hard cardio minutes, each against a published target.
- **Says when reps are for each side.** One-arm rows, split squats, most rehab moves and any custom move you mark that way.
- **Rings when a rest is over,** over your music, while the app is on screen. The phone stays awake until then.
- **Updates itself.** A new version comes in within a minute or two of being published, and a workout under way stays where it was.
- **Shows the movement.** Every move is animated from two sides, with the muscle at work in red, and explained in three short lines: set up, move, watch.

## Privacy

Everything stays in the browser on the phone that logged it. Nothing is uploaded, and photos are read on the phone.

- Two phones do not sync. A backup file moves a log from one to the other.
- Every GitHub Pages site under the same `name.github.io` address shares browser storage, so another page published there could read the log. Use a custom domain if that matters.
- A backup file is plain text and includes body details and injuries. Don't put one in this repository.

## Backups

The app keeps up to ten automatic copies on the phone, which undo a mistake. They go if the browser's data is cleared, so it also reminds you to save a file: tap **Save backup**, then **Save to Files** and iCloud Drive. A web app can't do that last part by itself.

To bring a log in, including one from an earlier version of this app, use **I have a backup file** on the welcome screen, or **You**, then **Bring one in**.

On an iPhone, open the site in Safari and add it to the home screen before logging anything. Safari can clear a site's data after seven days of use without a visit, and the home-screen app keeps its own separate log.

## Run it

Needs Node 22.

```
npm ci
npm run dev
```

`npm test` runs the tests, `npm run lint` checks the code, and `npm run build` writes the site to `dist`.

## Publish it

1. In the repository, open **Settings**, then **Pages**, and set the source to **GitHub Actions**.
2. Push to `main`. The workflow in `.github/workflows/pages.yml` tests, builds and publishes.

Phones that already have the app open pick the new version up by themselves. `src/lib/update.ts` compares the build with `version.json` when the app opens, when someone comes back to it, and once a minute. It waits while a rest timer runs, a sheet is open, the keyboard is up or something typed isn't saved, then reloads to the same screen.

A repository named `soreloser` ends up at `https://<owner>.github.io/soreloser/`. The build uses relative addresses, so any other name works too.

## Where things are

| Path | What it holds |
| --- | --- |
| `src/app.ts` | The app's name and storage keys. The name is changed here and nowhere else in the code. |
| `src/lib/fitness/engine.ts` | Planning, loads and recovery |
| `src/lib/fitness/loads.ts` | First weights, from sex, height, body weight and what was lifted |
| `src/lib/fitness/rides.ts` | Hard rides and leg days, cardio goal |
| `src/lib/fitness/weekly.ts` | Weekly sets and their target |
| `src/lib/fitness/injuries.ts`, `rehab.ts`, `rehab-moves.ts` | Injuries and rehab, with sources |
| `src/lib/fitness/people.ts`, `store.ts` | Each person's log, and everything that changes it |
| `src/lib/update.ts` | Moving onto a new version without losing anything |
| `src/lib/backup` | Backup files and automatic copies |
| `src/lib/photo` | Reading Peloton photos and Apple Health text |
| `src/lib/moves` | The drawings, and the list of moves without one |

Rules worth keeping:

- A photo or pasted workout is not saved until someone is picked.
- Class minutes are never added to sets.
- Look at a new drawing from both sides, at the start and the finish, before it goes out.
- An explanation keeps everything needed to do the move safely. Shorten the words, not the content.
- Anything a screen holds that isn't saved yet carries `data-draft`, so an update waits for it.
- Storage keys stay as they are when the name changes, or saved logs disappear.

## Where the numbers come from

- **Weekly sets:** the American College of Sports Medicine's 2026 position stand on resistance training ([open copy](https://pmc.ncbi.nlm.nih.gov/articles/PMC12965823/)). Lifts count half for the muscles that only help, after Pelland and colleagues' work on training volume.
- **First weights:** strength is scaled to body weight to the power of 0.67 ([Sports Medicine, 2002](https://rd.springer.com/article/10.2165/00007256-200232100-00002)). Women are taken as about 52 percent as strong as men in the upper body and 66 percent in the lower, from [a small 1993 study](https://pubmed.ncbi.nlm.nih.gov/8477683/) of 16 people. The base weights, the height cap and the 15 percent taken off a first try are this app's own.
- **Going up:** the American College of Sports Medicine's [2009 position stand](https://pubmed.ncbi.nlm.nih.gov/19204579/) suggests steps of 2 to 10 percent. Where the next weight is a bigger jump, reps go up first.
- **Cardio minutes:** the [CDC's guidelines for adults](https://www.cdc.gov/physical-activity-basics/guidelines/adults.html), where a hard minute counts as two. The split between easy and hard is this app's own.
- **Hard rides and legs:** Sporer and Wenger (2003) found leg strength still down 8 hours after hard cycling and back by 24, with bench press unaffected. The size of the lighter day, 10 percent less weight and one set fewer, is this app's own.
- **Rehab:** each move links to its source in the app. Most sources only ask for the sore side, so doing the other side too is this app's own.

It is not medical advice. Stop if something hurts, and see a professional if pain is severe or getting worse.

## Not checked yet

- The share sheet and home-screen install on an iPhone.
- Photos of a bike's own screen, such as a Stryde's. Those numbers are typed in.

## License

No license has been chosen for this app, so all rights are reserved. Third-party parts are listed in [THIRD_PARTY.md](THIRD_PARTY.md).
