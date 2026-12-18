import { reducer, initialState, CARDS, costOf, currentIntent, intentDamage, effectsOf, isTyrannyCard, previewDamage, previewBlock, tyrannyInDeck, availableNodes, EVENTS, MAP, priceOf, type State, type CardInst, type ArchId, newDynasty } from "../src/game";

type Policy = "never" | "sometimes";
const PREF = ["veteranen", "filippica", "graanwet", "plebs", "pilum", "testudo", "mosmaiorum", "chantage", "oratio"];
const val = (s: State, c: CardInst, m: "dmg" | "block") => effectsOf(c).reduce((a, e) => a + (m === "dmg" && e.k === "dmg" ? previewDamage(s, c, e.n) * (e.times ?? 1) : m === "block" && e.k === "block" ? previewBlock(s, c, e.n) : 0), 0);

function act(s: State, p: Policy, seed: number): State {
  if (s.event) return reducer(s, { type: "DISMISS_EVENT" });
  switch (s.screen) {
    case "map": { const av = availableNodes(s); return reducer(s, { type: "GO", node: av[(seed + s.visited.length) % av.length] }); }
    case "reward": {
      if (s.rewardAlly) return reducer(s, { type: "PICK_REWARD", index: "ally" });
      const r = s.reward!; let i = -1;
      if (p === "sometimes") i = r.findIndex((c) => isTyrannyCard(c.id));
      if (i < 0) for (const id of PREF) { i = r.findIndex((c) => c.id === id); if (i >= 0) break; }
      return reducer(s, { type: "PICK_REWARD", index: i < 0 ? null : i });
    }
    case "market": {
      const m = s.market!;
      if (m.ally && !m.sold.includes(m.ally.uid) && s.denarii >= priceOf(m.ally)) return reducer(s, { type: "BUY", uid: m.ally.uid });
      const t = s.deck.find((c) => c.id === "tirannie");
      if (t && !m.removed && s.denarii >= 40) return reducer(s, { type: "MARKET_REMOVE", uid: t.uid });
      for (const id of PREF) { const c = m.cards.find((x) => x.id === id && !m.sold.includes(x.uid)); if (c && s.denarii >= priceOf(c)) return reducer(s, { type: "BUY", uid: c.uid }); }
      return reducer(s, { type: "TO_MAP" });
    }
    case "villa": {
      const t = s.deck.find((c) => c.id === "tirannie");
      if (s.hp < 30) return reducer(s, { type: "VILLA_REST" });
      if (t) return reducer(s, { type: "VILLA_REMOVE", uid: t.uid });
      const up = s.deck.find((c) => ["veteranen", "pilum", "oratio", "testudo"].includes(c.id) && !c.up);
      return up ? reducer(s, { type: "VILLA_UPGRADE", uid: up.uid }) : reducer(s, { type: "VILLA_REST" });
    }
    case "event": {
      if (s.eventResult) return reducer(s, { type: "TO_MAP" });
      const ev = EVENTS[MAP[s.at!].eventId!];
      const order = ev.id === "rubicon" ? (p === "sometimes" ? [0, 1] : [1, 0]) : [0, 1, 2, 3].filter((i) => p === "sometimes" || i !== 2);
      const i = order.find((k) => !ev.options[k].req || !ev.options[k].req!(s))!;
      return reducer(s, { type: "EVENT_CHOOSE", index: i ?? 3 });
    }
  }
  const c = s.combat!;
  const cand = c.hand.filter((x) => !CARDS[x.id].unplayable && costOf(x, s) <= c.ap && (!isTyrannyCard(x.id) || (p === "sometimes" && tyrannyInDeck(s) < 2)));
  const util = cand.find((x) => ["tribunen", "omkoping", "chantage", "filippica", "crassus", "mosmaiorum", "julia", "clodius"].includes(x.id));
  if (util) return reducer(s, { type: "PLAY", uid: util.uid });
  const it = currentIntent(c.enemy);
  const need = intentDamage(c.enemy, it) * (it.times ?? 1) - c.block;
  const per = (x: CardInst, m: "dmg" | "block") => val(s, x, m) / Math.max(1, costOf(x, s));
  const byB = cand.filter((x) => val(s, x, "block") > 0).sort((a, b) => per(b, "block") - per(a, "block"));
  const byD = cand.filter((x) => val(s, x, "dmg") > 0).sort((a, b) => per(b, "dmg") - per(a, "dmg"));
  const lethal = byD.find((x) => val(s, x, "dmg") >= c.enemy.hp + c.enemy.block);
  if (lethal) return reducer(s, { type: "PLAY", uid: lethal.uid });
  if (need > 0 && byB.length) return reducer(s, { type: "PLAY", uid: byB[0].uid });
  if (byD.length) return reducer(s, { type: "PLAY", uid: byD[0].uid });
  if (byB.length) return reducer(s, { type: "PLAY", uid: byB[0].uid });
  return reducer(s, { type: "END_TURN" });
}

for (const arch of ["populares", "optimaat", "generaal"] as ArchId[]) for (const p of ["never", "sometimes"] as Policy[]) {
  const res: Record<string, number> = {}; const where: Record<string, number> = {};
  let wins = 0, turns = 0, betr = 0, dev = 0; const N = 2000;
  for (let seed = 1; seed <= N; seed++) {
    const dyn = { ...newDynasty(), prestige: 99 };
    let s = reducer(initialState(seed, dyn), { type: "START", seed, arch });
    let g = 0;
    while (s.screen !== "end" && g++ < 3000) s = act(s, p, seed);
    const k = s.end?.kind ?? "stuck"; res[k] = (res[k] ?? 0) + 1;
    if (k === "defeat" || k === "assassinated") where[s.at!] = (where[s.at!] ?? 0) + 1;
    if (k === "triumph" || k === "tyrant") wins++;
    turns += s.stats.turns; betr += s.betrayed.length; dev += Object.values(s.trouw).filter((t) => t === 5).length;
  }
  console.log(arch.padEnd(10), p.padEnd(9), "win", (wins / N * 100).toFixed(1) + "%", "beurten", (turns / N).toFixed(1), "verraad/run", (betr / N).toFixed(2), "toegewijd/run", (dev / N).toFixed(2), JSON.stringify(res), "verlies@", JSON.stringify(where));
}
