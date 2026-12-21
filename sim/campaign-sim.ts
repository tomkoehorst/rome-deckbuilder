declare const process: { env: Record<string, string | undefined> };
import { newWorld, wreduce, actionsFor, LAWS, CHARS, BUILDS, PROV_INFO, canUpgrade, deckOf, relicsOf, tries, type World } from "../src/campaign/world";
import { planCount, PLAN_IDS, type Offer } from "../src/campaign/deck";
import { buildEncounter } from "../src/campaign/encounters";
import { newGame, reduce, CARDS, needsTarget, canPlay, type State } from "../src/zitting/logic";

const f = (l: number) => l * 0.2;
function value(s: State) { let v = 0; for (const g of s.groups) v += g.votes * (f(g.lean) + Math.min(g.pledge, 3) * 0.08); return v - s.scandal * +(process.env.SW ?? 10) + s.speech * 6; }
function moves(s: State) {
  const out: any[] = [];
  for (const h of s.hand) { const c = CARDS[h.id];
    for (const mode of ["zaal", "gang"] as const) { if (canPlay(s, c, mode)) continue; const n = needsTarget(c, mode);
      if (n === "group") for (const g of s.groups) out.push({ type: "PLAY", uid: h.uid, mode, target: g.id });
      else if (n === "intent") s.intents.forEach((it, i) => { if (!it.cancelled && it.kind !== "expose") out.push({ type: "PLAY", uid: h.uid, mode, intent: i }); });
      else out.push({ type: "PLAY", uid: h.uid, mode }); } }
  return out;
}
function playZitting(st: State, _r: () => number): State {
  let s = st;
  if (s.phase === "prep") { for (const id of s.prepOffer.slice(0, 2)) s = reduce(s, { type: "PREP_PICK", id }); s = reduce(s, { type: "BEGIN" }); }
  if (s.phase === "prep") throw new Error("vastgelopen in de voorbereiding");
  while (s.phase === "play") {
    for (let g = 0; g < 20; g++) {
      if (process.env.BOT === "novice") {
        // Een beginner: speelt de eerste kaart die kan, zaalkant, zonder te rekenen
        const ms = moves(s).filter((m) => m.mode === "zaal");
        if (!ms.length) break;
        s = reduce(s, ms[Math.floor(_r() * ms.length)]); continue;
      }
      let best: any = null, bv = value(reduce(s, { type: "END_TURN" })) + s.ap * 3;
      for (const m of moves(s)) { if (process.env.BOT === "zaal" && m.mode === "gang") continue; const n = reduce(s, m); if (n === s) continue; const v = value(reduce(n, { type: "END_TURN" })) + n.ap * 3; if (v > bv) { bv = v; best = m; } }
      if (!best) break; s = reduce(s, best);
    }
    s = reduce(s, { type: "END_TURN" });
  }
  return s;
}

// Beloning na een overwinning. MODE=skip slaat alles over (zoals vroeger), MODE=pick kiest alleen,
// standaard kiest de bot een kaart en verbetert er daarna een.
const MODE = process.env.MODE ?? "full";
const worth = (id: string) => { const c = CARDS[id]; const z = c.zaal; return (z.sway ?? 0) * 2 + (z.swayAppeal ?? 0) * 4 + (z.pledge ?? 0) * 1.5 + (z.draw ?? 0) + (z.ap ?? 0) * 1.5 + (z.cancel ? 2 : 0) - c.cost + (id.endsWith("+") ? 1 : 0) + (z.swayPerScandal ?? 0) * 1.5 + (z.swayPerPlayed ?? 0) * 2 + (z.swayPerDenarii ?? 0) * 2 + (z.cashPledge ?? 0) * 2 + (z.swayAll ?? 0) * 4 + (z.pledgeLeaning ?? 0) * 3; };
function rewardChoice(w: World): any {
  if (MODE === "skip") return { t: "REWARD", card: null };
  // De bot kiest het bouwplan waar hij al het meest in heeft zitten, en anders het plan met de beste kaarten
  const deck0 = deckOf(w);
  const score = (o: Offer) => planCount(deck0, o.plan) * 3 + o.cards.reduce((n, id) => n + worth(id), 0) + (o.relic ? 8 : 0);
  const forced = process.env.PLAN ? w.reward!.offers.findIndex((o) => o.plan === process.env.PLAN) : -1;
  const offer = forced >= 0 ? forced : w.reward!.offers.map((o, i) => ({ i, v: score(o) })).sort((a, b) => b.v - a.v)[0].i;
  if (MODE === "pick") return { t: "REWARD", offer };
  const deck = [...w.deck, ...w.reward!.offers[offer].cards];
  let best = -1, bv = -1;
  deck.forEach((id, i) => { if (canUpgrade(id) && worth(id) > bv) { bv = worth(id); best = i; } });
  if (best >= 0 && w.player.denarii >= 30 + 40) return { t: "REWARD", offer, edit: { op: "upgrade", index: best } };
  // anders: schrap een zwakke basiskaart zolang de stapel groot genoeg is
  const weak = deck.findIndex((id) => id === "captatio" || id === "ars");
  if (deck.length > 12 && weak >= 0) return { t: "REWARD", offer, edit: { op: "remove", index: weak } };
  return { t: "REWARD", offer };
}

const stats: Record<string, number> = {};
let enc = 0, wins = 0;
const N = +(process.env.N ?? 80);
for (let i = 0; i < N; i++) {
  let seed = i * 977 + 5;
  const r = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
  let w: World = newWorld(i + 1, { name: "Aulus Fabricius", origin: "novus", skills: { spreken: 2, recht: 0, handel: 1, krijg: 1, faam: 0, sluw: 0 }, denarii: 50, lifestyle: (["spreken", "krijg", "recht"] as const)[i % 3], factio: [-1, 0, 1][i % 3], lean: {} });
  if (process.env.NOLEER) { w.leerweg = 9; w.chapter = 7; w.player.loc = "latium"; w.selected = "latium"; }
  let proEnc = 0, proAct = 0, proLoss = 0, clicks = 0, arrived = false;
  let guard = 0;
  while (w.phase !== "end" && guard++ < 400) {
    if (w.chapter === 7 && !arrived && !process.env.NOLEER) {
      arrived = true;
      const d = deckOf(w);
      stats.aD = (stats.aD ?? 0) + d.length / N;
      stats.aPlan = (stats.aPlan ?? 0) + Math.max(...PLAN_IDS.map((pl) => planCount(d, pl))) / N;
      stats.aPlan4 = (stats.aPlan4 ?? 0) + (Math.max(...PLAN_IDS.map((pl) => planCount(d, pl))) >= 4 ? 1 : 0) / N;
      stats.aRelics = (stats.aRelics ?? 0) + relicsOf(w).length / N;
      stats.aUp = (stats.aUp ?? 0) + w.deck.filter((id) => id.endsWith("+")).length / N;
      stats.aKlik = (stats.aKlik ?? 0) + (clicks + proAct * 3) / N;
      stats.aMin = (stats.aMin ?? 0) + ((clicks + proAct * 3) * 7 + proEnc * 45) / 60 / N;
    }
    if (w.reward) { if (w.chapter != null && w.chapter < 7) clicks += 4; w = wreduce(w, rewardChoice(w)); continue; }
    if (w.lastResult) w = wreduce(w, { t: "DISMISS" });
    if (w.phase === "event") { const ch = w.event!.choices.filter((c) => !c.disabled); w = wreduce(w, { t: "EVENT", choice: ch[Math.floor(r() * ch.length)].id }); continue; }
    if (w.phase === "province") { w = wreduce(w, { t: "CHOOSE_PROVINCE", prov: ["transalpina", "illyricum", "macedonia", "sicilia"][Math.floor(r() * 4)] }); continue; }
    if (w.phase === "encounter") {
      const e = w.encounter!;
      if (e.kind === "trial" && e.role === "demo") { w = wreduce(w, { t: "RESOLVE", r: { won: true, scandal: 0, margin: 30 } }); continue; }
      const b = buildEncounter(w, e);
      const pro = w.chapter != null && w.chapter < 7;
      const z = playZitting(newGame(i * 31 + guard, b.setup), r);
      if (pro) { proEnc++; clicks += z.played * 2 + z.rounds * 2 + 6; const k = `st${w.chapter}:${(tries(w, e.kind === "trial" && e.claim ? e.claim : "") + 1)}:`; stats[k + (z.result!.won ? "w" : "l")] = (stats[k + (z.result!.won ? "w" : "l")] ?? 0) + 1; if (!z.result!.won) proLoss++; } else { enc++; if (z.result!.won) wins++; }
      stats[e.kind + ":" + (z.result!.won ? "w" : "l")] = (stats[e.kind + ":" + (z.result!.won ? "w" : "l")] ?? 0) + 1;
      const res = { won: z.result!.won, scandal: z.scandal, margin: z.result!.you - z.result!.cato };
      w = wreduce(w, e.kind === "battle" ? { t: "BATTLE", r: res } : { t: "RESOLVE", r: res });
      continue;
    }
    if (w.phase === "turn") {
      if (w.actions <= 0) { w = wreduce(w, { t: "END_TURN" }); continue; }
      const prov = w.player.loc;
      const acts = [...actionsFor(w, prov), ...actionsFor(w, "latium"), ...actionsFor(w, "campania")].filter((a) => !a.disabled && a.id !== "none" && !(process.env.NOBUILD && a.id === "build"));
      const pri = ["leraar", "eerstezaak", "election", "law", "campaign", "govern", "prosecute", "marry", "estate", "patron", "study", "build", "network", "games", "bandits", "travel"];
      acts.sort((a, b) => pri.indexOf(a.id) - pri.indexOf(b.id));
      // terug naar Rome als daar iets te doen is
      const away = prov !== "latium" && acts.find((a) => a.id === "travel" && a.target === "latium");
      const a = away && !acts.some((x) => ["govern", "campaign", "estate", "patron"].includes(x.id)) ? away : acts.filter((x) => x.id !== "travel" || (w.player.denarii >= 90 && !w.estates.includes("campania")))[0];
      if (!a) { w = wreduce(w, { t: "END_TURN" }); continue; }
      const target = a.id === "network" ? CHARS.filter((c) => w.chars[c.id].alive).sort((x, y) => w.chars[y.id].rel - w.chars[x.id].rel)[0]?.id : a.target;
      const choice = a.id === "law" ? LAWS.find((l) => !w.player.laws.includes(l.id))?.id : a.id === "marry" ? "ridder" : a.id === "build" ? BUILDS.find((b) => !w.buildings.some((x) => x.prov === w.player.loc && x.kind === b.id && x.owner === "player") && (!b.coast || PROV_INFO[w.player.loc]?.land === "kust"))?.id : a.id === "x" ? "tempel" : a.id === "athens" ? "spreken" : undefined;
      if (w.chapter != null && w.chapter < 7) proAct++;
      const n = wreduce(w, { t: "ACT", id: a.id, target, choice });
      if (n === w) { w = wreduce(w, { t: "END_TURN" }); continue; }
      w = n;
    }
  }
  stats.proEnc = (stats.proEnc ?? 0) + proEnc / N; stats.proAct = (stats.proAct ?? 0) + proAct / N; stats.proLoss = (stats.proLoss ?? 0) + proLoss / N;
  if (w.chapter != null && w.chapter < 7) stats["blijft@ch" + w.chapter] = (stats["blijft@ch" + w.chapter] ?? 0) + 1;
  if (guard >= 400) stats.stuck = (stats.stuck ?? 0) + 1;
  const end = w.ending?.title ?? "?";
  stats["end:" + end] = (stats["end:" + end] ?? 0) + 1;
  const top = w.player.was.includes("consul") ? "consul" : w.player.was.includes("praetor") ? "praetor" : w.player.was.includes("quaestor") ? "quaestor" : "geen";
  stats["ambt:" + top] = (stats["ambt:" + top] ?? 0) + 1;
  stats.score = (stats.score ?? 0) + (w.ending?.score ?? 0) / N;
  stats.kids = (stats.kids ?? 0) + w.family.filter((k) => k.father && k.born < 80 && k.traits[0] !== "Voorvader").length / N;
  stats.successions = (stats.successions ?? 0) + (w.playerKin !== "k3" ? 1 : 0);
  stats.estates = (stats.estates ?? 0) + w.estates.length / N;
  const mine = w.buildings.filter((b) => b.owner === "player").length;
  stats.buildings = (stats.buildings ?? 0) + mine / N;
  stats.verloren = (stats.verloren ?? 0) + (w.lost ?? 0) / N;
  stats.rivalenbouw = (stats.rivalenbouw ?? 0) + w.buildings.filter((b) => b.owner !== "player").length / N;
  const bk = mine === 0 ? "0" : mine <= 2 ? "1-2" : "3+";
  stats["n@b" + bk] = (stats["n@b" + bk] ?? 0) + 1;
  if (top === "consul") stats["consul@b" + bk] = (stats["consul@b" + bk] ?? 0) + 1;
  stats.deck = (stats.deck ?? 0) + w.deck.length / N;
  stats.upgraded = (stats.upgraded ?? 0) + w.deck.filter((id) => id.endsWith("+")).length / N;
  // Diepgang: facties, deugden, keerpunten, beloften en vetes
  const pol = w.pol!;
  for (const k of ["opt", "pop", "eq"] as const) stats["factie:" + k] = (stats["factie:" + k] ?? 0) + pol.standing[k] / N;
  for (const k of ["dignitas", "pietas", "gloria"] as const) stats["deugd:" + k] = (stats["deugd:" + k] ?? 0) + pol.virtues[k] / N;
  stats.stemmen = (stats.stemmen ?? 0) + pol.votes.length / N;
  stats.keerpunten = (stats.keerpunten ?? 0) + pol.marks.length / N;
  stats.vetes = (stats.vetes ?? 0) + pol.feuds.length / N;
  stats.openBeloften = (stats.openBeloften ?? 0) + pol.promises.length / N;
}
console.log("encounters/run", (enc / N).toFixed(1), "winrate", (wins / enc * 100).toFixed(0) + "%");
console.log(Object.entries(stats).sort().map(([k, v]) => `${k}: ${typeof v === "number" ? +v.toFixed(1) : v}`).join("\n"));
