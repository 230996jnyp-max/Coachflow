// Picks the wger clips that are clearly the same exercise as one in CoachFlow's library, downloads them, shrinks them and writes
// public/exercise-videos/* plus src/data/exerciseVideos.ts (with the credit for each). Run: node wger-build.mjs
import { readFileSync, writeFileSync, mkdirSync, statSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url);
const FFMPEG = require("ffmpeg-static");
const REPO = fileURLToPath(new URL("../../", import.meta.url)).replace(/[\\/]$/, "").replace(/\\/g, "/");
const OUT = `${REPO}/public/exercise-videos`;
mkdirSync(OUT, { recursive: true });
const { vids, info } = JSON.parse(readFileSync("wger-meta.json", "utf8"));
const slug = (n) => "ex_" + n.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
const ours = new Set(JSON.parse(readFileSync("ours-all.json", "utf8")).map(slug));

// wger exercise id -> the CoachFlow exercise it shows (only exact matches)
const MAP = {
  73: "Bench Press (Barbell)", 75: "Bench Press (Dumbbell)", 538: "Incline Bench Press (Barbell)", 537: "Incline Bench Press (Dumbbell)",
  1694: "Chest Press (Machine)", 238: "Chest Fly (Dumbbell)", 1270: "Low Cable Fly Crossover", 194: "Chest Dip", 161: "Dumbbell Pullover",
  83: "Bent Over Row (Barbell)", 2669: "Bent Over Row (Dumbbell)", 81: "Single Arm Dumbbell Row", 448: "Pendlay Row (Barbell)", 1304: "Meadows Row (Barbell)",
  1117: "Seated Cable Row", 1725: "Seated Row (Machine)", 380: "Iso-Lateral Row (Machine)", 222: "Face Pull (Cable)",
  475: "Pull Up", 477: "Assisted Pull Up (Machine)", 355: "Lat Pulldown (Cable)", 2623: "Lat Pulldown (Machine)", 1726: "Straight Arm Pulldown (Cable)",
  184: "Deadlift (Barbell)", 507: "Romanian Deadlift (Barbell)", 630: "Sumo Deadlift (Barbell)",
  572: "Shrug (Dumbbell)", 575: "Shrug (Smith Machine)",
  687: "Overhead Press (Barbell)", 567: "Shoulder Press (Dumbbell)", 543: "Shoulder Press (Machine)",
  1731: "Front Raise (Cable)", 348: "Lateral Raise (Dumbbell)", 1744: "Lateral Raise (Machine)", 82: "Rear Delt Fly (Dumbbell)", 1775: "Reverse Fly (Machine)",
  257: "Front Squat (Barbell)", 615: "Squat (Barbell)", 1747: "Squat (Smith Machine)", 1414: "Hack Squat (Machine)", 371: "Leg Press (Machine)", 1706: "Bulgarian Split Squat (Dumbbell)",
  46: "Lunge (Barbell)", 205: "Lunge (Dumbbell)", 206: "Walking Lunge (Dumbbell)",
  365: "Lying Leg Curl (Machine)", 366: "Seated Leg Curl (Machine)", 367: "Standing Leg Curl (Machine)",
  294: "Hip Thrust (Barbell)", 1748: "Hip Abduction (Machine)", 12: "Hip Adduction (Machine)",
  622: "Standing Calf Raise (Machine)", 590: "Seated Calf Raise (Machine)",
  91: "Bicep Curl (Barbell)", 92: "Bicep Curl (Dumbbell)", 1192: "Alternating Dumbbell Curl", 95: "Bicep Curl (Cable)", 272: "Hammer Curl (Dumbbell)", 275: "Hammer Curl (Cable Rope)",
  465: "Preacher Curl (EZ-Bar)", 584: "Preacher Curl (Dumbbell)",
  1900: "Triceps Rope Pushdown", 660: "Triceps Pushdown (Cable)", 1969: "Single Arm Triceps Pushdown", 1513: "Overhead Triceps Extension (Cable)",
  211: "Overhead Triceps Extension (Dumbbell)", 246: "Skullcrusher (EZ-Bar)", 245: "Skullcrusher (Dumbbell)", 655: "Triceps Kickback (Dumbbell)", 1509: "Triceps Kickback (Cable)",
};

const entries = {};
let skipped = 0;
for (const [wid, name] of Object.entries(MAP)) {
  const id = slug(name);
  if (!ours.has(id)) { console.log("NOT IN LIBRARY:", wid, name, id); skipped++; continue; }
  const cands = vids.filter((v) => String(v.exercise) === wid);
  if (!cands.length) { console.log("NO VIDEO:", wid); skipped++; continue; }
  const v = cands.find((c) => c.is_main) ?? cands[0];
  const raw = `raw-${v.id}.mp4`;
  if (!existsSync(raw)) {
    let ok = false;
    for (let a = 0; a < 3 && !ok; a++) {
      try {
        const r = await fetch(v.video, { headers: { "User-Agent": "coachflow-build" }, signal: AbortSignal.timeout(120000) });
        if (!r.ok) throw new Error(String(r.status));
        writeFileSync(raw, Buffer.from(await r.arrayBuffer()));
        ok = true;
      } catch (e) { console.log("retry", wid, String(e).slice(0, 60)); }
    }
    if (!ok) { console.log("DOWNLOAD FAILED", v.video); skipped++; continue; }
  }
  const mp4 = `${OUT}/${id}.mp4`, jpg = `${OUT}/${id}.jpg`;
  if (!(existsSync(mp4) && existsSync(jpg))) {
  // 480px wide at most, no sound, about 12 seconds, small enough to play at once on a phone
  execFileSync(FFMPEG, ["-y", "-loglevel", "error", "-i", raw, "-t", "12", "-an", "-vf", "scale='min(480,iw)':-2,fps=24", "-c:v", "libx264", "-crf", "30", "-preset", "slow", "-pix_fmt", "yuv420p", "-movflags", "+faststart", mp4]);
  execFileSync(FFMPEG, ["-y", "-loglevel", "error", "-ss", "1", "-i", raw, "-frames:v", "1", "-vf", "scale='min(480,iw)':-2", "-q:v", "6", jpg]);
  }
  entries[id] = { name, author: v.license_author, wger: Number(wid), wgerTitle: info[wid]?.name ?? name, source: v.video };
  console.log("ok", id, (statSync(mp4).size / 1024).toFixed(0) + "KB");
}
const ts = `// Exercise demonstration clips from the open wger project (https://wger.de), made by their contributor "Goulart".
// Licence: Creative Commons Attribution-ShareAlike 4.0 (CC BY-SA 4.0), https://creativecommons.org/licenses/by-sa/4.0/
// CoachFlow shrank the clips (smaller size, no sound, first seconds only) and says so on screen next to each video.
// GENERATED by the build script; edit the credit text in ExerciseClip.tsx, not here.
export interface OpenClip {
  /** The wger exercise this clip belongs to. */
  wger: number;
  /** Who made the clip. */
  author: string;
  /** The clip's name on wger. */
  title: string;
}

export const EXERCISE_VIDEOS: Record<string, OpenClip> = ${JSON.stringify(Object.fromEntries(Object.entries(entries).map(([k, e]) => [k, { wger: e.wger, author: e.author, title: e.wgerTitle }])), null, 2)};
`;
writeFileSync(`${REPO}/src/data/exerciseVideos.ts`, ts);
writeFileSync(`${OUT}/CREDITS.txt`, `Exercise clips from wger (https://wger.de)\nAuthor: Goulart\nLicence: CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/)\nChanges: resized, compressed, no sound, first seconds only (CoachFlow)\n\n` + Object.entries(entries).map(([id, e]) => `${id}.mp4  ${e.wgerTitle}  https://wger.de/en/exercise/${e.wger}/view/  original: ${e.source}`).join("\n") + "\n");
console.log("clips:", Object.keys(entries).length, "skipped:", skipped);
