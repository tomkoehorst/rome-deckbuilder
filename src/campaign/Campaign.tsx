// Eén leven: de campagne-interface. Een grote 3D-kaart met daarover de HUD, panelen en gebeurtenissen.
// Confrontaties (senaat, proces, verkiezing) worden met de Zitting-engine uitgespeeld.
import React, { useEffect, useMemo, useReducer, useRef, useState } from "react";
import { MuziekKnop, useMuziek } from "../audio/MuziekKnop";
import { CARDS, PLAN_INFO, KEYWORD_TEXT, effectText, isUpgraded, newGame, reduce, type Action, type State } from "../zitting/logic";
import { CHARACTERS, STEPS, SKILLS, SKILL_MAX, applyBonus, bonusText, newPro, type Option, type Pro } from "../zitting/proloog";
import { CardFace, Session, Tag } from "../zitting/Zitting";
import {
  ACTIONS, BUILDS, GRID, buildDef, buildingsIn, freeSlot, myBuildings, cityOf, yearOf, LAND_LABEL, CHARS, PROV_INFO, FACTION_LABEL, GOVERNABLE, LAWS, LIFESTYLES, OFFICE_LABEL, PROVINCES, TURNS, FAAM_NEEDED,
  actionsFor, unlockNote, inProloog, proloogAt, vrijAt, CHAPTER_GOAL, HOMES, ageOf, armyStrength, canProsecute, canUpgrade, charDef, newWorld, ownDeck, deckOf, relicsOf, relicSources, situationCards, UPGRADE_COST, nextOffice, provDef, setCardNamer, wreduce,
  type ActionDef, type Faction, type World, type WAction,
} from "./world";
import { buildEncounter } from "./encounters";
import { brideOptions, heir, kin as kinOf, me, type Kin } from "./family";
import { Portrait, PortraitCard } from "./portrait";
import { createWorldMap, loadTerrain, type MapMode, type MapState, type WorldMap } from "./worldmap";
import { createForumWalk, type ForumPerson, type ForumMe, type ForumWalk } from "./forumWalk";
import { DOORS, HAUNTS, SPOTS } from "./forumDoors";
import { MIN_DECK, PLAN_IDS, planCount, rewardOffers } from "./deck";
import { RELICS } from "../zitting/relics";
import { PARTIES, PARTY_IDS, VIRTUES, VIRTUE_IDS, VIRTUE_CARD_AT, VIRTUE_MAX, VALUES, ensurePolitics, memoryOf, voteLine, type Party } from "./politics";
import { INFO as FORUM_INFO } from "../forumBridge";

setCardNamer((id) => CARDS[id]?.name ?? id);

// ---------- staat ----------
type Create = { step: number; pro: Pro; lifestyle: string | null };
export type Saved = { v: 1; stage: "create" | "world"; create: Create; world: World | null; game: State | null; hints: boolean; demo?: boolean; yearly: string[] | null };
const fresh = (): Saved => ({ v: 1, stage: "create", create: { step: 0, pro: newPro(), lifestyle: null }, world: null, game: null, hints: true, yearly: null });
const seed = () => (Math.random() * 2 ** 31) | 0;

type Act =
  | { t: "PICK"; opt: Option; key: string }
  | { t: "LIFESTYLE"; id: string }
  | { t: "FACTION"; factio: number }
  | { t: "W"; a: WAction }
  | { t: "G"; a: Action }
  | { t: "FINISH" }
  | { t: "YEARLY_OK" }
  | { t: "BACK" }
  | { t: "NEW" };

function withEncounter(s: Saved): Saved {
  const w = s.world;
  if (w && w.phase === "encounter" && w.encounter && !s.game) {
    const b = buildEncounter(w, w.encounter);
    return { ...s, game: newGame(seed(), b.setup), hints: b.hints, demo: !!b.demo };
  }
  return s;
}

function cReduce(s: Saved, a: Act): Saved {
  switch (a.t) {
    case "PICK": {
      const pro = applyBonus(s.create.pro, a.opt.bonus);
      pro.char = a.key === "char" ? a.opt.id : pro.char;
      pro.choices = { ...pro.choices, [a.key]: a.opt.id };
      return { ...s, create: { ...s.create, step: s.create.step + 1, pro } };
    }
    case "LIFESTYLE": return { ...s, create: { ...s.create, step: s.create.step + 1, lifestyle: a.id } };
    case "BACK": return { ...s, create: { step: 0, pro: newPro(), lifestyle: null } };
    case "FACTION": {
      const c = s.create, pro = c.pro;
      const name = CHARACTERS.find((x) => x.id === pro.char)!.title;
      const world = newWorld(seed(), { name, origin: pro.char!, skills: pro.skills, denarii: pro.denarii, lifestyle: c.lifestyle as World["player"]["lifestyle"], factio: a.factio, lean: pro.lean });
      return { ...s, stage: "world", world };
    }
    case "W": {
      if (!s.world) return s;
      const w = wreduce(s.world, a.a);
      let yearly = s.yearly;
      if (a.a.t === "END_TURN" && w !== s.world) {
        const k = (w.nseq ?? 0) - (s.world.nseq ?? 0);
        yearly = k > 0 ? w.news.slice(-k).map((n) => n.text) : null;
      }
      return withEncounter({ ...s, world: w, yearly });
    }
    case "G": return s.game ? { ...s, game: reduce(s.game, a.a) } : s;
    case "FINISH": {
      if (!s.world || !s.game?.result) return s;
      const g = s.game, r = g.result!;
      const res = { won: r.won, scandal: g.scandal, margin: r.you - r.cato };
      const w = wreduce(s.world, s.world.encounter?.kind === "battle" ? { t: "BATTLE", r: res } : { t: "RESOLVE", r: res });
      return withEncounter({ ...s, world: w, game: null, hints: false, demo: false });
    }
    case "YEARLY_OK": return { ...s, yearly: null };
    case "NEW": return fresh();
  }
}

// ---------- beloning na een overwinning ----------
export function RewardModal({ w, d }: { w: World; d: (a: Act) => void }) {
  const rw = w.reward!;
  const [offer, setOffer] = useState<number | null>(null);
  const [op, setOp] = useState<"upgrade" | "remove" | null>(null);
  const [idx, setIdx] = useState<number | null>(null);
  const chosen = offer != null ? rw.offers[offer] : null;
  const deck = chosen ? [...ownDeck(w), ...chosen.cards] : ownDeck(w);
  const mine = deckOf(w);
  const poor = w.player.denarii < UPGRADE_COST;
  const ok = (i: number) => (op === "upgrade" ? canUpgrade(deck[i]) && !poor : op === "remove" ? deck.length > MIN_DECK : false);
  const chooseOp = (o: "upgrade" | "remove") => { setOp(op === o ? null : o); setIdx(null); };
  const sel = idx != null && op && ok(idx) ? deck[idx] : null;
  const done = () => d({ t: "W", a: { t: "REWARD", offer, edit: sel != null && op ? { op, index: idx! } : undefined } });
  return (
    <Modal title={rw.title} wide label="Beloning">
      {rw.lines.length > 0 && <ul className="mt-2 grid gap-1.5">{rw.lines.map((l, i) => <li key={i} className="rounded-xl bg-sage/60 px-3 py-1.5 text-sm">{l}</li>)}</ul>}
      <h3 className="mt-4 font-display text-lg font-bold">Kies een bouwplan voor je stapel</h3>
      <p className="text-sm text-mute">Een winnende stapel is geen hoop losse kaarten maar een richting. Kies waar je naartoe groeit: kaarten van hetzelfde plan versterken elkaar. Je mag ook niets nemen; een kleine stapel trekt vaker je beste kaarten.</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        {rw.offers.map((o, i) => {
          const info = PLAN_INFO[o.plan], have = planCount(mine, o.plan);
          const fit = have >= 4 ? "Sterke match: dit plan is al je motor." : have >= 2 ? "Past: je hebt al een begin van dit plan." : have === 1 ? "Een zijpad: je hebt maar één kaart van dit plan." : "Een nieuwe richting: je stapel heeft dit plan nog niet.";
          return (
            <button key={i} onClick={() => { setOffer(offer === i ? null : i); setIdx(null); }} aria-pressed={offer === i}
              className={`flex flex-col justify-start rounded-2xl bg-panel p-3 text-left shadow-soft ${offer === i ? "outline outline-4 outline-ink" : ""}`} style={{ borderTop: `6px solid ${info.color}` }}>
              <div className="font-display text-lg font-bold">{info.name}</div>
              <p className="mt-1 text-xs text-mute">{info.what}</p>
              <p className="mt-2 text-xs font-bold">{fit} ({have} nu in je stapel)</p>
              {(() => { const up = o.cards.reduce((n, id) => n + (CARDS[id].gang.scandal ?? 0), 0), down = o.cards.reduce((n, id) => n + (CARDS[id].zaal.scandalDown ?? 0), 0); return up || down ? <p className="mt-1 text-xs">Schandaal in deze kaarten: <b>{up ? `+${up} in de wandelgang` : "geen"}</b>{down ? <>, <b>−{down} herstel</b></> : null}</p> : null; })()}
              <div className={`mt-2 rounded-full px-3 py-1 text-center text-sm font-bold ${offer === i ? "bg-ink text-bg" : "bg-stone"}`}>{offer === i ? "Gekozen" : `Neem ${o.cards.length === 1 ? "deze kaart" : `deze ${o.cards.length} kaarten`}${o.relic ? " en de relic" : ""}`}</div>
              <div className="mt-2 grid gap-2">
                {o.cards.map((id) => <CardFace key={id} c={CARDS[id]} s={null} selected={null} />)}
                {o.relic && (
                  <div className="rounded-2xl bg-butter p-3">
                    <div className="text-[11px] font-bold uppercase tracking-wide text-mute">Relic</div>
                    <div className="font-display text-[15px] font-bold leading-tight">{RELICS[o.relic].name}</div>
                    <div className="text-sm">{RELICS[o.relic].text}</div>
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>
      <details className="mt-3 rounded-2xl bg-bg p-3">
        <summary className="cursor-pointer font-bold">Je stapel nu ({mine.length} kaarten): {PLAN_IDS.map((pl) => `${PLAN_INFO[pl].name} ${planCount(mine, pl)}`).join(" · ")}</summary>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {[...PLAN_IDS, null].map((pl) => {
            const ids = mine.filter((id) => (CARDS[id]?.plan ?? null) === pl);
            if (!ids.length) return null;
            const info = pl ? PLAN_INFO[pl] : null;
            return (
              <div key={pl ?? "neutraal"}>
                <div className="text-xs font-bold uppercase tracking-wide" style={{ color: info?.color }}>{info ? `${info.name} (${ids.length})` : `Algemeen (${ids.length})`}</div>
                <div className="mt-1 flex flex-wrap gap-1">
                  {ids.map((id, i) => {
                    const c = CARDS[id], kw = c.keywords ?? [];
                    return <Tag key={i} tone={isUpgraded(id) ? "bg-powder" : "bg-stone"}>{c.name}{kw.includes("eenmalig") ? " · eenmalig" : ""}{kw.includes("behoud") ? " · behoud" : ""} <span className="opacity-60">{c.cost}</span></Tag>;
                  })}
                </div>
              </div>
            );
          })}
        </div>
        {relicSources(w).length > 0 && <p className="mt-2 text-xs"><b>Relics:</b> {relicSources(w).map((r) => RELICS[r.id].name).join(", ")}</p>}
        <p className="mt-2 text-xs text-mute">Het getal achter een kaart is wat ze kost. Een plan met 4 of meer kaarten werkt als een motor; bij 1 of 2 kaarten is een nieuw plan een vraagteken.</p>
      </details>
      <h3 className="mt-2 font-display text-lg font-bold">En daarna: één kaart bijschaven</h3>
      <div className="mt-2 flex flex-wrap gap-2">
        <button aria-pressed={op === "upgrade"} disabled={poor} onClick={() => chooseOp("upgrade")}
          className={`rounded-full px-3 py-1.5 text-sm font-bold shadow-soft disabled:opacity-50 ${op === "upgrade" ? "bg-ink text-bg" : "bg-powder"}`}>
          Verbeteren ({UPGRADE_COST} denarii{poor ? ", te weinig" : ""})
        </button>
        <button aria-pressed={op === "remove"} disabled={deck.length <= MIN_DECK} onClick={() => chooseOp("remove")}
          className={`rounded-full px-3 py-1.5 text-sm font-bold shadow-soft disabled:opacity-50 ${op === "remove" ? "bg-ink text-bg" : "bg-coral/60"}`}>
          Schrappen (gratis)
        </button>
      </div>
      {op && (
        <>
          <p className="mt-2 text-sm text-mute">{op === "upgrade" ? "Een Griekse leraar slijpt één kaart: de zaalkant wordt sterker." : `Wat je niet meer zegt, hoef je ook niet te onthouden. Je stapel houdt minstens ${MIN_DECK} kaarten.`}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {deck.map((id, i) => (
              <button key={i} disabled={!ok(i)} aria-pressed={idx === i} onClick={() => setIdx(idx === i ? null : i)}
                className={`rounded-full px-2.5 py-1 text-xs font-bold disabled:opacity-40 ${idx === i ? "bg-ink text-bg" : isUpgraded(id) ? "bg-powder" : "bg-stone"}`}>
                {CARDS[id].name}
              </button>
            ))}
          </div>
          {sel && op === "upgrade" && (
            <p className="mt-2 rounded-xl bg-bg px-3 py-2 text-sm"><b>{CARDS[sel].name}</b> in de zaal: {effectText(CARDS[sel], "zaal")}{CARDS[sel].cost !== CARDS[sel + "+"].cost ? ` (kost ${CARDS[sel].cost})` : ""} → <b>{effectText(CARDS[sel + "+"], "zaal")}{CARDS[sel].cost !== CARDS[sel + "+"].cost ? ` (kost ${CARDS[sel + "+"].cost})` : ""}</b></p>
          )}
          {sel && op === "remove" && <p className="mt-2 rounded-xl bg-bg px-3 py-2 text-sm"><b>{CARDS[sel].name}</b> verdwijnt uit je stapel.</p>}
        </>
      )}
      <div className="sticky bottom-0 mt-4 flex flex-wrap items-center gap-3 bg-panel py-2">
        <button className="btn" autoFocus onClick={done}>{chosen || sel ? "Klaar" : "Niets nemen, verder"}</button>
        <span className="text-sm text-mute">{[chosen && `+ ${[...chosen.cards.map((c) => CARDS[c].name), ...(chosen.relic ? [RELICS[chosen.relic].name] : [])].join(", ")}`, sel && (op === "upgrade" ? `${CARDS[sel].name} verbeteren` : `${CARDS[sel].name} schrappen`)].filter(Boolean).join(" · ")}</span>
      </div>
    </Modal>
  );
}

// ---------- kleuren ----------
const FCOL: Record<Faction, string> = { opt: "#8E7CC3", pop: "#D9826A", mil: "#5E9C8F" };
const GOLD = "#D4A537";
/** In de proloog zie je alleen je eigen streek en de plekken waar je al bent geweest of heen moet. */
function revealed(w: World, id: string): boolean {
  if (!inProloog(w)) return true;
  const cap = HOMES.find((h) => h.prov === w.home?.prov)?.capital;
  return id === w.home?.prov || id === w.player.loc || (w.chapter! >= 4 && id === cap) || (w.chapter! >= 6 && id === "latium");
}
function provColor(w: World, id: string): string {
  const pv = w.provs[id], def = provDef(id);
  if (!revealed(w, id)) return "#CFC6B0";
  if (pv.owner === "vrij") return "#8F9A7E";
  if (pv.governor === "player" || w.player.conquests.includes(id)) return GOLD;
  if (pv.governor && CHARS.some((c) => c.id === pv.governor)) return FCOL[charDef(pv.governor).faction];
  return def.kind === "italia" ? "#B5524A" : "#CF8A78";
}
function mapState(w: World, mode: MapMode): MapState {
  const p = w.player;
  const provs = PROVINCES.map((d) => {
    const pv = w.provs[d.id];
    const gov = pv.governor === "player" ? p.name.split(" ").slice(-1)[0] : pv.governor ? charDef(pv.governor).short : null;
    return { id: d.id, owner: pv.owner, color: provColor(w, d.id), label: revealed(w, d.id) ? d.name : "", sub: !revealed(w, d.id) ? undefined : pv.owner === "vrij" ? d.enemy : gov ?? undefined };
  });
  const markers: MapState["markers"] = [];
  if (p.alive) markers.push({ id: "player", name: p.name.split(" ").slice(-1)[0], prov: p.loc, color: GOLD, player: true, army: p.office === "proconsul" || p.office === "propraetor", title: p.office ? OFFICE_LABEL[p.office] : undefined });
  for (const c of inProloog(w) ? [] : CHARS) {
    const st = w.chars[c.id]; if (!st.alive) continue;
    markers.push({ id: c.id, name: c.short, prov: st.loc, color: FCOL[c.faction], army: st.office === "proconsul" || st.office === "propraetor", title: st.office ? OFFICE_LABEL[st.office] : undefined });
  }
  const sites: MapState["sites"] = [
    ...w.estates.map((e) => ({ id: `villa:${e}`, kind: "villa" as const, prov: e })),
    ...w.buildings.map((b) => ({ id: `${b.kind}:${b.prov}:${b.owner}`, kind: b.kind, prov: b.prov, color: b.owner === "player" ? undefined : FCOL[charDef(b.owner).faction] })),
  ];
  return { provs, selected: w.selected, markers, mode, sites, patron: w.patron, hideRome: inProloog(w) && w.chapter! < 6 };
}

// ---------- munt-portret ----------
function Coin({ look, faction, size = 44, dead, player }: { look: number; faction: Faction | "player"; size?: number; dead?: boolean; player?: boolean }) {
  const ring = faction === "player" ? GOLD : FCOL[faction];
  const jaw = 0.92 + ((look * 37) % 10) / 60, nose = 1 + ((look * 13) % 7) / 25, hair = (look * 7) % 3;
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" className={dead ? "opacity-50 grayscale" : ""}>
      <defs>
        <radialGradient id={`cg${look}${player ? "p" : ""}`} cx="40%" cy="35%" r="70%">
          <stop offset="0" stopColor="#F2DFA8" /><stop offset="0.6" stopColor="#C9A660" /><stop offset="1" stopColor="#8E6E36" />
        </radialGradient>
      </defs>
      <circle cx="24" cy="24" r="23" fill={ring} />
      <circle cx="24" cy="24" r="19.5" fill={`url(#cg${look}${player ? "p" : ""})`} />
      <circle cx="24" cy="24" r="17.5" fill="none" stroke="#7A5C2A" strokeWidth="0.8" strokeDasharray="1.2 1.6" opacity=".7" />
      <g transform={`translate(24 25) scale(${jaw} 1) translate(-24 -25)`} fill="#5A4019">
        <path d={`M30 13c-5-3-12-1-13 6-1 3 0 5 1 7l-2 1c${-2 * nose} 1 -2 2 0 3l2 0-1 2 2 1-1 2c1 2 4 2 6 1l1 5h8l-1-6c3-2 5-6 4-11-1-5-3-9-6-11z`} />
        {hair === 0 && <path d="M18 17c2-5 9-7 14-3l-1 2c-4-2-9-1-12 2z" fill="#4E3A1A" />}
        {hair === 1 && <g fill="#4E3A1A">{[0, 1, 2, 3].map((i) => <circle key={i} cx={20 + i * 3} cy={14.5 - (i % 2)} r="1.8" />)}</g>}
        {hair === 2 && <path d="M19 16c3-3 9-4 13-1" stroke="#4E3A1A" strokeWidth="2.2" fill="none" />}
        {player && <g fill="#3F6B3A">{[0, 1, 2, 3, 4].map((i) => <ellipse key={i} cx={19 + i * 3.2} cy={14 - Math.sin(i / 1.3) * 1.5} rx="1.8" ry="0.9" transform={`rotate(${-30 + i * 14} ${19 + i * 3.2} 14)`} />)}</g>}
      </g>
    </svg>
  );
}

// ---------- kaart ----------
// ---------- getekende portretten ----------
const KIN_TINT = { me: "#E7C66A", f: "#E9B8C0", m: "#CDBF9C", kid: "#BFD8E0" };
const charRank = (w: World, id: string) => (w.chars[id].office || w.chars[id].was.length || ageOf(charDef(id).born, w.year) >= 31 ? "senator" : "ridder") as "senator" | "ridder";
function CharPortrait({ w, id, size = 96, className }: { w: World; id: string; size?: number; className?: string }) {
  const c = charDef(id), st = w.chars[id];
  return <Portrait who={id} look={c.look} age={ageOf(c.born, w.year)} tint={FCOL[c.faction]} dead={!st.alive} rank={charRank(w, id)} laurel={st.was.includes("consul") && c.mil >= 4} size={size} className={className} title={c.short} />;
}
function KinPortrait({ w, k, size = 72, className }: { w: World; k: Kin; size?: number; className?: string }) {
  const age = ageOf(k.born, w.year), isMe = k.id === w.playerKin;
  const tint = isMe ? KIN_TINT.me : age < 15 ? KIN_TINT.kid : k.sex === "f" ? KIN_TINT.f : KIN_TINT.m;
  const rank = isMe ? (w.player.was.length ? "senator" : "ridder") : k.sex === "m" && age >= 30 ? "ridder" : "burger";
  return <Portrait look={k.look} sex={k.sex} age={age} tint={tint} dead={!k.alive} rank={rank} laurel={isMe && w.player.was.includes("consul")} size={size} className={className} title={k.name} />;
}

const GL_KEY = "cursus-honorum:webgl";
const readGl = () => { try { return localStorage.getItem(GL_KEY) === "1"; } catch { return false; } };

function MapView({ w, mode, active, onSelect, onCity, flyRef, onBackend, forceWebGL }: {
  w: World; mode: MapMode; active: boolean; onSelect: (id: string) => void; onCity: (id: string) => void; flyRef: React.MutableRefObject<((id: string) => void) | null>;
  onBackend: (b: string | null, err?: string) => void; forceWebGL: boolean;
}) {
  const host = useRef<HTMLDivElement>(null), overlay = useRef<HTMLDivElement>(null);
  const map = useRef<WorldMap | null>(null);
  const sel = useRef(onSelect); sel.current = onSelect;
  const city = useRef(onCity); city.current = onCity;
  const latest = useRef({ w, mode }); latest.current = { w, mode };
  const seenNews = useRef(w.news.length);
  useEffect(() => {
    let dead = false;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    loadTerrain("terrain.json")
      .then((t) => createWorldMap(host.current!, overlay.current!, t, PROVINCES, { onSelect: (id) => sel.current(id), onCity: (id) => city.current(id), reducedMotion: reduced, forceWebGL, info: PROV_INFO }))
      .then((m) => {
        if (dead) { m.dispose(); return; }
        map.current = m; onBackend(m.backend);
        m.update(mapState(latest.current.w, latest.current.mode));
        m.flyTo(latest.current.w.player.loc);
        flyRef.current = (id) => m.flyTo(id);
      })
      .catch((e) => onBackend(null, String(e?.message ?? e)));
    return () => { dead = true; map.current?.dispose(); map.current = null; flyRef.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [forceWebGL]);
  useEffect(() => {
    const m = map.current; if (!m) return;
    m.update(mapState(w, mode));
    for (const n of w.news.slice(seenNews.current)) if (n.prov) m.pulse(n.prov, n.tone === "bad" ? "bad" : "good");
    seenNews.current = w.news.length;
  }, [w, mode]);
  useEffect(() => { map.current?.setActive(active); }, [active]);
  return (
    <div className="absolute inset-0">
      <div ref={host} className="absolute inset-0" />
      <div ref={overlay} className={`wm-overlay pointer-events-none absolute inset-0 ${active ? "" : "hidden"}`} />
    </div>
  );
}

// ---------- kleine onderdelen ----------
function Stat({ label, value, hint, tone }: { label: string; value: React.ReactNode; hint?: string; tone?: string }) {
  return (
    <div className={`flex shrink-0 flex-col rounded-xl px-1.5 py-1 leading-tight sm:px-2.5 ${tone ?? ""}`} title={hint}>
      <span className="text-[10px] font-bold uppercase tracking-wide text-mute sm:text-[11px]">{label}</span>
      <span className="font-extrabold">{value}</span>
    </div>
  );
}

function Modal({ title, children, wide, label }: { title: string; children: React.ReactNode; wide?: boolean; label?: string }) {
  return (
    <div className="pointer-events-auto fixed inset-0 z-40 grid place-items-center bg-scrim p-3" role="dialog" aria-modal="true" aria-label={label ?? title}>
      <div className={`max-h-[92dvh] w-full overflow-auto rounded-3xl bg-panel p-5 shadow-lift ${wide ? "max-w-3xl" : "max-w-xl"}`}>
        <h2 className="font-display text-2xl font-bold leading-tight">{title}</h2>
        {children}
      </div>
    </div>
  );
}

function RelMeter({ rel }: { rel: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`relatie ${rel}`}>
      {[-3, -2, -1, 0, 1, 2, 3].map((v) => (
        <i key={v} className={`block h-2 rounded-sm ${v === 0 ? "w-0.5 bg-ink/40" : "w-2.5"} ${v < 0 && rel <= v ? "bg-coral" : v > 0 && rel >= v ? "bg-sage" : v !== 0 ? "bg-stone" : ""}`} />
      ))}
    </span>
  );
}


const BUILD_ICON: Record<string, string> = { tempel: "⛩", aquaduct: "≋", theater: "◠", haven: "⚓", markt: "⛺", basiliek: "▤", bad: "♨" };
/** De plattegrond van een plek: 3 bij 3 vakjes. Hier zet je gebouwen neer die kaarten geven. */
function Plattegrond({ w, prov, d }: { w: World; prov: string; d: (a: Act) => void }) {
  const [pick, setPick] = useState<number | null>(null);
  const p = w.player, here = p.loc === prov && w.phase === "turn" && w.actions > 0 && w.provs[prov].owner === "rome";
  const list = buildingsIn(w, prov);
  const act = (choice: string) => { setPick(null); d({ t: "W", a: { t: "ACT", id: "build", choice } }); };
  const usedBuild = (w.used["build"] ?? 0) > 0;
  return (
    <div className="mt-3">
      <p className="text-xs font-semibold text-mute">Plattegrond van {cityOf(prov)}{list.length === 0 ? " (nog leeg)" : ""}</p>
      <div className="mt-1 grid w-36 grid-cols-3 gap-1" role="grid" aria-label={`Plattegrond van ${cityOf(prov)}`}>
        {Array.from({ length: GRID }, (_, i) => {
          const b = list.find((x) => x.slot === i);
          if (b) {
            const mine = b.owner === "player", def = buildDef(b.kind);
            const canReclaim = !mine && here && !usedBuild;
            return (
              <button key={i} className={`flex aspect-square items-center justify-center rounded-lg border-2 text-lg ${mine ? "border-ink bg-butter" : "border-stone bg-lav"}`}
                title={`${def.name}${mine ? " (van jou)" : ` (van ${charDef(b.owner).short}${canReclaim ? `, klik om het terug te eisen in een proces` : ""})`}`}
                onClick={() => { if (canReclaim) act(`reclaim:${i}`); }} aria-label={def.name}>{BUILD_ICON[b.kind]}</button>
            );
          }
          return <button key={i} className="aspect-square rounded-lg border-2 border-dashed border-stone text-mute disabled:opacity-40" disabled={!here || usedBuild} onClick={() => setPick(pick === i ? null : i)} aria-label="Leeg vakje">+</button>;
        })}
      </div>
      {(() => { const foes = CHARS.filter((c) => w.chars[c.id].alive && w.chars[c.id].loc === prov && (w.chars[c.id].rel < 0 || w.chars[c.id].infamia > 2) && w.chars[c.id].power >= 3); return list.some((b) => b.owner === "player") && foes.length > 0 ? <p className="mt-1 text-xs font-semibold text-[#8a3b2b]">Let op: {foes.map((f) => f.short).join(" en ")} {foes.length > 1 ? "hebben" : "heeft"} invloed in {cityOf(prov)} en kan{foes.length > 1 ? "nen" : ""} je gebouwen opeisen (grotere kans dit jaar).</p> : null; })()}
      {relicSources(w).filter((x) => x.from.startsWith("buren") && list.some((b) => x.from.includes(buildDef(b.kind).name))).map((x) => <p key={x.id} className="mt-1 text-xs text-mute">{x.from}: {RELICS[x.id]?.name}</p>)}
      <p className="mt-1 text-xs text-mute">Buren versterken elkaar: tempel en basiliek, haven en markt, theater en markt, aquaduct en badhuis.</p>
      {pick !== null && (
        <ul className="mt-2 grid gap-1 text-sm">
          {BUILDS.map((b) => {
            const off = list.some((x) => x.kind === b.id && x.owner === "player") ? "Staat er al" : b.coast && PROV_INFO[prov]?.land !== "kust" ? "Alleen aan de kust" : p.denarii < b.cost ? `${b.cost} denarii nodig` : undefined;
            return <li key={b.id}><button className="w-full rounded-xl bg-bg p-2 text-left disabled:opacity-50" disabled={!!off} onClick={() => act(`${b.id}:${pick}`)}><b>{BUILD_ICON[b.id]} {b.name}</b> · {b.cost} denarii<span className="block text-xs text-mute">{off ?? b.detail}</span></button></li>;
          })}
        </ul>
      )}
    </div>
  );
}

// ---------- panelen ----------
function ActionButton({ a, w, d }: { a: ActionDef; w: World; d: (a: Act) => void }) {
  const [open, setOpen] = useState(false);
  const p = w.player;
  const noAp = w.actions <= 0 || w.phase !== "turn";
  const disabled = a.id === "none" || !!a.disabled || noAp;
  const act = (x: Omit<Extract<WAction, { t: "ACT" }>, "t">) => { setOpen(false); d({ t: "W", a: { t: "ACT", ...x } }); };
  const options: { key: string; label: string; detail?: string; go: () => void; off?: string }[] | null =
    a.id === "law" ? LAWS.filter((l) => !p.laws.includes(l.id)).map((l) => ({ key: l.id, label: l.name, detail: `${l.text} (${FACTION_LABEL[l.faction]})`, go: () => act({ id: "law", choice: l.id }) }))
    : a.id === "prosecute" ? CHARS.filter((c) => canProsecute(w, c.id)).map((c) => ({ key: c.id, label: c.short, detail: `Infamia ${w.chars[c.id].infamia} · macht ${w.chars[c.id].power}`, go: () => act({ id: "prosecute", target: c.id }) }))
    : a.id === "network" ? CHARS.filter((c) => w.chars[c.id].alive).map((c) => ({ key: c.id, label: c.short, detail: `relatie ${w.chars[c.id].rel > 0 ? "+" : ""}${w.chars[c.id].rel}`, go: () => act({ id: "network", target: c.id }), off: w.chars[c.id].rel >= 3 ? "al je beste vriend" : undefined }))
    : a.id === "build" ? BUILDS.map((b) => ({ key: b.id, label: `${b.name} · ${b.cost} denarii`, detail: `${b.detail} +${b.faam} Faam.`, go: () => act({ id: "build", choice: b.id }),
      off: w.buildings.some((x) => x.prov === p.loc && x.kind === b.id && x.owner === "player") ? "Staat er al" : b.coast && PROV_INFO[p.loc]?.land !== "kust" ? "Alleen aan de kust" : p.denarii < b.cost ? `Te weinig denarii (${b.cost} nodig)` : undefined }))
    : a.id === "athens" ? SKILLS.map((sk) => ({ key: sk.id, label: sk.name, detail: `Nu ${p.skills[sk.id]} van ${SKILL_MAX}`, go: () => act({ id: "athens", choice: sk.id }), off: p.skills[sk.id] >= SKILL_MAX ? "Al op het hoogste niveau" : undefined }))
    : a.id === "marry" ? [
      ...brideOptions(w).map((c) => ({ key: c.id, label: `${c.daughter}, dochter van ${c.short}`, detail: `${FACTION_LABEL[c.faction]} · ${c.short} wordt je schoonvader (+2 relatie)`, go: () => act({ id: "marry", choice: c.id }) })),
      { key: "ridder", label: "Een rijke ridderdochter", detail: "Geen politieke band, wel 60 denarii bruidsschat", go: () => act({ id: "marry", choice: "ridder" }) }]
    : a.id === "govern" ? [
      { key: "eerlijk", label: "Eerlijk besturen", detail: "+25 denarii, +1 Faam", go: () => act({ id: "govern", choice: "eerlijk" }) },
      { key: "uitpersen", label: "Uitpersen", detail: "+70 denarii, +1 Infamia", go: () => act({ id: "govern", choice: "uitpersen" }) }]
    : null;
  return (
    <li className={`rounded-2xl border ${open ? "border-ink" : "border-line"} bg-bg p-3`}>
      <button className="flex w-full items-start justify-between gap-3 text-left disabled:cursor-not-allowed" disabled={disabled}
        onClick={() => (options ? setOpen(!open) : act({ id: a.id, target: a.target }))} aria-expanded={options ? open : undefined}>
        <span>
          <span className={`block font-bold ${disabled ? "text-mute" : ""}`}>{a.label}</span>
          <span className="block text-xs text-mute">{a.detail}</span>
        </span>
        <span className="shrink-0">
          {a.disabled ? <Tag tone="bg-stone">{a.disabled}</Tag> : a.id === "none" ? null : noAp && !inProloog(w) ? <Tag tone="bg-stone">Geen acties</Tag> : inProloog(w) ? null : <Tag tone="bg-butter">{options ? "Kies…" : "1 actie"}</Tag>}
        </span>
      </button>
      {open && options && (
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {options.map((o) => (
            <button key={o.key} disabled={!!o.off} onClick={o.go} className="rounded-xl bg-panel p-2 text-left text-sm shadow-soft hover:outline hover:outline-1 hover:outline-ink disabled:opacity-50">
              <b>{o.label}</b>{o.detail && <span className="block text-xs text-mute">{o.off ?? o.detail}</span>}
            </button>
          ))}
          {!options.length && <p className="text-sm text-mute">Niets te kiezen.</p>}
        </div>
      )}
    </li>
  );
}

function ProvincePanel({ w, d, fly, openForum }: { w: World; d: (a: Act) => void; fly: (id: string) => void; openForum: () => void }) {
  const id = w.selected, def = provDef(id), pv = w.provs[id];
  const here = inProloog(w) ? [] : CHARS.filter((c) => w.chars[c.id].alive && w.chars[c.id].loc === id);
  const acts = actionsFor(w, id);
  const p = w.player;
  const gov = pv.governor === "player" ? "Jij" : pv.governor ? charDef(pv.governor).short : null;
  return (
    <div>
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="font-display text-xl font-bold leading-tight">{def.name}</h3>
          <p className="text-sm text-mute">
            {pv.owner === "vrij" ? `Vrij gebied van de ${def.enemy} · kracht ${def.enemyStr}` : def.kind === "italia" ? "Italia, kerngebied van Rome" : "Romeinse provincie"}
            {gov && ` · gouverneur: ${gov}`}
          </p>
        </div>
        {p.loc !== id && <button className="btn-ghost shrink-0 text-sm" onClick={() => { d({ t: "W", a: { t: "SELECT", prov: p.loc } }); fly(p.loc); }}>Naar jezelf</button>}
      </div>
      {(here.length > 0 || p.loc === id) && (
        <div className="mt-2 flex flex-wrap gap-1">
          {p.loc === id && <Tag tone="bg-butter">Jij{p.office ? `, ${OFFICE_LABEL[p.office]}` : ""}</Tag>}
          {here.map((c) => <Tag key={c.id} tone="bg-stone">{c.short}{w.chars[c.id].office ? `, ${OFFICE_LABEL[w.chars[c.id].office!]}` : ""}</Tag>)}
        </div>
      )}
      {PROV_INFO[id] && (
        <div className="mt-3 rounded-2xl bg-bg p-3 text-sm">
          <div className="flex flex-wrap items-center gap-1">
            <Tag tone="bg-sage">{LAND_LABEL[PROV_INFO[id].land]}</Tag>
            {PROV_INFO[id].goods.map((g) => <Tag key={g} tone="bg-butter">{g}</Tag>)}
          </div>
          <p className="mt-1.5 text-mute">{PROV_INFO[id].note}</p>
          {(w.estates.includes(id) || w.patron.includes(id) || w.buildings.some((b) => b.prov === id && b.owner === "player")) && (
            <p className="mt-1.5 font-semibold">Van jou: {[w.estates.includes(id) && "een landgoed", w.patron.includes(id) && "beschermheer van de stad", ...w.buildings.filter((b) => b.prov === id && b.owner === "player").map((b) => BUILDS.find((x) => x.id === b.kind)!.name.toLowerCase())].filter(Boolean).join(", ")}</p>
          )}
          {cityOf(id) && !inProloog(w) && <Plattegrond w={w} prov={id} d={d} />}
        </div>
      )}
      {id === "latium" && (
        <button className="mt-3 flex w-full items-center justify-between gap-3 rounded-2xl border-2 border-ink bg-butter p-3 text-left" onClick={openForum}>
          <span><b className="block">Loop over het Forum</b><span className="block text-xs">De Senaat, de Rostra, de rechtbanken en de tempels. Kijk wie er in Rome is.</span></span>
          <span className="shrink-0 font-display text-xl" aria-hidden="true">→</span>
        </button>
      )}
      {unlockNote(w) && !inProloog(w) && <p className="mt-3 rounded-xl bg-butter px-3 py-2 text-sm">{unlockNote(w)}</p>}
      <ul className="mt-3 grid gap-2">
        {acts.map((a, i) => <ActionButton key={a.id + (a.target ?? "") + i} a={a} w={w} d={d} />)}
      </ul>
      {id !== "latium" && p.loc !== id && pv.owner !== "vrij" && <p className="mt-3 text-sm text-mute">Hier kun je alleen netwerken of studeren. Ambten en wetten zijn in Rome; besturen en veldtochten in je eigen provincie.</p>}
      {pv.owner === "vrij" && <p className="mt-3 text-sm text-mute">Als proconsul van een aangrenzende provincie kun je hier een veldtocht beginnen.</p>}
    </div>
  );
}

function PeoplePanel({ w, d, fly }: { w: World; d: (a: Act) => void; fly: (id: string) => void }) {
  return (
    <ul className="grid grid-cols-2 gap-2">
      {(inProloog(w) ? [] : CHARS).map((c) => {
        const st = w.chars[c.id];
        const mood = st.rel >= 2 ? "Vriend" : st.rel <= -2 ? "Vijand" : st.rel > 0 ? "Welgezind" : st.rel < 0 ? "Koel" : "Neutraal";
        return (
          <li key={c.id}>
            <PortraitCard name={c.short} tint={FCOL[c.faction]} dead={!st.alive}
              sub={st.alive ? `${ageOf(c.born, w.year)} jaar · ${st.office ? OFFICE_LABEL[st.office] : FACTION_LABEL[c.faction]}` : "†"}
              portrait={<CharPortrait w={w} id={c.id} className="block h-auto w-full" />}>
              {st.alive ? (
                <>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                    <RelMeter rel={st.rel} /><b>{mood}</b>
                  </div>
                  <div className="mt-1 text-xs text-mute">Macht {st.power}{st.infamia > 0 && <span className="text-down"> · Infamia {st.infamia}</span>} · {provDef(st.loc).name}</div>
                  <div className="mt-1 flex flex-wrap gap-1">{c.traits.slice(0, 2).map((t) => <Tag key={t} tone="bg-stone">{t}</Tag>)}</div>
                  {c.card && <div className="mt-1"><Tag tone={st.rel >= 2 ? "bg-sage" : "bg-powder"}>Kaart: {CARDS[c.card].name}</Tag></div>}
                  {VALUES[c.id] && <div className="mt-1 text-[11px] text-mute">{Object.entries(VALUES[c.id]).map(([v, n]) => `${n > 0 ? "Waardeert" : "Ergert zich aan"} ${VIRTUES[v as keyof typeof VIRTUES].name}`).join(" · ")}</div>}
                  {ensurePolitics(w).feuds.includes(c.id) && <div className="mt-1"><Tag tone="bg-coral">Vete met je huis</Tag></div>}
                  <button className="mt-1.5 text-xs font-bold underline" onClick={() => { d({ t: "W", a: { t: "SELECT", prov: st.loc } }); fly(st.loc); }}>Toon op de kaart</button>
                </>
              ) : <p className="mt-1 text-xs italic">{st.fate}</p>}
            </PortraitCard>
          </li>
        );
      })}
    </ul>
  );
}

// ---------- familie en stamboom ----------
function KinChip({ w, k, sel, onSel }: { w: World; k: Kin; sel: string | null; onSel: (id: string) => void }) {
  const isMe = k.id === w.playerKin, isHeir = heir(w)?.id === k.id;
  const age = ageOf(k.born, w.year);
  return (
    <button onClick={() => onSel(k.id)} aria-pressed={sel === k.id}
      className={`flex w-[78px] flex-col items-center rounded-xl border-2 bg-bg p-1 text-center text-[11px] leading-tight transition hover:-translate-y-0.5 ${sel === k.id ? "border-ink" : isMe ? "border-[#D4A537]" : "border-line"}`}>
      <span className="overflow-hidden rounded-lg"><KinPortrait w={w} k={k} size={66} /></span>
      <b className="mt-0.5 block w-full truncate">{k.name.split(" ")[0]}</b>
      <span className="text-mute">{k.alive ? `${age} jaar` : "†"}</span>
      {isMe && <span className="mt-0.5 rounded-full bg-butter px-1.5 font-bold">Jij</span>}
      {!isMe && isHeir && <span className="mt-0.5 rounded-full bg-sage px-1.5 font-bold">Erfgenaam</span>}
    </button>
  );
}

function FamilyPanel({ w }: { w: World }) {
  const [sel, setSel] = useState<string | null>(null);
  if (!w.family.length) return <p className="text-sm text-mute">Nog geen familie.</p>;
  const childrenOf = (k: Kin) => w.family.filter((c) => c.father === k.id || (c.mother === k.id && !c.father)).sort((a, b) => b.born - a.born);
  const node = (k: Kin): React.ReactNode => {
    const sp = kinOf(w, k.spouse);
    const kids = childrenOf(k);
    return (
      <li key={k.id}>
        <div className="flex items-start gap-1">
          <KinChip w={w} k={k} sel={sel} onSel={setSel} />
          {sp && <><span className="self-center font-display text-lg text-mute" aria-label="getrouwd met">∞</span><KinChip w={w} k={sp} sel={sel} onSel={setSel} /></>}
        </div>
        {k.married && <span className="mt-0.5 text-[11px] text-mute">∞ {k.married}</span>}
        {kids.length > 0 && <ul>{kids.map(node)}</ul>}
      </li>
    );
  };
  const root = w.family[0];
  const s = kinOf(w, sel ?? undefined) ?? me(w);
  const age = ageOf(s.born, w.year);
  const m = me(w), h = heir(w);
  return (
    <div className="grid gap-3">
      <p className="text-sm">Het huis van de <b>{m.name.split(" ")[1]}</b>. {h ? <>Je erfgenaam is <b>{h.name}</b>{ageOf(h.born, w.year) < 12 ? ", maar hij is nog te jong om het over te nemen" : ""}.</> : <span className="text-down">Je hebt nog geen erfgenaam: sterf je, dan sterft je huis met je.</span>}</p>
      <div className="ft -mx-1 overflow-x-auto pb-2"><ul>{node(root)}</ul></div>
      <div className="flex gap-3 rounded-2xl bg-bg p-3">
        <span className="shrink-0 overflow-hidden rounded-xl"><KinPortrait w={w} k={s} size={84} /></span>
        <div className="min-w-0 text-sm">
          <b className="font-display text-base">{s.name}</b>
          <div className="text-xs text-mute">{s.alive ? `${age} jaar` : "overleden"}{s.adopted ? " · geadopteerd" : ""}{s.edu && s.edu !== "adoptie" ? ` · opgevoed: ${s.edu}` : ""}</div>
          {s.traits.length > 0 && <div className="mt-1 flex flex-wrap gap-1">{s.traits.map((t) => <Tag key={t} tone="bg-stone">{t}</Tag>)}</div>}
          {s.fate && <p className="mt-1 text-xs italic">{s.fate}</p>}
          {s.sex === "m" && s.id !== w.playerKin && s.alive && Object.values(s.skills).some((v) => v > 0) && (
            <p className="mt-1 text-xs">Wat hij meeneemt: {SKILLS.filter((x) => s.skills[x.id] > 0).map((x) => `${x.name} ${s.skills[x.id]}`).join(", ")}</p>
          )}
        </div>
      </div>
      <p className="text-xs text-mute">Elke drie jaar kan je vrouw een kind krijgen. Zonen boven de 12 kunnen je opvolgen als je sterft of moet vluchten; de opvoeding die je ze geeft, nemen ze mee.</p>
    </div>
  );
}

function MePanel({ w }: { w: World }) {
  const p = w.player;
  const own = ownDeck(w), sit = situationCards(w);
  const off = nextOffice(w);
  return (
    <div className="grid gap-3">
      <div className="flex items-center gap-3">
        <span className="shrink-0 overflow-hidden rounded-2xl border-2 border-[#D4A537]"><KinPortrait w={w} k={me(w)} size={76} /></span>
        <div>
          <b className="font-display text-lg">{p.name}</b>
          <div className="text-sm text-mute">{ageOf(p.born, w.year)} jaar · leefstijl: {LIFESTYLES.find((l) => l.id === p.lifestyle)!.name}{p.spouse ? ` · getrouwd met ${p.spouse}` : ""}</div>
          <div className="text-sm">Loopbaan: {p.was.length ? p.was.map((o) => OFFICE_LABEL[o]).join(" → ") : "nog geen ambt"}{off ? ` · volgende: ${OFFICE_LABEL[off]} (${FAAM_NEEDED[off]} Faam)` : ""}</div>
        </div>
      </div>
      <section>
        <h4 className="font-bold">Vaardigheden</h4>
        <p className="text-xs text-mute">Elk punt is een kaart. Je leefstijl groeit elke 2 jaar vanzelf; met studeren sneller.</p>
        <ul className="mt-1 grid gap-1 text-sm">
          {SKILLS.map((sk) => (
            <li key={sk.id} className="flex items-center justify-between gap-2">
              <span>{sk.name}{sk.id === p.lifestyle && <span className="ml-1 text-xs text-mute">(leefstijl)</span>}</span>
              <span className="flex gap-1">{Array.from({ length: SKILL_MAX }, (_, i) => <i key={i} className={`block h-3 w-3 rounded-full border-2 border-ink ${i < p.skills[sk.id] ? "bg-ink" : ""}`} />)}</span>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h4 className="font-bold">Je stapel ({own.length + sit.length} kaarten)</h4>
        <div className="mt-1 flex flex-wrap gap-1">
          {own.map((id, i) => <Tag key={i} tone={isUpgraded(id) ? "bg-powder" : "bg-stone"}>{CARDS[id].name}</Tag>)}
          {sit.map((id, i) => <Tag key={"s" + i} tone={["huwelijk", "fasces", "praetexta"].includes(id) ? "bg-butter" : /^(f_|dignitas|pietas|gloria)/.test(id) ? "bg-lav" : "bg-sage"}>{CARDS[id].name}</Tag>)}
        </div>
        <p className="mt-1 text-xs text-mute">Grijs: je eigen kaarten. Blauw: verbeterd. Groen: kaarten van vrienden. Geel: je ambt en je huwelijk. Lila: je deugden en de steun van facties. Na elke gewonnen confrontatie kies je een nieuwe kaart en kun je er een verbeteren of schrappen.</p>
      </section>
      <section>
        <h4 className="font-bold">Relics ({relicSources(w).length})</h4>
        {relicSources(w).length === 0 && <p className="text-xs text-mute">Nog geen. Relics komen van ambten, vrienden, bouwwerken en beloningen, en werken in elke zitting.</p>}
        <ul className="mt-1 grid gap-1 text-sm">
          {relicSources(w).map((r) => <li key={r.id}><b>{RELICS[r.id].name}</b> <span className="text-xs text-mute">({r.from})</span><br /><span className="text-xs">{RELICS[r.id].text}</span></li>)}
        </ul>
      </section>
      {(p.laws.length > 0 || p.conquests.length > 0 || p.victories > 0) && (
        <section className="text-sm">
          {p.laws.length > 0 && <p>Wetten: {p.laws.map((l) => LAWS.find((x) => x.id === l)!.name).join(", ")}</p>}
          {p.conquests.length > 0 && <p>Veroverd: {p.conquests.map((c) => provDef(c).name).join(", ")}</p>}
          {p.victories > 0 && <p>Overwinningen: {p.victories} · legerkracht {armyStrength(w)}</p>}
        </section>
      )}
    </div>
  );
}

// ---------- aanzien: deugden, facties, beloften en keerpunten ----------
const PCOL: Record<Party, string> = { opt: FCOL.opt, pop: FCOL.pop, eq: GOLD };
function PartyMeter({ v, color }: { v: number; color: string }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`stand ${v}`}>
      {[-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5].map((x) => (
        <i key={x} className={`block h-2.5 rounded-sm ${x === 0 ? "w-0.5 bg-ink/40" : "w-3"} ${x < 0 && v <= x ? "bg-coral" : x !== 0 && !(x > 0 && v >= x) ? "bg-stone" : ""}`}
          style={x > 0 && v >= x ? { background: color } : undefined} />
      ))}
    </span>
  );
}

function StandingPanel({ w }: { w: World }) {
  const pol = ensurePolitics(w);
  const fan = (v: string, sign: number) => CHARS.filter((c) => (VALUES[c.id] as Record<string, number> | undefined)?.[v] === sign).map((c) => c.short);
  return (
    <div className="grid gap-4">
      <section>
        <h4 className="font-display text-base font-bold">Deugden</h4>
        <p className="text-xs text-mute">Bij {VIRTUE_CARD_AT} krijg je de kaart van een deugd, vanaf 6 zoeken mensen die haar waarderen je op. Je sterkste deugd bepaalt welke kaarten je na een overwinning vaker ziet.</p>
        <ul className="mt-2 grid gap-2">
          {VIRTUE_IDS.map((v) => {
            const n = pol.virtues[v], likes = fan(v, 1), hates = fan(v, -1);
            return (
              <li key={v} className="rounded-2xl bg-bg p-2.5 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <b className="font-display">{VIRTUES[v].name}</b>
                  <span className="flex gap-0.5" aria-label={`${n} van ${VIRTUE_MAX}`}>{Array.from({ length: VIRTUE_MAX }, (_, i) => <i key={i} className={`block h-2.5 w-2.5 rounded-full border border-ink/50 ${i < n ? "bg-ink" : ""} ${i === VIRTUE_CARD_AT - 1 ? "outline outline-2 outline-offset-1 outline-[#D4A537]" : ""}`} />)}</span>
                </div>
                <div className="text-xs text-mute">{VIRTUES[v].text}. Groeit door {VIRTUES[v].from}.</div>
                <div className="mt-1 flex flex-wrap gap-1 text-xs">
                  <Tag tone={n >= VIRTUE_CARD_AT ? "bg-lav" : "bg-stone"}>Kaart: {CARDS[v].name}{n >= VIRTUE_CARD_AT ? "" : ` (bij ${VIRTUE_CARD_AT})`}</Tag>
                  {likes.length > 0 && <Tag tone="bg-sage">Gewaardeerd door {likes.join(", ")}</Tag>}
                  {hates.length > 0 && <Tag tone="bg-peach">Ergert {hates.join(", ")}</Tag>}
                </div>
              </li>
            );
          })}
        </ul>
      </section>
      <section>
        <h4 className="font-display text-base font-bold">Facties</h4>
        <p className="text-xs text-mute">Elke factie heeft een eigen agenda en onthoudt hoe je stemde. Bij 3 krijg je hun kaart, bij −3 keren ze zich tegen je. Een gunst vergeten ze sneller dan een belediging, ook bij je erfgenaam.</p>
        <ul className="mt-2 grid gap-2">
          {PARTY_IDS.map((id) => {
            const P = PARTIES[id], v = pol.standing[id], mem = memoryOf(w, id);
            return (
              <li key={id} className="rounded-2xl bg-bg p-2.5 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <b className="flex items-center gap-1.5 font-display"><i className="block h-3 w-3 rounded-sm" style={{ background: PCOL[id] }} />{P.name}</b>
                  <span className="flex items-center gap-2"><PartyMeter v={v} color={PCOL[id]} /><b className="w-6 text-right">{v > 0 ? `+${v}` : v}</b></span>
                </div>
                <div className="text-xs text-mute">Willen: {P.wants} Leiders: {P.leaders.map((c) => charDef(c).short).join(", ")}.</div>
                <div className="mt-1 text-xs">
                  {v >= 3 ? <><b>Bondgenoot.</b> {P.friendly} Kaart: {CARDS[P.card].name}.</> : v <= -3 ? <span className="text-down"><b>Vijandig.</b> {P.hostile}</span> : <>Neutraal. Bij 3: kaart {CARDS[P.card].name}.</>}
                </div>
                {mem.length > 0 && (
                  <div className="mt-1.5 border-t border-line pt-1.5 text-xs">
                    <b>Ze onthouden:</b>
                    <ul className="mt-0.5 grid gap-0.5">{mem.map((m, i) => <li key={i}>{voteLine(m, id, w)}</li>)}</ul>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>
      <section>
        <h4 className="font-display text-base font-bold">Beloften en vetes</h4>
        {pol.promises.length === 0 && pol.feuds.length === 0 && <p className="text-xs text-mute">Je bent niemand iets schuldig, en niemand zweert wraak. Nog niet.</p>}
        <ul className="mt-1 grid gap-1 text-sm">
          {pol.promises.map((pr) => (
            <li key={pr.id} className="rounded-xl bg-peach/50 px-3 py-1.5">
              <b>Aan {charDef(pr.to).short}:</b> {pr.text}
              <span className="block text-xs text-mute">{pr.kind === "zwijgplicht" ? "Geldt zolang Catilina leeft" : pr.vote ? "Bij de stemming over die wet" : `Wordt opgeëist rond ${yearOf(pr.due)} v.Chr.`}{pr.by !== w.player.name ? ` · beloofd door je vader ${pr.by.split(" ")[0]}` : ""}</span>
            </li>
          ))}
          {pol.feuds.filter((id) => w.chars[id]?.alive).map((id) => (
            <li key={id} className="rounded-xl bg-coral/40 px-3 py-1.5"><b>Vete met {charDef(id).short}.</b> <span className="text-xs">Gaat over op je erfgenaam.</span></li>
          ))}
        </ul>
      </section>
      <section>
        <h4 className="font-display text-base font-bold">Keerpunten van je huis</h4>
        {pol.marks.length === 0 ? <p className="text-xs text-mute">Spartacus, Catilina en de Rubicon komen nog. Elke keuze laat een kaart en een herinnering achter.</p> : (
          <ol className="mt-1 grid gap-1 text-sm">
            {pol.marks.map((m, i) => <li key={i} className="rounded-xl bg-butter/50 px-3 py-1.5"><span className="mr-2 text-xs font-bold text-mute">{m.year}</span>{m.text}{m.by !== w.player.name ? <span className="text-xs text-mute"> · {m.by.split(" ")[0]}</span> : null}</li>)}
          </ol>
        )}
      </section>
    </div>
  );
}

function ChroniclePanel({ w }: { w: World }) {
  const list = [...w.news].reverse();
  return (
    <ol className="grid gap-1.5 text-sm">
      {list.map((n, i) => (
        <li key={i} className={`rounded-xl px-3 py-1.5 ${n.tone === "good" ? "bg-sage/50" : n.tone === "bad" ? "bg-coral/40" : "bg-bg"}`}>
          <span className="mr-2 text-xs font-bold text-mute">{n.year}</span>{n.text}
        </li>
      ))}
    </ol>
  );
}

// ---------- het Forum ----------
// Je loopt als je eigen personage over het Forum. Gebouwen zijn deuren naar spelmomenten,
// de andere personages lopen er rond en zijn aan te klikken.
const KIN_TOGA = [0xd9b8c4, 0xb9c9dd, 0xcfd9b8, 0xe6cfa8, 0xc9b8dd];
function kinRole(w: World, k: Kin): string {
  const m = me(w);
  if (k.id === m.spouse) return k.sex === "f" ? "Je vrouw" : "Je man";
  if (k.id === m.mother) return "Je moeder";
  if (k.id === m.father) return "Je vader";
  if (k.father === m.id || k.mother === m.id) return k.sex === "f" ? "Je dochter" : "Je zoon";
  if (k.father && k.father === m.father) return k.sex === "f" ? "Je zus" : "Je broer";
  return "Familie";
}
function forumPeople(w: World): { people: ForumPerson[]; me: ForumMe } {
  const p = w.player;
  const people: ForumPerson[] = [];
  for (const c of CHARS) {
    const st = w.chars[c.id];
    if (!st.alive || st.loc !== "latium") continue;
    const spot = SPOTS[HAUNTS[c.id] ?? "lacus"];
    people.push({ id: c.id, name: c.short, sub: st.office ? OFFICE_LABEL[st.office] : FACTION_LABEL[c.faction], color: FCOL[c.faction], at: spot,
      border: st.office ? 0x7a1f2b : charRank(w, c.id) === "senator" ? 0x5b3a6b : null, toga: 0xf4f0e6, hair: [0x2b1d14, 0x4a3a2a, 0x6b6460][c.look % 3] });
  }
  let i = 0;
  for (const k of w.family) {
    if (!k.alive || k.id === w.playerKin || k.married) continue;
    const age = ageOf(k.born, w.year);
    if (age < 3) continue;
    const [fx, fz] = SPOTS.family, a = i++ * 1.3;
    people.push({ id: k.id, name: k.name.split(" ")[0], sub: kinRole(w, k), color: age < 15 ? KIN_TINT.kid : k.sex === "f" ? KIN_TINT.f : KIN_TINT.m,
      at: [fx + Math.cos(a) * 3, fz + Math.sin(a) * 3], scale: age < 16 ? 0.55 + age * 0.028 : 1,
      toga: k.sex === "f" ? KIN_TOGA[k.look % KIN_TOGA.length] : age < 16 ? 0xf2ede2 : 0xf4f0e6, border: k.sex === "m" && age < 16 ? 0x7a1f2b : null,
      hair: age > 55 ? 0x9a948c : 0x3a2a1c });
  }
  const meDef: ForumMe = { name: p.name, border: p.office ? 0x7a1f2b : p.was.length ? 0x5b3a6b : null, present: p.loc === "latium" };
  return { people, me: meDef };
}

function ForumDoorPanel({ w, d, id }: { w: World; d: (a: Act) => void; id: string }) {
  const I = FORUM_INFO[id], door = DOORS[id];
  const here = w.player.loc === "latium";
  const acts = door ? actionsFor(w, "latium").filter((a) => door.actions.includes(a.id)) : [];
  return (
    <div>
      <p className="text-xs font-bold uppercase tracking-wide text-mute">{I?.nl}</p>
      <h3 className="font-display text-xl font-bold leading-tight">{I?.name ?? id}</h3>
      {door && (
        <div className="mt-2 rounded-2xl bg-butter/60 p-3">
          <b>{door.title}</b>
          <p className="text-sm">{door.text}</p>
          {!here ? <p className="mt-2 text-sm font-semibold">Je bent nu in {provDef(w.player.loc).name}. Reis eerst naar Rome om hier iets te doen.</p>
            : acts.length ? <ul className="mt-2 grid gap-2">{acts.map((a, i) => <ActionButton key={a.id + i} a={a} w={w} d={d} />)}</ul>
            : <p className="mt-2 text-sm text-mute">{door.closed ?? "Hier kun je nu niets doen."}</p>}
        </div>
      )}
      {I && (
        <details className="mt-3 text-sm" open={!door}>
          <summary className="cursor-pointer font-bold">Over dit gebouw</summary>
          <p className="mt-1 text-xs text-mute">{I.date}</p>
          {I.text.map((t: string, i: number) => <p key={i} className="mt-1.5">{t}</p>)}
          <p className="mt-2 rounded-xl bg-bg p-2 text-xs"><b>Hoe zeker is dit?</b> {I.certainty}</p>
          <p className="mt-2 text-xs text-mute">Bronnen: {I.sources.join("; ")}</p>
        </details>
      )}
      <p className="mt-3 text-xs text-mute">Het Forum staat hier zoals het eruitzag in 14 n.Chr., onder Augustus. Een versie uit jouw tijd volgt later.</p>
    </div>
  );
}

function ForumPersonPanel({ w, d, id }: { w: World; d: (a: Act) => void; id: string }) {
  const p = w.player, here = p.loc === "latium";
  const c = CHARS.find((x) => x.id === id);
  if (c) {
    const st = w.chars[id];
    const mood = st.rel >= 2 ? "Vriend" : st.rel <= -2 ? "Vijand" : st.rel > 0 ? "Welgezind" : st.rel < 0 ? "Koel" : "Neutraal";
    const all = actionsFor(w, "latium");
    const net = all.find((a) => a.id === "network"), pros = all.find((a) => a.id === "prosecute");
    const act = (x: Omit<Extract<WAction, { t: "ACT" }>, "t">) => d({ t: "W", a: { t: "ACT", ...x } });
    const noAp = w.actions <= 0 || w.phase !== "turn";
    return (
      <div>
        <div className="flex gap-3">
          <span className="shrink-0 overflow-hidden rounded-2xl shadow-soft"><CharPortrait w={w} id={id} size={96} /></span>
          <div className="min-w-0">
            <h3 className="font-display text-xl font-bold leading-tight">{c.name}</h3>
            <p className="text-sm text-mute">{ageOf(c.born, w.year)} jaar · {FACTION_LABEL[c.faction]}{st.office ? ` · ${OFFICE_LABEL[st.office]}` : ""}</p>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm"><RelMeter rel={st.rel} /><b>{mood}</b></div>
            <p className="text-xs text-mute">Macht {st.power}{st.infamia > 0 && <span className="text-down"> · Infamia {st.infamia}</span>}</p>
          </div>
        </div>
        <div className="mt-2 flex flex-wrap gap-1">{c.traits.map((t) => <Tag key={t} tone="bg-stone">{t}</Tag>)}</div>
        {c.card && <p className="mt-2 text-sm"><Tag tone={st.rel >= 2 ? "bg-sage" : "bg-powder"}>Kaart: {CARDS[c.card].name}</Tag> {st.rel >= 2 ? "Deze kaart zit in je stapel." : "Als hij je vriend wordt (relatie 2), krijg je deze kaart."}</p>}
        {here ? (
          <div className="mt-3 grid gap-2">
            {net && (
              <button className="rounded-2xl border border-line bg-bg p-3 text-left disabled:opacity-60" disabled={!!net.disabled || noAp || st.rel >= 3}
                onClick={() => act({ id: "network", target: id })}>
                <b className="block">Een gesprek met {c.short}</b>
                <span className="text-xs text-mute">{st.rel >= 3 ? "Al je beste vriend" : net.disabled ?? (noAp ? "Geen acties meer dit jaar" : "Netwerken: 15 denarii, +1 relatie. Kost een actie.")}</span>
              </button>
            )}
            {pros && canProsecute(w, id) && (
              <button className="rounded-2xl border border-line bg-bg p-3 text-left disabled:opacity-60" disabled={!!pros.disabled || noAp}
                onClick={() => act({ id: "prosecute", target: id })}>
                <b className="block">{c.short} aanklagen</b>
                <span className="text-xs text-mute">{pros.disabled ?? (noAp ? "Geen acties meer dit jaar" : `Infamia ${st.infamia}: een proces in de Basilica. Kost een actie.`)}</span>
              </button>
            )}
          </div>
        ) : <p className="mt-3 text-sm text-mute">Je bent nu in {provDef(p.loc).name}; in Rome kun je met {c.short} praten.</p>}
      </div>
    );
  }
  const k = kinOf(w, id);
  if (!k) return null;
  const age = ageOf(k.born, w.year);
  return (
    <div className="flex gap-3">
      <span className="shrink-0 overflow-hidden rounded-2xl shadow-soft"><KinPortrait w={w} k={k} size={96} /></span>
      <div className="min-w-0 text-sm">
        <h3 className="font-display text-xl font-bold leading-tight">{k.name}</h3>
        <p className="text-mute">{kinRole(w, k)} · {age} jaar{k.adopted ? " · geadopteerd" : ""}</p>
        {k.traits.length > 0 && <div className="mt-1 flex flex-wrap gap-1">{k.traits.map((t) => <Tag key={t} tone="bg-stone">{t}</Tag>)}</div>}
        {k.edu && k.edu !== "adoptie" && <p className="mt-1">Opgevoed: {k.edu}</p>}
        {heir(w)?.id === k.id && <p className="mt-1 font-bold">Je erfgenaam</p>}
      </div>
    </div>
  );
}

function ForumView({ w, d, active, forceWebGL, onClose }: { w: World; d: (a: Act) => void; active: boolean; forceWebGL: boolean; onClose: () => void }) {
  const host = useRef<HTMLDivElement>(null), overlay = useRef<HTMLDivElement>(null);
  const view = useRef<ForumWalk | null>(null);
  const [backend, setBackend] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [panel, setPanel] = useState<{ kind: "door" | "person"; id: string } | null>(null);
  const [near, setNear] = useState<string | null>(null);
  const fp = useMemo(() => forumPeople(w), [w]);
  const latest = useRef(fp); latest.current = fp;
  useEffect(() => {
    let dead = false;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    createForumWalk(host.current!, overlay.current!, {
      onDoor: (id) => setPanel({ kind: "door", id }), onPerson: (id) => setPanel({ kind: "person", id }), onNear: setNear, forceWebGL, reducedMotion: reduced,
    }).then((v) => {
      if (dead) { v.dispose(); return; }
      view.current = v; setBackend(v.backend);
      v.setPeople(latest.current.people, latest.current.me);
    }).catch((e) => { console.error(e); setErr(String(e?.message ?? e)); });
    return () => { dead = true; view.current?.dispose(); view.current = null; };
  }, [forceWebGL]);
  useEffect(() => { view.current?.setPeople(fp.people, fp.me); }, [fp, backend]);
  useEffect(() => { view.current?.setActive(active); }, [active, backend]);
  useEffect(() => { if (panel?.kind !== "door") view.current?.select(null); }, [panel]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape" && active) { if (panel) setPanel(null); else onClose(); } };
    addEventListener("keydown", k); return () => removeEventListener("keydown", k);
  }, [panel, active, onClose]);
  const inRome = w.player.loc === "latium";
  const travel = !inRome ? actionsFor(w, "latium").find((a) => a.id === "travel") : undefined;
  const nearName = near ? FORUM_INFO[near]?.name : null;
  const nearDoor = near ? DOORS[near] : null;
  return (
    <div className={`fixed inset-0 z-30 bg-[#1b140d] ${active ? "" : "invisible"}`} role="region" aria-label="Het Forum Romanum">
      <div ref={host} className="absolute inset-0" />
      <div ref={overlay} className="fw-overlay pointer-events-none absolute inset-0" />
      {!backend && !err && <p className="absolute inset-0 grid place-items-center p-6 text-center font-display text-lg text-[#fff3d6]">Je loopt het Forum op…</p>}
      {err && <p className="absolute inset-0 grid place-items-center p-6 text-center text-[#fff3d6]">Het Forum kon niet laden ({err}). Probeer WebGL onderaan de kaart.</p>}
      <div className="pointer-events-none absolute inset-x-2 top-2 flex flex-wrap items-start gap-2">
        <div className="pointer-events-auto rounded-2xl bg-panel/95 px-3 py-1.5 shadow-lift">
          <div className="font-display text-lg font-bold leading-tight">Forum Romanum</div>
          <div className="text-[11px] font-bold text-mute">{w.year} v.Chr. · {Math.max(0, w.actions)} {w.actions === 1 ? "actie" : "acties"} over</div>
        </div>
        <button className="btn pointer-events-auto ml-auto" onClick={onClose}>Terug naar de kaart</button>
      </div>
      {!inRome && (
        <div className="pointer-events-auto absolute left-1/2 top-20 w-[min(560px,calc(100vw-16px))] -translate-x-1/2 rounded-2xl bg-butter p-3 text-sm shadow-lift">
          <b>Je bent nu in {provDef(w.player.loc).name}.</b> Je kijkt rond, maar om hier iets te doen moet je eerst naar Rome reizen.
          {travel && <ul className="mt-2"><ActionButton a={travel} w={w} d={d} /></ul>}
        </div>
      )}
      {nearName && !panel && (
        <button className="pointer-events-auto absolute bottom-16 left-1/2 max-w-[calc(100vw-16px)] -translate-x-1/2 truncate rounded-full bg-black/70 px-4 py-2 text-sm text-[#fff3d6]" onClick={() => setPanel({ kind: "door", id: near! })}>
          <b className="font-display text-[#f2c14e]">{nearName}</b> {nearDoor ? `· ${nearDoor.title}` : ""} <span className="opacity-80">· druk E of tik</span>
        </button>
      )}
      <div className="pointer-events-auto absolute bottom-2 left-2 flex flex-wrap items-center gap-2">
        <span className="flex overflow-hidden rounded-full bg-panel/95 text-sm font-bold shadow-soft">
          <button className="px-3 py-1.5" onClick={() => view.current?.zoom(-1)} aria-label="Inzoomen">+</button>
          <button className="px-3 py-1.5" onClick={() => view.current?.zoom(1)} aria-label="Uitzoomen">−</button>
        </span>
        <span className="hidden rounded-full bg-black/55 px-3 py-1.5 text-[11px] text-white sm:inline">{backend ?? "…"} · WASD of tik om te lopen · slepen draait · klik op gebouwen en mensen</span>
      </div>
      {panel && (
        <aside className="pointer-events-auto absolute inset-x-0 bottom-0 max-h-[62dvh] overflow-auto rounded-t-3xl bg-panel p-4 shadow-lift sm:inset-x-auto sm:bottom-3 sm:right-3 sm:top-20 sm:max-h-none sm:w-[400px] sm:rounded-3xl"
          role="dialog" aria-label="Details">
          <button className="float-right -mr-1 -mt-1 grid h-11 w-11 place-items-center rounded-xl text-2xl" onClick={() => setPanel(null)} aria-label="Sluiten">×</button>
          {panel.kind === "door" ? <ForumDoorPanel w={w} d={d} id={panel.id} /> : <ForumPersonPanel w={w} d={d} id={panel.id} />}
        </aside>
      )}
    </div>
  );
}

// ---------- schermen ----------
function CreateScreen({ s, d }: { s: Saved; d: (a: Act) => void }) {
  const c = s.create;
  const jeugd = STEPS.find((x) => x.id === "jeugd")!;
  const steps = ["Afkomst", "Opleiding", "Leefstijl", "Partij"];
  let body: React.ReactNode;
  const Opt = ({ title, text, tags, onClick }: { title: string; text: string; tags?: string[]; onClick: () => void }) => (
    <button onClick={onClick} className="rounded-2xl border border-line bg-panel/95 p-4 text-left shadow-soft backdrop-blur transition hover:-translate-y-0.5 hover:border-ink hover:shadow-lift">
      <div className="font-display text-lg font-bold leading-tight">{title}</div>
      <p className="mt-1 text-sm">{text}</p>
      {tags && <div className="mt-2 flex flex-wrap gap-1">{tags.map((t) => <Tag key={t} tone="bg-sage">{t}</Tag>)}</div>}
    </button>
  );
  if (c.step === 0) body = (
    <>
      <h2 className="font-display text-2xl font-bold">Wie ben je?</h2>
      <p>Je bent een jonge man uit een provinciestadje. Rome is ver weg, maar je droomt van het consulaat. Kies je afkomst.</p>
      <div className="mt-3 grid gap-3 md:grid-cols-3">{CHARACTERS.map((o) => <Opt key={o.id} title={o.title} text={o.text} tags={[...bonusText(o.bonus), ...(o.flavor ? [o.flavor] : [])]} onClick={() => d({ t: "PICK", opt: o, key: "char" })} />)}</div>
    </>
  );
  else if (c.step === 1) body = (
    <>
      <h2 className="font-display text-2xl font-bold">{jeugd.title}</h2>
      <p>{jeugd.text}</p>
      <div className="mt-3 grid gap-3 md:grid-cols-2">{jeugd.options.map((o) => <Opt key={o.id} title={o.title} text={o.text} tags={bonusText(o.bonus)} onClick={() => d({ t: "PICK", opt: o, key: "jeugd" })} />)}</div>
    </>
  );
  else if (c.step === 2) body = (
    <>
      <h2 className="font-display text-2xl font-bold">Je leefstijl</h2>
      <p>Waar besteed je je vrije tijd aan? Deze vaardigheid groeit elke twee jaar vanzelf, en je kunt er extra op studeren. Elk punt is een kaart.</p>
      <div className="mt-3 grid gap-3 md:grid-cols-3">{LIFESTYLES.map((l) => <Opt key={l.id} title={l.name} text={l.text} tags={[`Groeit: ${SKILLS.find((x) => x.id === l.id)!.name}`]} onClick={() => d({ t: "LIFESTYLE", id: l.id })} />)}</div>
    </>
  );
  else body = (
    <>
      <h2 className="font-display text-2xl font-bold">Optimaten of populares?</h2>
      <p>De senaat is verdeeld. De optimaten verdedigen het gezag van de oude families; de populares zoeken steun bij het volk. Je kunt later nog draaien.</p>
      <div className="mt-3 grid gap-3 md:grid-cols-3">
        <Opt title="Optimaten" text="Cato en Cicero zijn je natuurlijke bondgenoten. Caesar en Clodius wantrouwen je." onClick={() => d({ t: "FACTION", factio: -1 })} />
        <Opt title="Populares" text="Caesar en Clodius zien je als een van hen. Cato vindt je gevaarlijk." onClick={() => d({ t: "FACTION", factio: 1 })} />
        <Opt title="Niemands man" text="Je houdt alle deuren open. Niemand vertrouwt je echt, niemand haat je." onClick={() => d({ t: "FACTION", factio: 0 })} />
      </div>
    </>
  );
  const p = c.pro;
  return (
    <div className="relative z-10 mx-auto max-w-5xl px-4 py-6">
      <header className="rounded-3xl bg-panel/90 p-4 shadow-soft backdrop-blur">
        <h1 className="font-display text-3xl font-bold">Cursus Honorum · Eén leven</h1>
        <p className="text-mute">Van jonge Romein tot de crisis van 49 v.Chr. De geschiedenis ligt open: Pompeius, Crassus, Caesar en Cato leven hun eigen leven.</p>
        <ol className="mt-2 flex flex-wrap gap-1 text-xs font-bold">
          {steps.map((l, i) => <li key={l} className={`rounded-full px-2 py-1 ${i < c.step ? "bg-sage" : i === c.step ? "bg-butter outline outline-1 outline-ink" : "bg-stone text-mute"}`}>{l}</li>)}
        </ol>
      </header>
      <main className="mt-4 rounded-3xl bg-panel/80 p-4 shadow-soft backdrop-blur">{body}</main>
      {c.step > 0 && (
        <aside className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl bg-panel/90 p-3 text-sm shadow-soft backdrop-blur">
          <b>{CHARACTERS.find((x) => x.id === p.char)?.title}</b>
          {SKILLS.filter((sk) => p.skills[sk.id] > 0).map((sk) => <Tag key={sk.id} tone="bg-stone">{sk.name} {p.skills[sk.id]}</Tag>)}
          <span>{p.denarii} denarii</span>
          <button className="ml-auto text-xs font-bold underline" onClick={() => d({ t: "BACK" })}>Opnieuw kiezen</button>
        </aside>
      )}
    </div>
  );
}

type Tab = "prov" | "people" | "fam" | "aanzien" | "me" | "news";

type MapCtl = { mode: MapMode; setMode: (m: MapMode) => void; backend: string | null; err: string | null; fly: (id: string) => void; tab: Tab; setTab: (t: Tab) => void; openForum: () => void };

function WorldScreen({ s, d, forceWebGL, toggleGl, ctl }: { s: Saved; d: (a: Act) => void; forceWebGL: boolean; toggleGl: () => void; ctl: MapCtl }) {
  const w = s.world!;
  const p = w.player;
  const { tab, setTab, mode, setMode, backend, err, fly } = ctl;
  const inSession = !!s.game;
  useEffect(() => { if (w.phase === "province") setTab("prov"); }, [w.phase, setTab]);
  const ev = w.event;
  const showYearly = !!s.yearly?.length && !inSession && w.phase !== "end";
  const succ = !showYearly && !!w.succession && w.phase !== "end";
  const reward = !showYearly && !succ && !!w.reward && w.phase !== "end";
  const blocked = showYearly || succ || reward;
  const off = nextOffice(w);
  const need = off ? FAAM_NEEDED[off] : null;

  if (inSession && s.game) {
    return (
      <>
        <Session key={s.game.seed} s={s.game} dispatch={(a) => d({ t: "G", a })} hints={s.hints}
          title={s.game.sc.title} demo={s.demo}
          end={<button className="btn" onClick={() => d({ t: "FINISH" })}>Terug naar de kaart</button>} />
      </>
    );
  }

  return (
    <div className="pointer-events-none relative z-10 lg:fixed lg:inset-0">
      <div className="pointer-events-none relative h-[58dvh] min-h-[340px] overflow-hidden lg:absolute lg:inset-0 lg:h-auto">
        {!backend && !err && <p className="absolute inset-0 grid place-items-center text-sm font-bold">De kaart van de wereld wordt getekend…</p>}
        {err && <p className="absolute inset-0 grid place-items-center p-6 text-center text-sm">De 3D-kaart kon niet laden ({err}). Kies provincies in het paneel.</p>}
        {/* HUD */}
        <div className="pointer-events-none absolute inset-x-2 top-2 flex flex-wrap items-start gap-2">
          <div className="pointer-events-auto flex max-w-full flex-nowrap items-center gap-0.5 overflow-x-auto rounded-2xl bg-panel/95 p-1 shadow-lift backdrop-blur sm:gap-1 sm:p-1.5">
            <div className="shrink-0 px-1.5 leading-tight sm:px-2">
              <div className="font-display text-lg font-bold">{inProloog(w) ? (p.loc === w.home?.prov ? w.home?.town : p.loc === "latium" ? "Rome" : provDef(p.loc).city?.name ?? provDef(p.loc).name) : `${w.year} v.Chr.`}</div>
              <div className="text-[11px] font-bold text-mute">{inProloog(w) ? `Stap ${w.chapter} van 6 · nobody` : `Jaar ${Math.min(w.turn, TURNS)} van ${TURNS} · ${ageOf(p.born, w.year)} jaar`}</div>
            </div>
            <Stat label="Ambt" value={p.office ? OFFICE_LABEL[p.office] : "Burger"} />
            <Stat label="Denarii" value={p.denarii} tone={p.denarii < 0 ? "bg-coral/50" : ""} />
            <Stat label="Faam" value={<>{p.faam}{need != null && p.faam < need && <span className="text-xs text-mute">/{need}</span>}</>} hint="Nodig voor ambten" />
            {(!inProloog(w) || w.chapter! >= 4) && <Stat label="Infamia" value={p.infamia} tone={p.infamia >= 3 ? "bg-coral/50" : ""} hint="Vanaf 3 kunnen vijanden je aanklagen" />}
            {!inProloog(w) && <><button className="shrink-0 rounded-xl text-left hover:bg-bg" onClick={() => setTab("aanzien")} title="Dignitas, Pietas en Gloria: bij 5 krijg je de kaart van die deugd">
              <Stat label="Deugden" value={<span className="flex gap-1.5 text-sm">{VIRTUE_IDS.map((v) => <span key={v} className={ensurePolitics(w).virtues[v] >= VIRTUE_CARD_AT ? "" : "text-mute"}>{VIRTUES[v].name[0]}{ensurePolitics(w).virtues[v]}</span>)}</span>} />
            </button>
            <Stat label="Spanning" value={<span className="flex gap-0.5 pt-1">{Array.from({ length: 6 }, (_, i) => <i key={i} className={`block h-2.5 w-2.5 rounded-full ${i * 2 + 1 < w.tension ? "bg-down" : i * 2 < w.tension ? "bg-coral" : "bg-stone"}`} />)}</span>} hint="Hoe dicht de Republiek bij een burgeroorlog is" /></>}
          </div>
          {inProloog(w) ? (
            <div className="pointer-events-auto fixed left-2 top-[4.6rem] z-10 max-w-[min(380px,60vw)] rounded-2xl bg-butter p-2.5 text-sm shadow-lift">
              <b className="font-display">{CHAPTER_GOAL[w.chapter!](w).title}</b>
              <p>{CHAPTER_GOAL[w.chapter!](w).goal}</p>
              <button className="btn mt-1.5 min-h-[34px] px-3 text-xs" onClick={() => d({ t: "W", a: { t: "SELECT", prov: p.loc } })}>Verder: ga naar je doel</button>
            </div>
          ) : (
          <div className="pointer-events-auto ml-auto flex items-center gap-2 rounded-2xl bg-panel/95 p-1.5 shadow-lift backdrop-blur">
            <span className="flex gap-1 px-1" aria-label={`${w.actions} acties over`}>
              {Array.from({ length: ACTIONS }, (_, i) => i).map((i) => <i key={i} className={`block h-4 w-4 rotate-45 rounded-sm border-2 border-ink ${i < w.actions ? "bg-butter" : ""}`} />)}
            </span>
            <button className="btn min-h-[40px] px-4" disabled={w.phase !== "turn"} onClick={() => d({ t: "W", a: { t: "END_TURN" } })}>
              {w.turn >= TURNS ? "Naar 49 v.Chr." : "Einde jaar"}
            </button>
          </div>
          )}
        </div>
        <div className="pointer-events-auto absolute bottom-2 left-2 flex flex-wrap items-center gap-2">
          <div className="flex rounded-full bg-panel/95 p-0.5 text-xs font-bold shadow-soft" role="group" aria-label="Kaartmodus">
            {(["politiek", "terrein"] as MapMode[]).map((m) => (
              <button key={m} aria-pressed={mode === m} onClick={() => setMode(m)} className={`rounded-full px-3 py-1.5 capitalize ${mode === m ? "bg-ink text-bg" : ""}`}>{m}</button>
            ))}
          </div>
          <button className="rounded-full bg-butter px-3 py-1.5 text-xs font-bold shadow-soft outline outline-1 outline-ink" onClick={ctl.openForum} hidden={inProloog(w) && p.loc !== "latium"}>Naar het Forum</button>
          <button className="rounded-full bg-panel/95 px-3 py-1.5 text-xs font-bold shadow-soft" onClick={toggleGl}>{forceWebGL ? "Probeer WebGPU" : "Kaart leeg? WebGL"}</button>
          {backend && <span className="rounded-full bg-black/45 px-2 py-1 text-[11px] text-white">{backend} · slepen, draaien, zoomen</span>}
        </div>
        {mode === "politiek" && (
          <div className="absolute bottom-2 right-2 hidden flex-wrap gap-x-3 gap-y-1 rounded-2xl bg-panel/90 px-3 py-2 text-[11px] font-bold shadow-soft lg:hidden xl:flex xl:max-w-[340px]" style={{ right: "calc(400px + 1rem)" }}>
            {[[GOLD, "Jij"], [FCOL.opt, "Optimaten"], [FCOL.pop, "Populares"], [FCOL.mil, "Generaals"], ["#B5524A", "Italia"], ["#CF8A78", "Provincie"], ["#8F9A7E", "Vrij gebied"]].map(([c, l]) => (
              <span key={l} className="flex items-center gap-1"><i className="block h-3 w-3 rounded-sm" style={{ background: c }} />{l}</span>
            ))}
          </div>
        )}
      </div>

      {/* Paneel */}
      <aside className="pointer-events-auto relative z-10 bg-bg p-3 lg:absolute lg:bottom-3 lg:right-3 lg:top-[84px] lg:flex lg:w-[400px] lg:flex-col lg:rounded-3xl lg:bg-panel/95 lg:p-0 lg:shadow-lift lg:backdrop-blur">
        <nav className="flex gap-1 rounded-2xl bg-panel p-1 shadow-soft lg:m-3 lg:mb-0 lg:bg-bg lg:shadow-none" role="tablist">
          {([["prov", "Provincie"], ["people", "Personen"], ["fam", "Familie"], ["aanzien", "Aanzien"], ["me", "Jij"], ["news", "Kroniek"]] as [Tab, string][]).map(([id, l]) => (
            <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`min-w-0 flex-1 rounded-xl px-0.5 py-2 text-[12px] font-bold ${tab === id ? "bg-ink text-bg" : ""}`}>{l}</button>
          ))}
        </nav>
        <div className="mt-3 rounded-2xl bg-panel p-3 shadow-soft lg:mt-0 lg:flex-1 lg:overflow-auto lg:rounded-none lg:bg-transparent lg:shadow-none">
          {tab === "prov" && <ProvincePanel w={w} d={d} fly={fly} openForum={ctl.openForum} />}
          {tab === "people" && <PeoplePanel w={w} d={d} fly={fly} />}
          {tab === "fam" && <FamilyPanel w={w} />}
          {tab === "aanzien" && <StandingPanel w={w} />}
          {tab === "me" && <MePanel w={w} />}
          {tab === "news" && <ChroniclePanel w={w} />}
        </div>
      </aside>

      {/* Opvolging */}
      {succ && (() => {
        const from = kinOf(w, w.succession!.from), to = kinOf(w, w.succession!.to);
        return (
          <Modal title="Het huis gaat verder" wide label="Opvolging">
            <div className="mt-3 flex items-center justify-center gap-3">
              {from && <div className="text-center"><span className="block overflow-hidden rounded-2xl"><KinPortrait w={w} k={from} size={110} /></span><span className="text-xs text-mute">{from.name}</span></div>}
              <span className="font-display text-3xl text-mute" aria-hidden="true">→</span>
              {to && <div className="text-center"><span className="block overflow-hidden rounded-2xl border-2 border-[#D4A537]"><KinPortrait w={w} k={to} size={110} /></span><b className="text-sm">{to.name}</b></div>}
            </div>
            <p className="mt-3">{from?.fate ?? ""} {w.succession!.reason[0].toUpperCase() + w.succession!.reason.slice(1)}.</p>
            <p className="mt-2 text-sm text-mute">Je speelt verder als {to?.name}, {to ? ageOf(to.born, w.year) : ""} jaar. Hij erft het meeste geld, de landgoederen en de bouwwerken, maar de helft van de faam en de vriendschappen. Zijn loopbaan begint opnieuw.</p>
            {!!w.succession!.inherit?.length && (
              <div className="mt-3 rounded-2xl bg-bg p-3">
                <b className="font-display">Wat hij nog meer erft</b>
                <ul className="mt-1 grid gap-1 text-sm">{w.succession!.inherit!.map((t, i) => <li key={i}>{t}</li>)}</ul>
              </div>
            )}
            <button className="btn mt-4" autoFocus onClick={() => d({ t: "W", a: { t: "ACK" } })}>Verder als {to?.name.split(" ")[0]}</button>
          </Modal>
        );
      })()}

      {reward && <RewardModal key={w.reward!.offers.map((o) => o.cards.join()).join("|")} w={w} d={d} />}

      {/* Gebeurtenissen en uitkomsten */}
      {showYearly && (
        <Modal title={`${w.year} v.Chr.`} label="Wat er gebeurde">
          <p className="text-sm text-mute">Drie jaar gaan voorbij. Ondertussen in de Republiek:</p>
          <ul className="mt-2 grid gap-1.5 text-sm">{s.yearly!.filter((t) => !/^\d+ v\.Chr\.$/.test(t)).map((t, i) => <li key={i} className="rounded-xl bg-bg px-3 py-1.5">{t}</li>)}</ul>
          <button className="btn mt-4" onClick={() => d({ t: "YEARLY_OK" })} autoFocus>Verder</button>
        </Modal>
      )}
      {!blocked && w.phase === "event" && ev && (
        <Modal title={ev.title} wide>
          {ev.kind && <div className="mt-1"><Tag tone={ev.kind === "keerpunt" ? "bg-butter" : ev.kind === "stemming" ? "bg-lav" : "bg-peach"}>{ev.kind === "keerpunt" ? `Keerpunt in de geschiedenis · ${w.year} v.Chr.` : ev.kind === "stemming" ? "Stemming in de senaat · de facties onthouden het" : "Een belofte"}</Tag></div>}
          <div className="mt-2 flex gap-4">
            {(() => {
              const kid = /^(opvoeding|aanzoek):(.+)$/.exec(ev.id)?.[2], k = kid ? kinOf(w, kid) : undefined;
              const pic = ev.who && CHARS.some((c) => c.id === ev.who) ? <CharPortrait w={w} id={ev.who} size={110} /> : k ? <KinPortrait w={w} k={k} size={110} /> : null;
              return pic && <div className="hidden shrink-0 overflow-hidden rounded-2xl shadow-soft sm:block">{pic}</div>;
            })()}
            <p className="font-semibold">{ev.text}</p>
          </div>
          <div className="mt-4 grid gap-2 md:grid-cols-2">
            {ev.choices.map((c) => (
              <button key={c.id} disabled={!!c.disabled} onClick={() => d({ t: "W", a: { t: "EVENT", choice: c.id } })}
                className="rounded-2xl border border-line bg-bg p-3 text-left transition hover:-translate-y-0.5 hover:border-ink hover:shadow-soft disabled:opacity-50">
                <b className="block">{c.label}</b><span className="text-sm text-mute">{c.disabled ?? c.detail}</span>
              </button>
            ))}
          </div>
        </Modal>
      )}
      {!blocked && w.phase === "province" && (
        <Modal title="Kies je provincie" wide>
          <p className="mt-1 text-sm">Na je ambt in Rome bestuur je een jaar een provincie{w.flags.proFromConsul ? " als proconsul, met legioenen. Vanuit een grensprovincie kun je veroveren." : " als propraetor."}</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {GOVERNABLE.filter((id) => w.provs[id].owner === "rome").concat(p.conquests.filter((c) => !GOVERNABLE.includes(c))).map((id) => {
              const pv = w.provs[id], def = provDef(id), taken = pv.governor && pv.governor !== "player" ? charDef(pv.governor).short : null;
              const borders = (def.borders ?? []).filter((b) => w.provs[b].owner === "vrij").map((b) => provDef(b).enemy);
              return (
                <button key={id} disabled={!!taken} onMouseEnter={() => fly(id)} onFocus={() => fly(id)} onClick={() => d({ t: "W", a: { t: "CHOOSE_PROVINCE", prov: id } })}
                  className="rounded-2xl border border-line bg-bg p-3 text-left hover:border-ink disabled:opacity-50">
                  <b>{def.name}</b>
                  <span className="block text-xs text-mute">{taken ? `Bezet door ${taken}` : borders.length ? `Grenst aan ${borders.join(" en ")}` : "Rustig: veilig geld verdienen"}</span>
                </button>
              );
            })}
          </div>
        </Modal>
      )}
      {!blocked && w.phase === "turn" && w.lastResult && (
        <Modal title={w.lastResult.title}>
          <ul className="mt-2 grid gap-1.5">{w.lastResult.lines.map((l, i) => <li key={i} className={`rounded-xl px-3 py-1.5 text-sm ${w.lastResult!.good ? "bg-sage/60" : "bg-coral/40"}`}>{l}</li>)}</ul>
          <button className="btn mt-4" autoFocus onClick={() => d({ t: "W", a: { t: "DISMISS" } })}>Verder</button>
        </Modal>
      )}
      {w.phase === "end" && w.ending && (
        <Modal title={w.ending.title} wide>
          <p className="mt-2">{w.ending.text}</p>
          <div className="mt-3 flex flex-wrap gap-2 text-sm">
            <Tag tone="bg-butter">Score {w.ending.score}</Tag>
            <Tag tone="bg-stone">Loopbaan: {p.was.length ? p.was.map((o) => OFFICE_LABEL[o]).join(" → ") : "geen ambt"}</Tag>
            {p.laws.length > 0 && <Tag tone="bg-stone">{p.laws.length} wetten</Tag>}
            {p.conquests.length > 0 && <Tag tone="bg-stone">{p.conquests.length} veroveringen</Tag>}
          </div>
          {w.lastResult && <ul className="mt-3 grid gap-1 text-sm">{w.lastResult.lines.map((l, i) => <li key={i}>{l}</li>)}</ul>}
          <div className="mt-4 flex flex-wrap gap-2">
            <button className="btn" onClick={() => d({ t: "NEW" })}>Een nieuw leven</button>
          </div>
        </Modal>
      )}
    </div>
  );
}

export default function Campaign({ initial, onState }: { initial: Saved | null; onState: (s: Saved) => void }) {
  const [s, d] = useReducer(cReduce, null, () => {
    // ?debug=reward opent meteen de beloningskeuze met een gevulde stapel (voor testen)
    if (typeof location !== "undefined" && /[?&]debug=reward/.test(location.search)) {
      const w = newWorld(seed(), { name: "Aulus Fabricius", origin: "novus", skills: { spreken: 2, recht: 1, handel: 1, krijg: 1, faam: 0, sluw: 0 }, denarii: 90, lifestyle: "spreken", factio: 0, lean: {} });
      w.deck.push("dossier", "mos", "crescendo", "mecenas");
      let i = seed(); const r = () => ((i = (i * 1103515245 + 12345) >>> 0) / 4294967296);
      w.reward = { kind: "senate", offers: rewardOffers("senate", deckOf(w), relicsOf(w), r), title: "Testbeloning", lines: ["Debugmodus: dit is een nagemaakte overwinning."] };
      return { ...fresh(), stage: "world" as const, world: w };
    }
    const dz = typeof location !== "undefined" ? /[?&]debug=zitting=(verkiezing|proces|senaat)/.exec(location.search) : null;
    const dc = typeof location !== "undefined" ? /[?&]debug=chapter=([1-7])/.exec(location.search) : null;
    if (dz) {
      // ?debug=zitting=verkiezing|proces|senaat opent direct een echte zitting (met ?venue=… voor een andere plek)
      const w = vrijAt(newWorld(seed(), { name: "Aulus Fabricius", origin: "novus", skills: { spreken: 2, recht: 1, handel: 1, krijg: 1, faam: 0, sluw: 0 }, denarii: 90, lifestyle: "spreken", factio: 0, lean: {} }));
      w.encounter = dz[1] === "verkiezing" ? { kind: "election", office: "quaestor", foe: "cicero", source: "act" } : dz[1] === "proces" ? { kind: "trial", role: "defend", who: "clodius", source: "act" } : { kind: "senate", law: LAWS[0].id, foe: "cato", source: "act" };
      w.phase = "encounter";
      return withEncounter({ ...fresh(), stage: "world" as const, world: w });
    }
    if (dc && +dc[1] === 7) return { ...fresh(), stage: "world" as const, world: vrijAt(newWorld(seed(), { name: "Aulus Fabricius", origin: "novus", skills: { spreken: 2, recht: 1, handel: 1, krijg: 1, faam: 0, sluw: 0 }, denarii: 90, lifestyle: "spreken", factio: 0, lean: {} })) };
    if (dc) {
      const w = proloogAt(newWorld(seed(), { name: "Aulus Fabricius", origin: "novus", skills: { spreken: 2, recht: 1, handel: 1, krijg: 1, faam: 0, sluw: 0 }, denarii: 90, lifestyle: "spreken", factio: 0, lean: {} }), +dc[1]);
      return { ...fresh(), stage: "world" as const, world: w };
    }
    if (initial?.v !== 1) return fresh();
    if (initial.world) ensurePolitics(initial.world); // oude spellen kenden nog geen facties en deugden
    return initial;
  });
  const [gl, setGl] = useState(readGl);
  useEffect(() => onState(s), [s, onState]);
  const inGame = !!s.game;
  useEffect(() => { window.scrollTo(0, 0); }, [s.stage, inGame, s.create.step]);
  const toggleGl = () => setGl((v) => { try { localStorage.setItem(GL_KEY, v ? "0" : "1"); } catch { /* geen opslag */ } return !v; });
  const bgWorld = useMemo(() => {
    const w = newWorld(7, { name: "Gaius Romanus", origin: "novus", skills: { spreken: 0, recht: 0, handel: 0, krijg: 0, faam: 0, sluw: 0 }, denarii: 0, lifestyle: "spreken", factio: 0, lean: {} });
    w.player.alive = false;
    return w;
  }, []);
  const [mode, setMode] = useState<MapMode>("politiek");
  const [backend, setBackend] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("prov");
  const flyRef = useRef<((id: string) => void) | null>(null);
  const fly = useMemo(() => (id: string) => flyRef.current?.(id), []);
  const create = s.stage === "create";
  const mapW = s.world ?? bgWorld;
  // Bij het begin van een leven vliegt de camera naar Rome
  const prevStage = useRef(s.stage);
  useEffect(() => { if (prevStage.current !== s.stage && s.world) fly(s.world.player.loc); prevStage.current = s.stage; }, [s.stage, s.world, fly]);
  const select = (id: string) => { if (create) return; d({ t: "W", a: { t: "SELECT", prov: id } }); setTab("prov"); };
  // Het Forum: inzoomen op Rome of de knop. Blijft open tijdens een zitting en verschijnt daarna weer.
  const [forum, setForum] = useState(false);
  const openForum = useMemo(() => () => setForum(true), []);
  const closeForum = useMemo(() => () => { setForum(false); fly("latium"); }, [fly]);
  const showForum = forum && !create && !!s.world && s.world.phase !== "end";
  useEffect(() => {
    if (!showForum || inGame) return;
    const prev = document.body.style.overflow; document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [showForum, inGame]);
  const ctl: MapCtl = { mode, setMode, backend, err, fly, tab, setTab, openForum };
  // Muziek: hymne bij het maken van je personage, reislied op de kaart, stadsmuziek op het Forum.
  // Een zitting kiest zelf haar muziek zolang ze open is.
  useMuziek(create ? "titel" : showForum ? "forum" : "kaart");
  return (
    <>
      <div className={`fixed inset-x-0 top-0 bg-[#E8DCC4] ${create ? "bottom-0" : "h-[58dvh] min-h-[340px] lg:bottom-0 lg:h-auto"} ${inGame ? "invisible" : ""}`}
        aria-hidden={create ? "true" : undefined} ref={(el) => { if (el) { if (create) el.setAttribute("inert", ""); else el.removeAttribute("inert"); } }}>
        <MapView w={mapW} mode={create ? "terrein" : mode} active={!inGame && !showForum} onSelect={select} onCity={() => { if (!create) setForum(true); }} flyRef={flyRef} forceWebGL={gl}
          onBackend={(b, e) => { setBackend(b); setErr(e ?? null); }} />
        {create && <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-bg/30 via-transparent to-bg/40" />}
      </div>
      {create ? <CreateScreen s={s} d={d} /> : <WorldScreen s={s} d={d} forceWebGL={gl} toggleGl={toggleGl} ctl={ctl} />}
      {showForum && <ForumView w={s.world!} d={d} active={!inGame} forceWebGL={gl} onClose={closeForum} />}
      <MuziekKnop />
    </>
  );
}
