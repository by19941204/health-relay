// Opens an export of the iPhone Health app inside the browser and saves parts of it as CSV.
// Nothing is uploaded: this file makes no network requests, and the page's own rules block them.
(() => {
"use strict";
const $ = id => document.getElementById(id), T = JSON.parse($("texts").textContent), N = new Intl.NumberFormat(document.documentElement.lang);
const say = (text, bad) => { $("state").textContent = text; $("state").classList.toggle("bad", !!bad); };
const fill = (t, o) => t.replace(/\{(\w+)\}/g, (_, k) => o[k]);
const pause = () => new Promise(r => setTimeout(r));
let source = null, run = 0;

// ---- finding the XML file, in a ZIP or alone ----
const bytes = async (f, a, b) => new DataView(await f.slice(a, b).arrayBuffer());
async function locate(file) {
  const h = await bytes(file, 0, 4);
  if (h.byteLength < 4 || h.getUint32(0, true) !== 0x04034b50) return { file, start: 0, size: file.size, packed: false };
  const from = Math.max(0, file.size - 66000), t = await bytes(file, from, file.size); let e = -1;
  for (let i = t.byteLength - 22; i >= 0; i--) if (t.getUint32(i, true) === 0x06054b50) { e = i; break; }
  if (e < 0) throw Error("zip");
  let count = t.getUint16(e + 10, true), size = t.getUint32(e + 12, true), at = t.getUint32(e + 16, true);
  if (count === 0xffff || size === 0xffffffff || at === 0xffffffff) {
    if (e < 20 || t.getUint32(e - 20, true) !== 0x07064b50) throw Error("zip");
    const p = Number(t.getBigUint64(e - 12, true)), z = await bytes(file, p, p + 56);
    if (z.getUint32(0, true) !== 0x06064b50) throw Error("zip");
    count = Number(z.getBigUint64(32, true)); size = Number(z.getBigUint64(40, true)); at = Number(z.getBigUint64(48, true));
  }
  const c = await bytes(file, at, at + size); let best = null;
  for (let i = 0, k = 0; k < count && i + 46 <= c.byteLength && c.getUint32(i, true) === 0x02014b50; k++) {
    const n = c.getUint16(i + 28, true), x = c.getUint16(i + 30, true), m = c.getUint16(i + 32, true);
    const name = new TextDecoder().decode(new Uint8Array(c.buffer, i + 46, n));
    let big = c.getUint32(i + 24, true), small = c.getUint32(i + 20, true), head = c.getUint32(i + 42, true);
    for (let j = i + 46 + n, end = j + x; j + 4 <= end; j += 4 + c.getUint16(j + 2, true)) if (c.getUint16(j, true) === 1) {
      let q = j + 4; const next = () => { const v = Number(c.getBigUint64(q, true)); q += 8; return v; };
      if (big === 0xffffffff) big = next(); if (small === 0xffffffff) small = next(); if (head === 0xffffffff) head = next();
    }
    if (/\.xml$/i.test(name) && !/cda/i.test(name) && (!best || big > best.big)) best = { big, small, head, method: c.getUint16(i + 10, true), locked: c.getUint16(i + 8, true) & 1 };
    i += 46 + n + x + m;
  }
  if (!best || best.locked || (best.method !== 0 && best.method !== 8)) throw Error("zip");
  if (best.method === 8 && typeof DecompressionStream === "undefined") throw Error("old");
  const l = await bytes(file, best.head, best.head + 30), start = best.head + 30 + l.getUint16(26, true) + l.getUint16(28, true);
  return { file, start, size: best.small, packed: best.method === 8 };
}

// ---- reading it piece by piece, so that a file of several gigabytes needs little memory ----
const TAG = /<(\/?)(Record|Correlation|WorkoutStatistics|Workout|ActivitySummary|HealthData)\b((?:[^<>"]|"[^"]*")*)>/g;
const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const attr = (s, n) => { const k = " " + n + '="', i = s.indexOf(k); if (i < 0) return ""; const a = i + k.length, v = s.slice(a, s.indexOf('"', a));
  return v.includes("&") ? v.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (m, x, d, w) => x ? String.fromCodePoint(parseInt(x, 16)) : d ? String.fromCodePoint(+d) : ENT[w] ?? m) : v; };
async function read(src, id, onItem) {
  let done = 0, shown = 0, buf = "", inside = false, workout = null, found = false;
  const count = new TransformStream({ transform(c, k) { done += c.byteLength; k.enqueue(c); } });
  let st = src.file.slice(src.start, src.start + src.size).stream().pipeThrough(count);
  if (src.packed) st = st.pipeThrough(new DecompressionStream("deflate-raw"));
  const r = st.getReader(), dec = new TextDecoder();
  const work = text => {
    TAG.lastIndex = 0;
    for (let m; (m = TAG.exec(text));) {
      const [, close, tag, a] = m, single = a.endsWith("/");
      if (tag === "HealthData") found = true;
      else if (tag === "Correlation") inside = !close && !single; // its entries stand in the file a second time on their own
      else if (tag === "Record") { if (!close && !inside) onItem("R", a); }
      else if (tag === "ActivitySummary") { if (!close) onItem("A", a); }
      else if (tag === "WorkoutStatistics") { if (workout && !close) workout.stats.push(a); }
      else if (close) { if (workout) onItem("W", workout.a, workout.stats); workout = null; }
      else if (single) onItem("W", a, []);
      else workout = { a, stats: [] };
    }
  };
  for (;;) {
    const { value, done: end } = await r.read();
    if (id !== run) { r.cancel().catch(() => {}); throw Error("stopped"); }
    buf += end ? dec.decode() : dec.decode(value, { stream: true });
    const cut = end ? buf.length : buf.lastIndexOf("<");
    if (cut > 0) { work(buf.slice(0, cut)); buf = buf.slice(cut); }
    if (!found && done > 4e6) { r.cancel().catch(() => {}); throw Error("other"); }
    if (end) break;
    const now = performance.now(); if (now - shown > 120) { shown = now; $("bar").value = src.size ? done / src.size : 0; await pause(); }
  }
  if (!found) throw Error("other");
}

// ---- names ----
const bare = t => t.replace(/^HK(Quantity|Category|Data|Correlation)TypeIdentifier|^HKDataType|^HKWorkoutActivityType/, "");
const words = t => { const s = bare(t).replace(/^Apple(?=[A-Z])/, "").replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2"); return s.charAt(0) + s.slice(1).replace(/\b[A-Z][a-z]/g, x => x.toLowerCase()); };
const own = s => (" " + s).slice(1); // a copy that does not keep the big piece of text it came from in memory
const nameOf = k => T.names[k] || words(k);

// ---- first look: what is in the file ----
async function look(src) {
  const id = ++run, all = new Map(); source = src; $("result").hidden = true; $("bar").hidden = false; $("bar").value = 0; say(T.reading);
  await read(src, id, (kind, a) => {
    const k = kind === "R" ? bare(attr(a, "type")) : kind === "W" ? "Workouts" : "ActivityRings", d = (kind === "A" ? attr(a, "dateComponents") : attr(a, "startDate")).slice(0, 10);
    const s = all.get(k); if (!s) all.set(k, { n: 1, a: d, b: d }); else { s.n++; if (d < s.a) s.a = d; if (d > s.b) s.b = d; }
  });
  $("bar").hidden = true; if (!all.size) return say(T.empty, true);
  const order = Object.keys(T.names), rank = k => { const i = order.indexOf(k); return i < 0 ? 999 : i; };
  const rows = [...all].sort((x, y) => rank(x[0]) - rank(y[0]) || nameOf(x[0]).localeCompare(nameOf(y[0])));
  const count = document.querySelector("#result thead th:nth-child(2)").textContent;
  $("rows").replaceChildren(...rows.map(([k, s]) => {
    const tr = document.createElement("tr"), b = document.createElement("button"); b.type = "button"; b.textContent = T.save; b.setAttribute("aria-label", T.save + ": " + nameOf(k)); b.onclick = () => save(k).then(ok => { if (ok) b.textContent = T.done; }).catch(fail);
    const when = document.createElement("span"); when.append((s.a + " – " + s.b).replace(/-/g, "\u2011")); // dates don't break inside
    for (const c of [nameOf(k), N.format(s.n), when, b]) { const td = document.createElement("td"); td.append(c); tr.append(td); } tr.children[1].dataset.label = count; return tr;
  }));
  const last = rows.map(r => r[1].b).sort().pop(), total = rows.reduce((n, r) => n + r[1].n, 0);
  $("from").value = $("to").value = ""; $("result").hidden = false; say(fill(T.found, { n: N.format(total), k: N.format(rows.length), d: last }));
}

// ---- saving one kind of data as CSV ----
const cell = v => { v = String(v); if (/^[=+@\t\r]|^-(?![\d.])/.test(v)) v = "'" + v; return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
const line = a => a.map(cell).join(",") + "\r\n", round = x => Number(x.toFixed(4));
const ms = s => Date.parse(s.slice(0, 10) + "T" + s.slice(11, 19) + s.slice(20, 23) + ":" + s.slice(23, 25)); // "2026-11-01 08:00:00 +0100"
const zone = s => s.length > 24 ? "UTC" + s.slice(20, 23) + ":" + s.slice(23, 25) : "";
const minutes = a => round((ms(attr(a, "endDate")) - ms(attr(a, "startDate"))) / 6e4) || 0;
const plain = v => v.replace(/^HKCategoryValue(SleepAnalysis|NotApplicable$)?/, "") || "";
async function save(key) {
  const id = ++run, from = $("from").value, to = $("to").value, daily = $("daily").checked; if (from && to && from > to) return say(T.dates, true);
  let parts = [], text = "\uFEFF", n = 0; const days = new Map(), put = a => { text += line(a); n++; if (text.length > 1e6) { parts.push(new Blob([text])); text = ""; } };
  $("bar").hidden = false; $("bar").value = 0; say(T.saving);
  const head = key === "Workouts" ? ["start", "end", "utcOffset", "activity", "minutes", "distance", "distanceUnit", "activeEnergy", "energyUnit", "source"]
    : key === "ActivityRings" ? ["date", "activeEnergy", "activeEnergyGoal", "energyUnit", "exerciseMinutes", "exerciseGoal", "standHours", "standGoal"]
    : daily ? null : ["start", "end", "utcOffset", "value", "unit", "source"];
  if (head) { put(head); n--; }
  await read(source, id, (kind, a, stats) => {
    if (key !== (kind === "R" ? bare(attr(a, "type")) : kind === "W" ? "Workouts" : "ActivityRings")) return;
    const s = kind === "A" ? attr(a, "dateComponents") : attr(a, "startDate"), e = attr(a, "endDate"), d = s.slice(0, 10); if ((from && d < from) || (to && d > to)) return;
    if (kind === "A") return put([d, attr(a, "activeEnergyBurned"), attr(a, "activeEnergyBurnedGoal"), attr(a, "activeEnergyBurnedUnit"), attr(a, "appleExerciseTime"), attr(a, "appleExerciseTimeGoal"), attr(a, "appleStandHours"), attr(a, "appleStandHoursGoal")]);
    if (kind === "W") {
      const stat = w => stats.find(x => attr(x, "type").includes(w)) || "", g = stat("TypeIdentifierDistance"), c = stat("ActiveEnergyBurned");
      return put([s.slice(0, 19), e.slice(0, 19), zone(s), words(attr(a, "workoutActivityType")), minutes(a), attr(g, "sum") || attr(a, "totalDistance"), attr(g, "unit") || attr(a, "totalDistanceUnit"), attr(c, "sum") || attr(a, "totalEnergyBurned"), attr(c, "unit") || attr(a, "totalEnergyBurnedUnit"), attr(a, "sourceName")]);
    }
    const unit = attr(a, "unit"), v = attr(a, "value"), from1 = attr(a, "sourceName");
    if (!daily) return put([s.slice(0, 19), e.slice(0, 19), zone(s), unit ? v : plain(v), unit, from1]);
    const num = unit ? Number(v) : NaN, isNum = Number.isFinite(num), k = d + "\u0000" + from1 + "\u0000" + (isNum ? unit : plain(v)), o = days.get(k), x = isNum ? num : minutes(a);
    if (!o) days.set(own(k), { d: own(d), from1: own(from1), isNum, what: own(isNum ? unit : plain(v)), n: 1, sum: x, min: x, max: x }); else { o.n++; o.sum += x; if (x < o.min) o.min = x; if (x > o.max) o.max = x; }
  });
  if (!head) {
    const L = [...days.values()].sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : a.from1.localeCompare(b.from1)), num = L.some(o => o.isNum);
    put(num ? ["date", "source", "unit", "entries", "sum", "average", "min", "max"] : ["date", "source", "value", "entries", "minutes"]); n--;
    for (const o of L) put(num ? [o.d, o.from1, o.what, o.n, round(o.sum), round(o.sum / o.n), o.min, o.max] : [o.d, o.from1, o.what, o.n, round(o.sum)]);
  }
  $("bar").hidden = true; if (!n) return say(T.nothing, true);
  parts.push(text); const url = URL.createObjectURL(new Blob(parts, { type: "text/csv" })), link = document.createElement("a");
  link.href = url; link.download = [key, from, to, !head && "daily"].filter(Boolean).join("_") + ".csv"; document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 6e4);
  say(fill(T.saved, { f: link.download, n: N.format(n) }) + (n > 1048575 ? " " + T.excel : "")); return true;
}

// ---- made-up data, to try the page without a file ----
function sample() {
  const p = x => String(x).padStart(2, "0"), L = [], rec = (t, u, v, a, b, s) => L.push(`<Record type="${t}" sourceName="${s}"${u ? ` unit="${u}"` : ""} creationDate="${b} +0000" startDate="${a} +0000" endDate="${b} +0000" value="${v}"/>`);
  for (let i = 0; i < 60; i++) {
    const d = new Date(Date.UTC(2026, 10, 1 + i)).toISOString().slice(0, 10), r = k => ((i * 7919 + k * 104729) % 1000) / 1000, Q = "HKQuantityTypeIdentifier";
    for (let h = 8; h < 21; h += 3) rec(Q + "StepCount", "count", Math.round(300 + r(h) * 1900), `${d} ${p(h)}:00:00`, `${d} ${p(h)}:20:00`, "Sample iPhone");
    for (let h = 7; h < 23; h += 2) rec(Q + "HeartRate", "count/min", Math.round(56 + r(h + 40) * 50), `${d} ${p(h)}:05:00`, `${d} ${p(h)}:05:00`, "Sample Watch");
    rec("HKCategoryTypeIdentifierSleepAnalysis", "", "HKCategoryValueSleepAnalysisAsleepCore", `${d} 00:${p(Math.round(r(3) * 50))}:00`, `${d} 07:${p(Math.round(r(5) * 50))}:00`, "Sample Watch");
    if (i % 7 === 2) rec(Q + "BodyMass", "kg", (67 + r(9) * 2).toFixed(1), `${d} 07:30:00`, `${d} 07:30:00`, "Sample scales");
    if (i % 5 === 1) L.push(`<Workout workoutActivityType="HKWorkoutActivityTypeRunning" duration="31" durationUnit="min" sourceName="Sample Watch" startDate="${d} 18:00:00 +0000" endDate="${d} 18:31:00 +0000"><WorkoutStatistics type="${Q}DistanceWalkingRunning" sum="${(4 + r(6) * 2).toFixed(2)}" unit="km"/></Workout>`);
  }
  return new Blob([`<?xml version="1.0"?><HealthData locale="en_GB">${L.join("\n")}</HealthData>`]);
}

const fail = e => { if (e.message === "stopped") return; $("bar").hidden = true; say(T[{ zip: "badZip", old: "oldBrowser", other: "notHealth" }[e.message]] || T.failed, true); };
const take = f => { if (f) { run++; locate(f).then(look).catch(fail); } };
$("file").onchange = e => { take(e.target.files[0]); e.target.value = ""; };
$("sample").onclick = () => take(sample());
const box = $("tool"); box.ondragover = e => { e.preventDefault(); box.classList.add("over"); }; box.ondragleave = () => box.classList.remove("over");
box.ondrop = e => { e.preventDefault(); box.classList.remove("over"); take(e.dataTransfer.files[0]); };
})();
