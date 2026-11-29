import { writeFileSync } from "node:fs";
const H = { "User-Agent": "coachflow-research" };
const get = async (u) => { for (let i = 0; i < 4; i++) { try { const r = await fetch(u, { headers: H, signal: AbortSignal.timeout(30000) }); if (r.ok) return r.json(); } catch {} await new Promise((r) => setTimeout(r, 800)); } return null; };
let vids = [], u = "https://wger.de/api/v2/video/?limit=100";
while (u) { const d = await get(u); vids = vids.concat(d.results); u = d.next; }
const ids = [...new Set(vids.map((v) => v.exercise))];
const info = {};
let next = 0;
async function worker() { while (next < ids.length) { const id = ids[next++]; const d = await get(`https://wger.de/api/v2/exerciseinfo/${id}/`); if (d) info[id] = { name: (d.translations.find((t) => t.language === 2) ?? d.translations[0])?.name ?? "?", cat: d.category?.name, muscles: (d.muscles ?? []).map((m) => m.name_en || m.name), equipment: (d.equipment ?? []).map((e) => e.name), uuid: d.uuid }; } }
await Promise.all(Array.from({ length: 5 }, worker));
writeFileSync("wger-meta.json", JSON.stringify({ vids, info }, null, 1));
console.log("videos", vids.length, "exercises", ids.length, "named", Object.keys(info).length);
