import { CARDS, newGame, reduce, needsTarget, canPlay, type State, type Action, type Setup } from "../src/zitting/logic";
import { CHARACTERS, STEPS, newPro, applyBonus, senateSetup, trialSetup } from "../src/zitting/proloog";
let MODE = "senaat";
function setupFor(seed: number): Setup {
  if (MODE === "proces") return trialSetup();
  let p = newPro(); let r = seed;
  const pick = <T,>(a: T[]) => a[(r = (r * 1103515245 + 12345) >>> 0) % a.length];
  p = applyBonus(p, pick(CHARACTERS).bonus);
  for (const st of STEPS) if (st.options.length) p = applyBonus(p, pick(st.options).bonus);
  p = applyBonus(p, { skills: { faam: 1 } });
  return senateSetup(p);
}

const f = (l: number) => (l >= 2 ? 1 : l === 1 ? 0.65 : l === 0 ? 0 : l === -1 ? -0.65 : -1);
function value(s: State, scandalW: number) {
  let v = 0;
  for (const g of s.groups) v += g.votes * (f(g.lean) + Math.min(g.pledge, 3) * 0.08);
  v -= s.scandal * scandalW;
  v += s.speech * 6;
  return v;
}
function moves(s: State, gang: boolean): Action[] {
  const out: Action[] = [];
  for (const h of s.hand) {
    const c = CARDS[h.id];
    for (const mode of (gang ? ["zaal", "gang"] : ["zaal"]) as ("zaal" | "gang")[]) {
      if (canPlay(s, c, mode)) continue;
      const n = needsTarget(c, mode);
      if (n === "group") for (const g of s.groups) out.push({ type: "PLAY", uid: h.uid, mode, target: g.id });
      else if (n === "intent") s.intents.forEach((it, i) => { if (!it.cancelled) out.push({ type: "PLAY", uid: h.uid, mode, intent: i }); });
      else out.push({ type: "PLAY", uid: h.uid, mode });
    }
  }
  return out;
}
// evaluate a move by also simulating end of turn effects of intents (approx: apply END_TURN on a copy)
function score(s: State, a: Action, w: number) {
  const n = reduce(s, a);
  if (n === s) return -1e9;
  const e = reduce(n, { type: "END_TURN" });
  return value(e, w) + n.ap * 3;
}
function run(seed: number, gang: boolean, smart: boolean, W = 12) {
  let s = newGame(seed, setupFor(seed));
  const pick = smart ? s.prepOffer.slice(0, 2) : s.prepOffer.slice(0, 2);
  if (s.phase === "prep") { for (const id of pick) s = reduce(s, { type: "PREP_PICK", id }); s = reduce(s, { type: "BEGIN" }); }
  while (s.phase === "play") {
    for (let guard = 0; guard < 20; guard++) {
      const base = value(reduce(s, { type: "END_TURN" }), gang ? W : 0) + s.ap * 3;
      let best: Action | null = null, bv = base;
      for (const m of moves(s, gang)) { const v = score(s, m, gang ? W : 0); if (v > bv) { bv = v; best = m; } }
      if (!best) break;
      s = reduce(s, best);
    }
    s = reduce(s, { type: "END_TURN" });
  }
  return s;
}
for (const m of ["proces", "senaat"]) { MODE = m; console.log(m);
const pols: [string, boolean, number][] = [["alleen zaal", false, 0], ["wandelgang roekeloos", true, 12], ["wandelgang voorzichtig", true, 35]];
for (const [name, gang, W] of pols) {
  let wins = 0, margin = 0, sc = 0; const N = 400;
  for (let i = 0; i < N; i++) { const s = run(i * 7919 + 13, gang, true, W); if (s.result!.won) wins++; margin += s.result!.you - s.result!.cato; sc += s.scandal; }
  console.log(name.padEnd(24), "winst", (wins / N * 100).toFixed(0) + "%", "marge", (margin / N).toFixed(0), "schandaal", (sc / N).toFixed(1));
}
}
