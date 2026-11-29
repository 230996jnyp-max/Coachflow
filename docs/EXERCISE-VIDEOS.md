# Exercise videos: where they come from and what you must keep doing

## What the app shows (top of an exercise screen)
1. **The coach's own clip**, if the coach added one (a client sees their own coach's clip). Coaches add it themselves under the video: "Add my own video". The coach ticks a box saying they filmed it or have the right to use it, and anyone in it agreed.
2. Otherwise a **credited open-licence clip** from the wger project (about 70 of the library's gym exercises).
3. Otherwise the muscle diagram.

The old photos and written steps from the `free-exercise-db` dataset are **switched off** (`SHOW_DATASET_PHOTOS` / `SHOW_DATASET_STEPS` in `src/lib/exerciseMedia.ts`). Its maintainer says the pictures were scraped and may not be royalty free, and the steps match a commercial bodybuilding site's wording. Do not switch them back on.

## The wger clips (licence you must follow)
- Source: https://wger.de, made by the contributor **Goulart**, licence **Creative Commons Attribution-ShareAlike 4.0** (https://creativecommons.org/licenses/by-sa/4.0/).
- You may use them commercially **if** you: credit the author, link to the licence, say you changed them, and license your changed version under CC BY-SA 4.0 too.
- The app already shows the credit under every clip ("Video: ... by Goulart from wger.de, licensed CC BY-SA 4.0. Shortened and compressed by CoachFlow."), lists it in Settings → Legal & help → Open-source credits, and `public/exercise-videos/CREDITS.txt` names every clip and its source. Keep all three if you change anything.
- The CC BY-SA licence covers **the clips only**, not the rest of CoachFlow.
- This is not legal advice. For anything bigger (a paid course, resale of the clips), ask a lawyer.

## Rebuilding the clips (only if you add or change some)
```powershell
npm i --no-save ffmpeg-static
node scripts/exercise-videos/1-fetch-wger-meta.mjs   # lists wger's videos and exercise names -> wger-meta.json (run it in the folder it is in)
node scripts/exercise-videos/2-build-clips.mjs       # downloads, shrinks (480px, no sound, 12 s), writes public/exercise-videos and src/data/exerciseVideos.ts
```
The table inside `2-build-clips.mjs` (wger exercise id to CoachFlow exercise) is the only judgement call: add a line only when the clip is clearly the same exercise. It also needs `ours-all.json` (the list of CoachFlow exercise names, from `src/data/exercises.ts`).

## Coach clips
- Stored in the `exercise_clips` table (video as base64), at most **4 MB, 25 seconds, 40 clips per coach**. The phone shrinks any video first (about 640 px, no sound).
- Only the coach and that coach's clients can watch a clip. Deleting the coach's account (or the clip) erases it.
- The privacy policy and terms mention coach videos.
