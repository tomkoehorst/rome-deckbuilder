/*
 * Cursus Honorum — React-UI.
 * Spellogica staat in ./game.ts, de 3D-kaart in ./map3d.ts.
 */
import React, { useEffect, useMemo, useReducer, useRef, useState } from "react";
import {
  ALLIES, ARCHETYPES, CARDS, COLOR_LABEL, ENEMIES, EVENTS, FACTION_LABEL, MAP, OFFICES, RELICS, RULES, TERMS,
  allyName, availableNodes, costOf, currentArena, currentIntent, effectsOf, heirName, initialState, intentDamage,
  isAlly, isCurse, isTyrannyCard, previewBlock, previewDamage, priceOf, reducer, runPrestige, termsFor,
  tyrannyInDeck, tyrannyInHand, newDynasty,
  type Action, type AllyId, type Arena, type ArchId, type CardInst, type Color, type Dynasty, type EndKind,
  type EnemyState, type RelicId, type State, type VillaMode,
} from "./game";
import { createMap, loadTerrain, type MapView, type NodeVis } from "./map3d";

export type { State } from "./game";

/* ================================================================== */
/*  UI — getekende katten                                              */
/* ================================================================== */

type Expr = "neutral" | "happy" | "proud" | "worried" | "sleepy" | "curious" | "angry" | "dead";

interface CatProps {
  fur: string;
  stripe?: string;
  cloak?: string;
  expr?: Expr;
  hat?: "none" | "laurel" | "helmet";
  size?: number;
  badge?: string;
  label?: string;
}

let catSeq = 0;
export function Cat({ fur, stripe, cloak, expr = "neutral", hat = "none", size = 120, badge = "var(--panel)", label }: CatProps) {
  const [id] = useState(() => `cat${++catSeq}`);
  const ink = "#3D3A44";
  const eyes = (() => {
    switch (expr) {
      case "happy":
      case "proud":
        return (
          <g fill="none" stroke={ink} strokeWidth="3" strokeLinecap="round">
            <path d="M43 62 q5 -6 10 0" />
            <path d="M67 62 q5 -6 10 0" />
          </g>
        );
      case "sleepy":
        return (
          <g stroke={ink} strokeWidth="3" strokeLinecap="round">
            <path d="M43 62 h10" />
            <path d="M67 62 h10" />
          </g>
        );
      case "dead":
        return (
          <g stroke={ink} strokeWidth="3" strokeLinecap="round">
            <path d="M44 57 l8 8 M52 57 l-8 8" />
            <path d="M68 57 l8 8 M76 57 l-8 8" />
          </g>
        );
      case "curious":
        return (
          <g>
            <circle cx="48" cy="61" r="6" fill={ink} />
            <circle cx="72" cy="61" r="4.5" fill={ink} />
            <circle cx="50" cy="59" r="2" fill="#fff" />
            <circle cx="73.5" cy="59.5" r="1.5" fill="#fff" />
          </g>
        );
      default:
        return (
          <g>
            <circle cx="48" cy="61" r="4.5" fill={ink} />
            <circle cx="72" cy="61" r="4.5" fill={ink} />
            <circle cx="49.5" cy="59.5" r="1.5" fill="#fff" />
            <circle cx="73.5" cy="59.5" r="1.5" fill="#fff" />
          </g>
        );
    }
  })();
  const brows =
    expr === "worried" ? (
      <g stroke={ink} strokeWidth="2.5" strokeLinecap="round">
        <path d="M42 52 l10 -4" />
        <path d="M78 52 l-10 -4" />
      </g>
    ) : expr === "angry" ? (
      <g stroke={ink} strokeWidth="2.5" strokeLinecap="round">
        <path d="M42 50 l11 4" />
        <path d="M78 50 l-11 4" />
      </g>
    ) : null;
  const mouth =
    expr === "worried" || expr === "dead" ? (
      <path d="M54 78 q6 -5 12 0" fill="none" stroke={ink} strokeWidth="2.5" strokeLinecap="round" />
    ) : expr === "angry" ? (
      <path d="M55 77 h10" stroke={ink} strokeWidth="2.5" strokeLinecap="round" />
    ) : expr === "sleepy" ? (
      <ellipse cx="60" cy="77" rx="2.5" ry="3" fill={ink} />
    ) : (
      <path d="M53 74 q3.5 4 7 0 q3.5 4 7 0" fill="none" stroke={ink} strokeWidth="2.5" strokeLinecap="round" />
    );
  return (
    <svg viewBox="0 0 120 120" width={size} height={size} role="img" aria-label={label ?? "kat"} className="block shrink-0">
      <defs>
        <clipPath id={id}>
          <circle cx="60" cy="60" r="56" />
        </clipPath>
      </defs>
      <circle cx="60" cy="60" r="56" fill={badge} />
      <g clipPath={`url(#${id})`}>
        {/* toga of mantel */}
        <path d="M18 120 q4 -30 42 -30 q38 0 42 30 z" fill={cloak ?? "#FDFBF7"} />
        {cloak ? <path d="M40 120 q4 -24 20 -26 q16 2 20 26 z" fill="#C9C2B4" /> : null}
        {stripe ? <path d="M30 120 q6 -24 34 -29" fill="none" stroke={stripe} strokeWidth="6" strokeLinecap="round" /> : null}
        {/* oren */}
        <path d="M34 50 L32 22 L56 38 Z" fill={fur} stroke={fur} strokeWidth="6" strokeLinejoin="round" />
        <path d="M86 50 L88 22 L64 38 Z" fill={fur} stroke={fur} strokeWidth="6" strokeLinejoin="round" />
        <path d="M37 42 L36 29 L47 37 Z" fill="#F4C3C0" />
        <path d="M83 42 L84 29 L73 37 Z" fill="#F4C3C0" />
        {/* hoofd */}
        <ellipse cx="60" cy="64" rx="31" ry="28" fill={fur} />
        <ellipse cx="60" cy="74" rx="14" ry="10" fill="#FFFFFF" opacity="0.55" />
        {eyes}
        {brows}
        {(expr === "proud" || expr === "happy") && (
          <g fill="#F4B7B0" opacity="0.8">
            <ellipse cx="41" cy="71" rx="5" ry="3" />
            <ellipse cx="79" cy="71" rx="5" ry="3" />
          </g>
        )}
        <path d="M57 69 h6 l-3 3.5 z" fill="#E59A9A" />
        {mouth}
        <g stroke={ink} strokeWidth="1.3" strokeLinecap="round" opacity="0.55">
          <path d="M36 70 h-12 M36 74 l-11 3" />
          <path d="M84 70 h12 M84 74 l11 3" />
        </g>
        {expr === "worried" && <path d="M86 46 q4 6 0 9 q-4 -3 0 -9 z" fill="#C4DCEF" stroke="#8FB3D1" strokeWidth="1" />}
        {expr === "sleepy" && (
          <text x="84" y="40" fontSize="13" fontWeight="700" fill={ink} opacity="0.6" fontFamily="Nunito, sans-serif">z</text>
        )}
        {hat === "laurel" && (
          <g fill="#8DB89F" stroke="#6E9C82" strokeWidth="0.8">
            {[-60, -42, -24, 24, 42, 60].map((a) => {
              const r = 31;
              const rad = ((a - 90) * Math.PI) / 180;
              const x = 60 + r * Math.cos(rad);
              const y = 62 + r * 0.92 * Math.sin(rad);
              return <ellipse key={a} cx={x} cy={y} rx="7" ry="3.4" transform={`rotate(${a + (a < 0 ? -25 : 25)} ${x} ${y})`} />;
            })}
          </g>
        )}
        {hat === "helmet" && (
          <g>
            <path d="M32 50 q2 -26 28 -27 q26 1 28 27 q-28 -8 -56 0 z" fill="#C9CED6" stroke="#9EA6B2" strokeWidth="1.5" />
            <path d="M44 24 q16 -16 32 0 q-16 -6 -32 0 z" fill="#E9A9A0" />
            <rect x="58" y="14" width="4" height="12" rx="2" fill="#9EA6B2" />
          </g>
        )}
      </g>
    </svg>
  );
}

const PLAYER_FUR = "#F3C892";


const furOf = (s: State) => ARCHETYPES[s.arch].fur;

/* ================================================================== */
/*  UI — kaarttekst                                                    */
/* ================================================================== */

type Piece = { text: string; mod?: "up" | "down" };

function cardLines(card: CardInst, s: State | null): Piece[][] {
  const def = CARDS[card.id];
  const T = termsFor(s, def.color);
  const lines: Piece[][] = [];
  const num = (base: number, v: number): Piece => ({ text: String(v), mod: v > base ? "up" : v < base ? "down" : undefined });
  for (const ef of effectsOf(card)) {
    switch (ef.k) {
      case "dmg": {
        const v = s?.combat ? previewDamage(s, card, ef.n) : ef.n;
        lines.push([num(ef.n, v), { text: ` ${T.dmg}${ef.times && ef.times > 1 ? ` × ${ef.times}` : ""}${ef.pierce ? `, ${T.pierce}` : ""}` }]);
        break;
      }
      case "block": {
        const v = s?.combat ? previewBlock(s, card, ef.n) : ef.n;
        lines.push([{ text: "+" }, num(ef.n, v), { text: ` ${T.block}` }]);
        break;
      }
      case "draw": lines.push([{ text: `Trek ${ef.n} kaart${ef.n > 1 ? "en" : ""}` }]); break;
      case "ap": lines.push([{ text: `+${ef.n} Auctoritas` }]); break;
      case "weak": lines.push([{ text: `Rivaal ${ef.n} beurten ${T.weak}` }]); break;
      case "vuln": lines.push([{ text: `Rivaal ${ef.n} beurten ${T.vuln}` }]); break;
      case "enemyStr": lines.push([{ text: `Rivaal ${ef.n} ${T.str}` }]); break;
      case "str": lines.push([{ text: `+${ef.n} ${T.str} dit gevecht` }]); break;
      case "heal": lines.push([{ text: `+${ef.n} Dignitas` }]); break;
      case "denarii": lines.push([{ text: `+${ef.n} Denarii` }]); break;
      case "tyranny": break;
    }
  }
  if (card.id === "tirannie") lines.push([{ text: "Niet speelbaar." }], [{ text: "2 in hand: aanslag. 3: dood." }]);
  if (card.id === "verraad") lines.push([{ text: "Niet speelbaar." }], [{ text: `Eind van je beurt in je hand: −${RULES.verraadDmg} Dignitas.` }]);
  return lines;
}

/* ================================================================== */
/*  UI — onderdelen                                                    */
/* ================================================================== */

const COLOR_BG: Record<Color, string> = { oratory: "bg-powder", intrigue: "bg-lav", legion: "bg-peach", ally: "bg-butter", curse: "bg-stone" };

function TrouwPips({ n, label }: { n: number; label?: string }) {
  return (
    <span className="inline-flex items-center gap-1" aria-label={`${label ?? "Trouw"} ${n} van ${RULES.trouwMax}`} title={`Trouw ${n}/${RULES.trouwMax}`}>
      {Array.from({ length: RULES.trouwMax }, (_, i) => (
        <span key={i} className={`h-2.5 w-2.5 rounded-full border border-ink ${i < n ? "bg-ink" : "bg-transparent"}`} />
      ))}
    </span>
  );
}

function CardView({ card, s, onClick, disabled, compact, selected }: {
  card: CardInst; s: State | null; onClick?: () => void; disabled?: boolean; compact?: boolean; selected?: boolean;
}) {
  const def = CARDS[card.id];
  const tyr = isTyrannyCard(card.id);
  const lines = cardLines(card, s);
  const ally = isAlly(card.id) ? card.id : null;
  const trouw = ally && s ? s.trouw[ally] : undefined;
  const cost = costOf(card, s?.combat ? s : null);
  const title = card.id === "verraad" && card.who ? `Verraad van ${allyName(card.who)}` : def.name;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || !onClick}
      aria-pressed={selected}
      aria-label={`${title}${card.up ? "+" : ""}, kost ${cost}`}
      className={[
        "card group relative flex flex-col text-left rounded-2xl p-2.5 shadow-soft border-2 transition",
        COLOR_BG[def.color],
        selected ? "border-ink ring-4 ring-lav" : def.color === "curse" ? "border-ink" : tyr ? "border-coral" : "border-transparent",
        compact ? "w-[132px] min-h-[150px]" : "w-[clamp(108px,17vw,140px)] min-h-[176px]",
        onClick && !disabled ? "hover:-translate-y-2 hover:shadow-lift cursor-pointer" : "",
        disabled && onClick ? "opacity-55 cursor-not-allowed" : "",
      ].join(" ")}
    >
      <div className="flex items-center justify-between gap-1">
        <span className={`grid place-items-center w-7 h-7 rounded-full text-[15px] font-extrabold ${def.unplayable ? "bg-panel text-mute" : "bg-panel text-ink"}`} aria-hidden>
          {def.unplayable ? "–" : cost}
        </span>
        <span className="text-[13px] text-ink opacity-75 leading-none text-right">{COLOR_LABEL[def.color]}</span>
      </div>
      <div className="mt-2 font-display font-bold text-[15px] leading-tight text-ink">{title}{card.up ? "+" : ""}</div>
      <div className="text-[13px] italic leading-tight text-ink opacity-70">{ally ? ALLIES[ally].trait : def.latin}</div>
      {ally && trouw !== undefined && ally !== "julia" && <div className="mt-1"><TrouwPips n={trouw} label={`Trouw van ${def.name}`} /></div>}
      <div className="mt-2 space-y-0.5 text-[13px] leading-snug text-ink">
        {lines.map((ln, i) => (
          <div key={i}>
            {ln.map((p, j) => (
              <span key={j} className={p.mod === "up" ? "font-extrabold text-up" : p.mod === "down" ? "font-extrabold text-down" : /^\d+$/.test(p.text) ? "font-extrabold" : ""}>{p.text}</span>
            ))}
          </div>
        ))}
      </div>
      <div className="mt-auto pt-2 flex flex-wrap gap-1">
        {tyr && <span className="rounded-full bg-coral px-2 text-[13px] font-bold text-ink">+ Tirannie</span>}
        {def.exhaust && <span className="rounded-full bg-panel px-2 text-[13px] text-ink">Uitputten</span>}
        {def.faction && <span className={`rounded-full px-2 text-[13px] text-ink ${def.faction === "pop" ? "bg-peach" : "bg-lav"} border border-panel`}>{FACTION_LABEL[def.faction]}</span>}
      </div>
    </button>
  );
}

function Bar({ value, max, color, label }: { value: number; max: number; color: string; label: string }) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div className="w-full">
      <div className="flex flex-wrap justify-between gap-x-2 text-[13px] text-ink">
        <span className="font-bold">{label}</span>
        <span className="tabular-nums">{value}/{max}</span>
      </div>
      <div className="mt-1 h-3 rounded-full bg-line overflow-hidden" role="meter" aria-valuenow={value} aria-valuemin={0} aria-valuemax={max} aria-label={label}>
        <div className={`h-full rounded-full ${color} bar`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function Chip({ children, tone = "panel", title }: { children: React.ReactNode; tone?: string; title?: string }) {
  return <span title={title} className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[13px] font-bold text-ink bg-${tone}`}>{children}</span>;
}

function FactionMeter({ v, compact }: { v: number; compact?: boolean }) {
  return (
    <div className="min-w-0" aria-label={`Factie: ${v < 0 ? `Optimaten ${-v}` : v > 0 ? `Populares ${v}` : "in het midden"}`}>
      {!compact && (
        <div className="flex justify-between text-[13px] text-mute">
          <span>Optimaten</span><span>Populares</span>
        </div>
      )}
      <div className="mt-1 grid grid-cols-7 gap-1">
        {[-3, -2, -1, 0, 1, 2, 3].map((k) => (
          <span key={k} className={`h-3 rounded-full ${k === v ? "bg-ink" : k < 0 ? "bg-lav" : k > 0 ? "bg-peach" : "bg-stone"} ${Math.abs(k) === 3 ? "opacity-90" : ""}`} />
        ))}
      </div>
    </div>
  );
}

function ShieldIcon({ n, word }: { n: number; word: string }) {
  return (
    <span className="relative inline-grid place-items-center w-11 h-12" title={`${word}: vangt af tot je volgende beurt`}>
      <svg viewBox="0 0 40 44" className="absolute inset-0 w-full h-full">
        <path d="M20 2 L37 8 V22 C37 33 29 39 20 42 C11 39 3 33 3 22 V8 Z" fill="var(--powder)" stroke="var(--ink)" strokeWidth="2" />
      </svg>
      <span className="relative font-extrabold text-ink tabular-nums">{n}</span>
    </span>
  );
}

function ApPips({ ap }: { ap: number }) {
  const n = Math.max(RULES.apPerTurn, ap);
  return (
    <div className="flex items-center gap-1.5" aria-label={`${ap} Auctoritas`}>
      {Array.from({ length: n }, (_, i) => (
        <span key={i} className={`w-5 h-5 rounded-full border-2 border-ink ${i < ap ? "bg-butter" : "bg-transparent opacity-40"}`} />
      ))}
      <span className="ml-1 font-extrabold tabular-nums text-ink">{ap}</span>
    </div>
  );
}

function IntentBubble({ e }: { e: EnemyState }) {
  const def = ENEMIES[e.id];
  const T = TERMS[def.arena];
  const it = currentIntent(e);
  const dmg = intentDamage(e, it);
  const parts: string[] = [];
  if (it.attack !== undefined) parts.push(it.times && it.times > 1 ? `${T.attack} ${dmg} × ${it.times}` : `${T.attack} ${dmg}`);
  if (it.block) parts.push(`+${it.block} ${T.block}`);
  if (it.str) parts.push(`+${it.str} ${T.str}`);
  if (it.weak) parts.push(`maakt je ${T.weak}`);
  return (
    <div className={`rounded-2xl px-3 py-1.5 shadow-soft text-[14px] text-ink ${it.attack !== undefined ? "bg-coral" : "bg-sage"}`} aria-live="polite">
      <div className="text-[13px] opacity-75">Volgende zet</div>
      <div className="font-extrabold">{it.name}</div>
      <div>{parts.join(" · ")}</div>
    </div>
  );
}

function Backdrop({ arena }: { arena: Arena }) {
  if (arena === "senate") {
    return (
      <svg className="absolute inset-0 w-full h-full" viewBox="0 0 800 320" preserveAspectRatio="xMidYMax slice" aria-hidden>
        <defs>
          <linearGradient id="sky-s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--powder)" /><stop offset="1" stopColor="var(--bg)" /></linearGradient>
        </defs>
        <rect width="800" height="320" fill="url(#sky-s)" />
        <path d="M80 92 L400 22 L720 92 Z" fill="var(--panel)" opacity="0.9" />
        <rect x="80" y="92" width="640" height="16" fill="var(--panel)" />
        {Array.from({ length: 9 }, (_, i) => (
          <g key={i}>
            <rect x={104 + i * 72} y={108} width={30} height={160} fill="var(--panel)" opacity="0.85" />
            <rect x={98 + i * 72} y={108} width={42} height={8} fill="var(--panel)" />
            <rect x={98 + i * 72} y={262} width={42} height={8} fill="var(--panel)" />
            <rect x={124 + i * 72} y={116} width={6} height={146} fill="var(--line)" opacity="0.7" />
          </g>
        ))}
        <rect y="270" width="800" height="50" fill="var(--butter)" opacity="0.55" />
        <path d="M0 270 H800" stroke="var(--line)" strokeWidth="3" />
        <text x="400" y="80" textAnchor="middle" fontFamily="Cinzel, serif" fontSize="22" fill="var(--mute)" letterSpacing="4">SENATVS</text>
      </svg>
    );
  }
  return (
    <svg className="absolute inset-0 w-full h-full" viewBox="0 0 800 320" preserveAspectRatio="xMidYMax slice" aria-hidden>
      <defs>
        <linearGradient id="sky-b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--peach)" /><stop offset="1" stopColor="var(--butter)" /></linearGradient>
      </defs>
      <rect width="800" height="320" fill="url(#sky-b)" />
      <circle cx="640" cy="70" r="34" fill="var(--panel)" opacity="0.8" />
      <path d="M0 200 Q160 130 320 190 T640 170 T800 180 V320 H0 Z" fill="var(--sage)" opacity="0.65" />
      <path d="M0 240 Q200 190 420 236 T800 226 V320 H0 Z" fill="var(--sage)" />
      {[140, 210, 560, 630].map((x, i) => (
        <g key={x} opacity={i % 2 ? 0.85 : 1}>
          <path d={`M${x} 236 l26 -36 l26 36 z`} fill="var(--panel)" />
          <path d={`M${x + 26} 236 l-6 0 l6 -36 z`} fill="var(--line)" />
        </g>
      ))}
      <g transform="translate(395 120)">
        <rect x="-2" y="0" width="4" height="116" fill="var(--mute)" />
        <path d="M-20 10 q20 -16 40 0 q-20 -6 -40 0 z" fill="var(--butter)" stroke="var(--mute)" strokeWidth="1.5" />
        <rect x="-14" y="18" width="28" height="22" rx="3" fill="var(--coral)" />
        <text x="0" y="34" textAnchor="middle" fontSize="9" fontFamily="Cinzel, serif" fill="var(--ink)">SPQR</text>
      </g>
    </svg>
  );
}

function useFlash(value: number): boolean {
  const prev = useRef(value);
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (value < prev.current) {
      setOn(true);
      const t = setTimeout(() => setOn(false), 380);
      prev.current = value;
      return () => clearTimeout(t);
    }
    prev.current = value;
  }, [value]);
  return on;
}

function Notes({ s }: { s: State }) {
  if (!s.notes.length) return null;
  return (
    <ul className="mt-3 space-y-1.5" aria-live="polite">
      {s.notes.map((n, i) => (
        <li key={i} className={`rounded-xl px-3 py-1.5 text-[14px] text-ink ${n.tone === "bad" ? "bg-peach" : n.tone === "tyr" ? "bg-coral" : n.tone === "ally" ? "bg-butter" : "bg-sage"}`}>{n.t}</li>
      ))}
    </ul>
  );
}

/* ---------- Bovenbalk met je loopbaan ---------- */

function CareerBar({ s, onDeck }: { s: State; onDeck: () => void }) {
  const allies = (Object.keys(s.trouw) as AllyId[]).filter((a) => !s.betrayed.includes(a));
  return (
    <section className="rounded-2xl bg-panel p-3 sm:p-4 shadow-soft grid gap-3 sm:grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)_auto] items-center" aria-label="Je loopbaan">
      <div className="flex items-center gap-3">
        <Cat fur={furOf(s)} expr="neutral" size={52} badge="var(--butter)" hat={s.office === "dictator" ? "laurel" : "none"} />
        <div className="min-w-0">
          <div className="font-display font-bold text-[17px] leading-tight">{s.name}</div>
          <div className="text-[13px] text-mute">{OFFICES[s.office].name} · {s.denarii} Denarii</div>
        </div>
      </div>
      <Bar value={Math.max(0, s.hp)} max={s.maxHp} color="bg-sage" label="Dignitas" />
      <FactionMeter v={s.factio} />
      <div className="flex flex-wrap items-center gap-2">
        {allies.map((a) => (
          <span key={a} className="inline-flex items-center gap-1.5 rounded-full bg-butter px-2.5 py-1 text-[13px] font-bold" title={ALLIES[a].wish}>
            {allyName(a)} {a !== "julia" && <TrouwPips n={s.trouw[a]!} label={`Trouw van ${allyName(a)}`} />}
          </span>
        ))}
        <button type="button" className="btn-ghost" onClick={onDeck}>Stapel {s.deck.length}</button>
      </div>
    </section>
  );
}

function PileModal({ title, cards, s, onClose }: { title: string; cards: CardInst[]; s: State; onClose: () => void }) {
  const sorted = cards.slice().sort((a, b) => a.id.localeCompare(b.id));
  return (
    <div className="fixed inset-0 z-40 grid place-items-center bg-scrim p-4" onClick={onClose}>
      <div className="max-h-[85vh] w-full max-w-3xl overflow-auto rounded-2xl bg-panel p-5 shadow-lift" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={title}>
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-xl font-bold">{title} ({cards.length})</h2>
          <button type="button" className="btn" onClick={onClose}>Sluiten</button>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {sorted.length === 0 ? <p className="text-mute">Leeg.</p> : sorted.map((c) => <CardView key={c.uid} card={c} s={s} compact />)}
        </div>
      </div>
    </div>
  );
}

/* ================================================================== */
/*  KAARTSCHERM (3D)                                                   */
/* ================================================================== */

const KIND_LABEL: Record<string, string> = { debate: "Debat", battle: "Veldslag", event: "Keuzemoment", villa: "Villa", market: "Markt", boss: "Eindstrijd" };

function nodeVis(s: State): { nodes: NodeVis[]; edges: [string, string][] } {
  const avail = s.screen === "map" ? availableNodes(s) : [];
  const nodes = Object.values(MAP).map((n) => ({
    id: n.id, lon: n.lon, lat: n.lat, kind: n.kind, label: n.label, sub: `${n.place} · ${n.year}`,
    state: (n.id === s.at ? "current" : s.visited.includes(n.id) ? "visited" : avail.includes(n.id) ? "available" : "future") as NodeVis["state"],
  }));
  const edges: [string, string][] = [];
  for (const n of Object.values(MAP)) for (const m of n.next) edges.push([n.id, m]);
  return { nodes, edges };
}

function isDark() {
  const t = document.documentElement.dataset.theme;
  return t === "dark" || (t !== "light" && window.matchMedia("(prefers-color-scheme: dark)").matches);
}

const GL_KEY = "cursus-honorum:webgl";
function readGl() { try { return localStorage.getItem(GL_KEY) === "1"; } catch { return false; } }

function Map3D({ s, dispatch, forceWebGL, onToggle }: { s: State; dispatch: React.Dispatch<Action>; forceWebGL: boolean; onToggle: () => void }) {
  const host = useRef<HTMLDivElement>(null);
  const overlay = useRef<HTMLDivElement>(null);
  const view = useRef<MapView | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [backend, setBackend] = useState("");
  const vis = useMemo(() => nodeVis(s), [s]);
  const visRef = useRef(vis);
  visRef.current = vis;

  useEffect(() => {
    let dead = false;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    loadTerrain()
      .then((t) => createMap(host.current!, overlay.current!, t, { onPick: (id) => dispatch({ type: "GO", node: id }), dark: isDark(), reducedMotion: reduced, forceWebGL }))
      .then((v) => {
        if (dead) { v.dispose(); return; }
        view.current = v;
        setBackend(v.backend);
        setStatus("ready");
        v.update(visRef.current.nodes, visRef.current.edges);
      })
      .catch((err) => { console.warn("3D-kaart niet beschikbaar", err); if (!dead) setStatus("failed"); });
    const mo = new MutationObserver(() => view.current?.setTheme(isDark()));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onMq = () => view.current?.setTheme(isDark());
    mq.addEventListener("change", onMq);
    return () => { dead = true; mo.disconnect(); mq.removeEventListener("change", onMq); view.current?.dispose(); view.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { view.current?.update(vis.nodes, vis.edges); }, [vis]);

  return (
    <div className="relative h-[min(68vh,640px)] min-h-[380px] overflow-hidden rounded-3xl shadow-soft bg-bg">
      <div ref={host} className="absolute inset-0" />
      <div ref={overlay} className="map-overlay absolute inset-0 pointer-events-none" />
      {status === "loading" && <div className="absolute inset-0 grid place-items-center text-mute">De kaart van Italië wordt opgebouwd…</div>}
      {status === "failed" && (
        <div className="absolute inset-0 grid place-items-center p-6 text-center text-mute">
          De 3D-kaart kan in deze browser niet starten. Kies je route hiernaast.
        </div>
      )}
      {status === "ready" && (
        <div className="absolute left-3 bottom-3 flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-panel px-3 py-1 text-[13px] text-mute shadow-soft">{backend} · slepen om te draaien, scrollen om te zoomen</span>
          <button type="button" className="rounded-full bg-panel px-3 py-1 text-[13px] font-bold shadow-soft min-h-[32px]" onClick={onToggle}>
            {forceWebGL ? "Probeer WebGPU" : "Kaart leeg? Gebruik WebGL"}
          </button>
        </div>
      )}
    </div>
  );
}

function MapScreen({ s, dispatch }: { s: State; dispatch: React.Dispatch<Action> }) {
  const avail = availableNodes(s);
  const at = s.at ? MAP[s.at] : null;
  const [gl, setGl] = useState(readGl);
  const toggle = () => setGl((v) => { try { localStorage.setItem(GL_KEY, v ? "0" : "1"); } catch { /* */ } return !v; });
  return (
    <section className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px] items-start">
      <Map3D key={gl ? "gl" : "gpu"} s={s} dispatch={dispatch} forceWebGL={gl} onToggle={toggle} />
      <div className="space-y-4">
        <div className="rounded-2xl bg-panel p-4 shadow-soft">
          <h2 className="font-display text-xl font-bold leading-tight">{at ? "Waarheen nu?" : "Je loopbaan begint in Rome"}</h2>
          <p className="text-[14px] text-mute">{at ? `Je bent in ${at.place}.` : "Klik op een vlag op de kaart of kies hieronder."}</p>
          <div className="mt-3 space-y-2">
            {avail.map((id) => {
              const n = MAP[id];
              const extra = n.enemy ? `${ENEMIES[n.enemy].name}, ${ENEMIES[n.enemy].title.toLowerCase()}` : "";
              return (
                <button key={id} type="button" className="w-full rounded-2xl bg-bg p-3 text-left hover:bg-butter transition border border-line" onClick={() => dispatch({ type: "GO", node: id })}>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-bold">{n.label}</span>
                    <span className="text-[13px] text-mute">{KIND_LABEL[n.kind]}</span>
                  </div>
                  <div className="text-[13px] text-mute">{n.place} · {n.year}</div>
                  {extra && <div className="text-[14px]">{extra}</div>}
                  <div className="text-[14px]">{n.blurb}</div>
                </button>
              );
            })}
          </div>
          <Notes s={s} />
        </div>
        <details className="rounded-2xl bg-panel p-4 shadow-soft">
          <summary className="cursor-pointer font-bold">Hoe werkt het?</summary>
          <ul className="mt-2 space-y-1.5 text-[14px] list-disc pl-5">
            <li><b>Bondgenoten</b> zijn kaarten met Trouw (0–5) en een wens. Bij 5 zijn ze Toegewijd en verbeteren ze. Bij 0 verraden ze je.</li>
            <li><b>Factie</b>: kaarten van Populares of Optimaten schuiven de meter. Je krijgt vooral kaarten van je eigen kant aangeboden, plus één overloper. Aan het uiterste kosten je factiekaarten 1 minder, maar bondgenoten van de andere kant worden onrustig.</li>
            <li><b>Tirannie</b>: twee in je hand is een aanslag (−{RULES.attemptDmg}), drie is je dood.</li>
            <li><b>Dynastie</b>: na je einde neemt een erfgenaam het over, met twee erfstukken uit je stapel.</li>
          </ul>
        </details>
      </div>
    </section>
  );
}

/* ================================================================== */
/*  GEVECHT                                                            */
/* ================================================================== */

function advisorLine(s: State): { expr: Expr; text: string } {
  const c = s.combat!;
  const arena = currentArena(s)!;
  const T = TERMS[arena];
  const inHand = tyrannyInHand(s);
  const inDeck = tyrannyInDeck(s);
  const it = currentIntent(c.enemy);
  const incoming = intentDamage(c.enemy, it) * (it.times ?? 1);
  if (c.hand.some((x) => x.id === "verraad")) return { expr: "worried", text: "Verraad in je hand. Dat kost je Dignitas aan het eind van je beurt." };
  if (inHand === 1 && inDeck >= 2) return { expr: "worried", text: "Eén Tirannie in je hand. Trek je er straks twee, dan volgt een aanslag." };
  if (incoming > c.block + 4) return { expr: "worried", text: `${ENEMIES[c.enemy.id].name} komt met ${incoming}. Wat ${T.block} zou geen kwaad kunnen.` };
  if (c.hand.some((x) => x.id === "clodius")) return { expr: "curious", text: "Clodius wil chaos: speel hem samen met een andere Intrige-kaart." };
  if (c.turn === 1 && arena === "senate") return { expr: "curious", text: "In de Curia tellen woorden. Legioenkaarten werken hier maar half." };
  if (c.turn === 1 && arena === "battle") return { expr: "curious", text: "Op het slagveld brengen redevoeringen maar half zoveel verliezen toe." };
  return { expr: "neutral", text: "Elke Auctoritas die je overhoudt, is weggegooid." };
}

function CombatScreen({ s, dispatch }: { s: State; dispatch: React.Dispatch<Action> }) {
  const c = s.combat!;
  const e = c.enemy;
  const def = ENEMIES[e.id];
  const arena = def.arena;
  const T = TERMS[arena];
  const [pile, setPile] = useState<null | "draw" | "discard" | "deck">(null);
  const enemyHit = useFlash(e.hp);
  const meHit = useFlash(s.hp);
  const adv = advisorLine(s);
  const inHand = tyrannyInHand(s);
  const inDeck = tyrannyInDeck(s);
  const logRef = useRef<HTMLOListElement>(null);
  useEffect(() => { const el = logRef.current; if (el) el.scrollTop = el.scrollHeight; }, [c.log.length]);
  const enemyExpr: Expr = e.hp <= e.max * 0.3 ? "worried" : e.phase === 2 ? "angry" : "neutral";

  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.target instanceof HTMLInputElement) return;
      if (ev.key === "e" || ev.key === "E") dispatch({ type: "END_TURN" });
      const n = Number(ev.key);
      if (n >= 1 && n <= 9) { const card = c.hand[n - 1]; if (card) dispatch({ type: "PLAY", uid: card.uid }); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [c.hand, dispatch]);

  return (
    <div className="space-y-4">
      <section className="relative overflow-hidden rounded-3xl shadow-soft min-h-[300px] sm:min-h-[340px]" aria-label="Arena">
        <Backdrop arena={arena} />
        <div className="relative grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-3 p-4 sm:p-6 items-end h-full min-h-[300px] sm:min-h-[340px]">
          <div className="flex flex-col items-start gap-2">
            <div className="max-w-[260px] rounded-2xl bg-panel px-3 py-2 text-[14px] leading-snug shadow-soft text-ink">{adv.text}</div>
            <div className={meHit ? "shake" : ""}><Cat fur={furOf(s)} expr={adv.expr} size={112} badge="var(--butter)" label={s.name} /></div>
            <div className="text-[14px] font-extrabold text-ink bg-panel rounded-full px-3 py-0.5 shadow-soft">{s.name}</div>
          </div>
          <div className="flex flex-col items-end gap-2">
            <IntentBubble e={e} />
            <div className={enemyHit ? "shake" : ""}>
              <Cat fur={def.look.fur} stripe={def.look.stripe} cloak={def.look.cloak} hat={def.look.hat ?? "none"} expr={enemyExpr} size={136} badge="var(--lav)" label={`${def.name}, ${def.title}`} />
            </div>
            <div className="w-full max-w-[240px] rounded-2xl bg-panel p-3 shadow-soft">
              <div className="flex items-baseline justify-between gap-2">
                <div className="font-display font-bold text-[17px] text-ink">{def.name}</div>
                {e.phase === 2 && <Chip tone="coral">Fase 2</Chip>}
              </div>
              <div className="text-[13px] text-mute leading-tight">{def.title}</div>
              <div className="mt-2"><Bar value={e.hp} max={e.max} color="bg-coral" label={T.foeHp} /></div>
              <div className="mt-2 flex flex-wrap gap-1">
                {e.block > 0 && <Chip tone="powder">{e.block} {T.block}</Chip>}
                {e.str !== 0 && <Chip tone="butter" title={T.strTip}>{e.str > 0 ? "+" : ""}{e.str} {T.str}</Chip>}
                {e.weak > 0 && <Chip tone="sage" title={T.weakTip}>{T.weak} {e.weak}</Chip>}
                {e.vuln > 0 && <Chip tone="lav" title={T.vulnTip}>{T.vuln} {e.vuln}</Chip>}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-2xl bg-panel p-4 shadow-soft grid grid-cols-2 gap-4 sm:grid-cols-[minmax(0,1.3fr)_auto_auto_minmax(0,1fr)] items-center" aria-label="Jouw status">
        <div className="col-span-2 sm:col-span-1">
          <Bar value={Math.max(0, s.hp)} max={s.maxHp} color="bg-sage" label="Dignitas" />
          <div className="mt-2 flex flex-wrap gap-1">
            {c.str !== 0 && <Chip tone="butter" title={T.strTip}>+{c.str} {T.str}</Chip>}
            {c.weak > 0 && <Chip tone="coral" title={T.weakTip}>{T.weak} {c.weak}</Chip>}
            {s.relics.map((r) => <Chip key={r} tone="sage" title={RELICS[r].text}>{RELICS[r].name}</Chip>)}
          </div>
        </div>
        <div className="flex items-center gap-2"><ShieldIcon n={c.block} word={T.block} /><div className="text-[13px] text-mute leading-tight">{T.block}</div></div>
        <div><div className="text-[13px] text-mute">Auctoritas</div><ApPips ap={c.ap} /></div>
        <div className={`col-span-2 sm:col-span-1 rounded-2xl p-3 ${inHand >= 1 ? "bg-coral" : "bg-stone"}`} aria-live="polite">
          <div className="flex items-center justify-between"><span className="font-extrabold text-ink">Tirannie</span><span className="text-[13px] text-ink">in stapel {inDeck}</span></div>
          <div className="mt-1 flex gap-1" aria-label={`${inHand} van ${RULES.deathAt} Tirannie in hand`}>
            {Array.from({ length: RULES.deathAt }, (_, i) => <span key={i} className={`h-2.5 flex-1 rounded-full ${i < inHand ? "bg-ink" : "bg-panel"}`} />)}
          </div>
          <div className="mt-1 text-[13px] text-ink">{inHand === 0 ? "Hand is schoon" : inHand === 1 ? "1 in hand. Nog één en er volgt een aanslag." : `${inHand} in hand!`}</div>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="rounded-2xl bg-panel p-4 shadow-soft">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2 text-[14px]">
              <button type="button" className="btn-ghost" onClick={() => setPile("draw")}>Trekstapel {c.draw.length}</button>
              <button type="button" className="btn-ghost" onClick={() => setPile("discard")}>Aflegstapel {c.discard.length}</button>
              <button type="button" className="btn-ghost" onClick={() => setPile("deck")}>Hele stapel {s.deck.length}</button>
              {c.exhaust.length > 0 && <span className="self-center text-mute">Uitgeput {c.exhaust.length}</span>}
            </div>
            <button type="button" className="btn" onClick={() => dispatch({ type: "END_TURN" })}>Beurt beëindigen</button>
          </div>
          <div className="mt-4 flex flex-wrap justify-center gap-2.5" aria-label="Je hand">
            {c.hand.length === 0 && <p className="text-mute py-10">Je hand is leeg. Beëindig je beurt.</p>}
            {c.hand.map((card) => {
              const d = CARDS[card.id];
              const disabled = !!d.unplayable || costOf(card, s) > c.ap;
              return <CardView key={card.uid} card={card} s={s} disabled={disabled} onClick={() => dispatch({ type: "PLAY", uid: card.uid })} />;
            })}
          </div>
          <p className="mt-3 text-center text-[13px] text-mute">Toetsen: 1 t/m 9 speelt een kaart, E beëindigt je beurt.</p>
        </div>
        <div className="rounded-2xl bg-panel p-4 shadow-soft">
          <h2 className="font-bold text-ink">Verslag · beurt {c.turn}</h2>
          <ol ref={logRef} className="mt-2 max-h-[260px] lg:max-h-[360px] overflow-auto space-y-1.5 text-[14px] leading-snug" aria-live="polite">
            {c.log.map((l, i) => (
              <li key={i} className={`rounded-lg px-2 py-1 ${l.tone === "bad" ? "bg-peach" : l.tone === "tyr" ? "bg-coral" : l.tone === "good" ? "bg-sage" : l.tone === "ally" ? "bg-butter" : "bg-bg"}`}>{l.t}</li>
            ))}
          </ol>
        </div>
      </section>

      {pile && (
        <PileModal s={s} title={pile === "draw" ? "Trekstapel" : pile === "discard" ? "Aflegstapel" : "Hele stapel"}
          cards={pile === "draw" ? c.draw : pile === "discard" ? c.discard : s.deck} onClose={() => setPile(null)} />
      )}
      {s.event && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-scrim p-4" role="alertdialog" aria-label="Aanslag">
          <div className="w-full max-w-md rounded-3xl bg-panel p-6 text-center shadow-lift">
            <div className="flex justify-center"><Cat fur={furOf(s)} expr="worried" size={110} badge="var(--coral)" /></div>
            <h2 className="mt-3 font-display text-2xl font-bold">Aanslag!</h2>
            <p className="mt-2 text-ink">Twee Tirannie-kaarten in je hand. Op weg naar de Curia flitst een dolk uit de menigte. Je verliest <b>{s.event.dmg} Dignitas</b>, en niets houdt hem tegen.</p>
            <p className="mt-2 text-[14px] text-mute">Bij drie Tirannie in één hand overleef je het niet.</p>
            <button type="button" className="btn mt-4" autoFocus onClick={() => dispatch({ type: "DISMISS_EVENT" })}>Doorgaan</button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ================================================================== */
/*  BELONING, MARKT, VILLA, KEUZEMOMENT                                */
/* ================================================================== */

function AllyOffer({ card, s, onClick, price }: { card: CardInst; s: State; onClick?: () => void; price?: number }) {
  const id = card.id as AllyId;
  return (
    <div className="flex flex-col items-center gap-2 max-w-[220px]">
      <div className="flex items-center gap-2">
        <Cat fur={id === "crassus" ? "#F4E0B0" : id === "cicero" ? "#D6D0C4" : id === "clodius" ? "#E3B993" : id === "labienus" ? "#C9B79C" : "#F2D4C8"} size={56}
          expr="curious" stripe={id === "cicero" ? "#9C8FD0" : undefined} cloak={id === "labienus" ? "#E9A9A0" : undefined} hat={id === "labienus" ? "helmet" : "none"} badge="var(--butter)" />
        <div className="text-[13px] leading-tight text-ink"><b>Bondgenoot</b><br />Start met Trouw {RULES.trouwStart}</div>
      </div>
      <CardView card={card} s={s} onClick={onClick} disabled={price !== undefined && s.denarii < price} />
      <p className="text-center text-[13px] text-ink"><b>Wens:</b> {ALLIES[id].wish}</p>
      {price !== undefined && <span className="text-[13px] font-bold">{price} Denarii</span>}
    </div>
  );
}

function RewardScreen({ s, dispatch }: { s: State; dispatch: React.Dispatch<Action> }) {
  const at = s.at ? MAP[s.at] : null;
  const foe = at?.enemy ? ENEMIES[at.enemy] : null;
  return (
    <section className="rounded-3xl bg-panel p-6 shadow-soft">
      <div className="flex flex-wrap items-center gap-4">
        <Cat fur={furOf(s)} expr="proud" hat="laurel" size={96} badge="var(--sage)" />
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-2xl sm:text-3xl font-bold leading-tight">{foe ? `${foe.name} is verslagen` : "Overwinning"}</h2>
          <ul className="mt-1 flex flex-wrap gap-1.5">{s.gains.map((g) => <li key={g}><Chip tone="sage">{g}</Chip></li>)}</ul>
          <p className="mt-2 text-[14px] text-mute">Kies één kaart of één bondgenoot. Factiekaarten schuiven je factiemeter.</p>
        </div>
      </div>
      <Notes s={s} />
      <div className="mt-6 flex flex-wrap justify-center items-start gap-4">
        {s.reward!.map((card, i) => (
          <div key={card.uid} className="flex flex-col items-center gap-2">
            <CardView card={card} s={null} onClick={() => dispatch({ type: "PICK_REWARD", index: i })} />
            <p className="w-[140px] text-center text-[13px] italic text-mute">{CARDS[card.id].flavor}</p>
          </div>
        ))}
        {s.rewardAlly && (
          <>
            <div className="self-center text-mute font-bold px-2">of</div>
            <AllyOffer card={s.rewardAlly} s={s} onClick={() => dispatch({ type: "PICK_REWARD", index: "ally" })} />
          </>
        )}
      </div>
      <div className="mt-6 text-center"><button type="button" className="btn-ghost" onClick={() => dispatch({ type: "PICK_REWARD", index: null })}>Overslaan</button></div>
    </section>
  );
}

function MarketScreen({ s, dispatch }: { s: State; dispatch: React.Dispatch<Action> }) {
  const m = s.market!;
  return (
    <section className="rounded-3xl bg-panel p-6 shadow-soft">
      <div className="flex flex-wrap items-center gap-4">
        <Cat fur="#F4E0B0" expr="happy" size={96} badge="var(--butter)" label="Koopman" />
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-2xl sm:text-3xl font-bold leading-tight">De markt van Ostia</h2>
          <p className="mt-1">Graan uit Egypte, wijn uit Campanië, en voor wie betaalt: vrienden en wetten. Je hebt <b>{s.denarii} Denarii</b>.</p>
        </div>
        <button type="button" className="btn" onClick={() => dispatch({ type: "TO_MAP" })}>Verder reizen</button>
      </div>
      {s.removing ? (
        <div className="mt-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-bold">Welke kaart laat je verdwijnen? ({RULES.price.remove} Denarii)</h3>
            <button type="button" className="btn-ghost" onClick={() => dispatch({ type: "MARKET_REMOVE_MODE", on: false })}>‹ Terug</button>
          </div>
          <div className="mt-3 flex flex-wrap gap-3">
            {s.deck.slice().sort((a, b) => Number(isCurse(b.id)) - Number(isCurse(a.id)) || a.id.localeCompare(b.id)).map((c) => (
              <CardView key={c.uid} card={c} s={s} onClick={() => dispatch({ type: "MARKET_REMOVE", uid: c.uid })} />
            ))}
          </div>
        </div>
      ) : (
        <div className="mt-6 flex flex-wrap justify-center items-start gap-4">
          {m.cards.map((c) => {
            const sold = m.sold.includes(c.uid);
            const p = priceOf(c);
            return (
              <div key={c.uid} className="flex flex-col items-center gap-1.5">
                {sold ? <div className="grid w-[140px] min-h-[176px] place-items-center rounded-2xl border-2 border-dashed border-line text-mute">Verkocht</div>
                  : <CardView card={c} s={null} onClick={() => dispatch({ type: "BUY", uid: c.uid })} disabled={s.denarii < p} />}
                <span className="text-[13px] font-bold">{p} Denarii</span>
              </div>
            );
          })}
          {m.ally && !m.sold.includes(m.ally.uid) && <AllyOffer card={m.ally} s={s} price={priceOf(m.ally)} onClick={() => dispatch({ type: "BUY", uid: m.ally!.uid })} />}
          <div className="flex flex-col items-center gap-1.5">
            <button type="button" disabled={m.removed || s.denarii < RULES.price.remove}
              className="grid w-[140px] min-h-[176px] place-items-center rounded-2xl bg-stone p-3 text-center shadow-soft hover:-translate-y-1 transition disabled:opacity-50"
              onClick={() => dispatch({ type: "MARKET_REMOVE_MODE", on: true })}>
              <span><b className="font-display">Een schandaal begraven</b><br /><span className="text-[13px]">Haal één kaart uit je stapel, ook Tirannie of Verraad.</span></span>
            </button>
            <span className="text-[13px] font-bold">{m.removed ? "Gedaan" : `${RULES.price.remove} Denarii`}</span>
          </div>
        </div>
      )}
    </section>
  );
}

function VillaScreen({ s, dispatch }: { s: State; dispatch: React.Dispatch<Action> }) {
  const mode = s.villa ?? "choose";
  const offer = (["kroon", "augur", "aquila"] as RelicId[]).filter((r) => !s.relics.includes(r)).slice(0, 2);
  const upgradable = s.deck.filter((c) => !c.up && !isCurse(c.id));
  const options: { mode: VillaMode | "rest"; title: string; text: string; tone: string }[] = [
    { mode: "rest", title: "Rusten aan de baai", text: `Herstel ${RULES.restHeal} Dignitas (nu ${s.hp}/${s.maxHp}).`, tone: "bg-sage" },
    { mode: "upgrade", title: "Oefenen met je rhetor", text: "Verbeter één kaart.", tone: "bg-powder" },
    { mode: "remove", title: "Een schandaal begraven", text: `Haal één kaart weg, ook Tirannie (je hebt er ${tyrannyInDeck(s)}).`, tone: "bg-lav" },
    { mode: "relic", title: "Offeren in het lararium", text: "Kies één relikwie.", tone: "bg-butter" },
  ];
  return (
    <section className="rounded-3xl bg-panel p-6 shadow-soft">
      <div className="flex flex-wrap items-center gap-4">
        <Cat fur={furOf(s)} expr="sleepy" size={96} badge="var(--peach)" />
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-2xl sm:text-3xl font-bold leading-tight">Je villa in Baiae</h2>
          <p className="mt-1 text-ink">Zeelucht, oesters en roddels van de buren. Je kunt hier één ding doen.</p>
        </div>
      </div>
      <Notes s={s} />
      {mode === "choose" && (
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {options.map((o) => (
            <button key={o.title} type="button" className={`rounded-2xl p-4 text-left shadow-soft transition hover:-translate-y-1 ${o.tone}`}
              onClick={() => (o.mode === "rest" ? dispatch({ type: "VILLA_REST" }) : dispatch({ type: "VILLA_MODE", mode: o.mode }))}
              disabled={o.mode === "relic" && offer.length === 0}>
              <div className="font-display text-lg font-bold text-ink">{o.title}</div>
              <div className="text-ink">{o.text}</div>
            </button>
          ))}
        </div>
      )}
      {mode !== "choose" && (
        <div className="mt-6">
          <button type="button" className="btn-ghost" onClick={() => dispatch({ type: "VILLA_MODE", mode: "choose" })}>‹ Terug</button>
          {mode === "upgrade" && (
            <>
              <h3 className="mt-3 font-bold">Kies een kaart om te verbeteren</h3>
              <div className="mt-3 flex flex-wrap gap-3">
                {upgradable.map((c) => (
                  <div key={c.uid} className="flex flex-col items-center gap-1">
                    <CardView card={c} s={s} onClick={() => dispatch({ type: "VILLA_UPGRADE", uid: c.uid })} />
                    <span className="text-[13px] text-mute">wordt:</span>
                    <CardView card={{ ...c, up: true }} s={s} compact />
                  </div>
                ))}
              </div>
            </>
          )}
          {mode === "remove" && (
            <>
              <h3 className="mt-3 font-bold">Kies een kaart om weg te halen</h3>
              <div className="mt-3 flex flex-wrap gap-3">
                {s.deck.slice().sort((a, b) => Number(isCurse(b.id)) - Number(isCurse(a.id)) || a.id.localeCompare(b.id)).map((c) => (
                  <CardView key={c.uid} card={c} s={s} onClick={() => dispatch({ type: "VILLA_REMOVE", uid: c.uid })} />
                ))}
              </div>
            </>
          )}
          {mode === "relic" && (
            <>
              <h3 className="mt-3 font-bold">Kies een relikwie</h3>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {offer.map((r) => (
                  <button key={r} type="button" className="rounded-2xl bg-butter p-4 text-left shadow-soft hover:-translate-y-1 transition" onClick={() => dispatch({ type: "VILLA_RELIC", id: r })}>
                    <div className="font-display text-lg font-bold text-ink">{RELICS[r].name}</div>
                    <div className="text-[13px] italic text-ink opacity-70">{RELICS[r].latin}</div>
                    <div className="mt-1 text-ink">{RELICS[r].text}</div>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}

function EventScreen({ s, dispatch }: { s: State; dispatch: React.Dispatch<Action> }) {
  const n = MAP[s.at!];
  const ev = EVENTS[n.eventId!];
  return (
    <section className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] items-start">
      <div className="relative overflow-hidden rounded-3xl shadow-soft min-h-[300px]">
        <Backdrop arena={ev.id === "rubicon" ? "battle" : "senate"} />
        <div className="relative flex min-h-[300px] flex-col justify-end gap-3 p-6">
          <Cat fur={furOf(s)} expr={s.eventResult ? "proud" : "curious"} size={112} badge="var(--butter)" />
          <div className="rounded-2xl bg-panel p-4 shadow-soft">
            <div className="text-[13px] text-mute">{n.place} · {n.year}</div>
            <h2 className="font-display text-3xl font-bold leading-tight">{ev.title}</h2>
            <div className="text-[14px] italic text-mute">{ev.latin}</div>
          </div>
        </div>
      </div>
      <div className="rounded-3xl bg-panel p-6 shadow-soft">
        <p className="text-[17px]">{ev.text}</p>
        {s.eventResult ? (
          <>
            <p className="mt-4 rounded-2xl bg-sage p-4 text-ink">{s.eventResult}</p>
            <Notes s={s} />
            <button type="button" className="btn mt-4" onClick={() => dispatch({ type: "TO_MAP" })}>Verder</button>
          </>
        ) : (
          <div className="mt-4 space-y-2">
            {ev.options.map((o, i) => {
              const why = o.req?.(s) ?? null;
              return (
                <button key={o.label} type="button" disabled={!!why} onClick={() => dispatch({ type: "EVENT_CHOOSE", index: i })}
                  className="w-full rounded-2xl border border-line bg-bg p-4 text-left transition hover:bg-butter disabled:opacity-55 disabled:hover:bg-bg">
                  <div className="font-bold">{o.label}</div>
                  <div className="text-[14px]">{o.text}</div>
                  {why && <div className="mt-1 text-[13px] font-bold text-down">{why}</div>}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

/* ================================================================== */
/*  EINDE & DYNASTIE                                                   */
/* ================================================================== */

const ENDINGS: Record<EndKind, { title: string; latin: string; expr: Expr; badge: string; hat: CatProps["hat"]; text: (s: State) => string }> = {
  triumph: {
    title: "Pater Patriae", latin: "Vader des vaderlands", expr: "proud", badge: "var(--sage)", hat: "laurel",
    text: (s) => `Pompeius geeft zich over. Je trekt in triomf over de Via Sacra, en met maar ${tyrannyInDeck(s)} Tirannie in je stapel vertrouwen Senaat en volk je. De Republiek leeft, voorlopig.`,
  },
  tyrant: {
    title: "Dictator perpetuo", latin: "Dictator voor het leven", expr: "worried", badge: "var(--butter)", hat: "laurel",
    text: (s) => `Je hebt gewonnen, maar je stapel telt ${tyrannyInDeck(s)} Tirannie. In de Curia slijpen zestig senatoren hun dolken. Pas op voor de Iden van Maart.`,
  },
  defeat: {
    title: "Verbannen", latin: "Aquae et ignis interdictio", expr: "sleepy", badge: "var(--stone)", hat: "none",
    text: (s) => (s.end?.arena === "senate"
      ? "Je Dignitas is op. Je tegenstanders stemmen je weg, en je vertrekt naar Massilia om daar van de zeebarbeel te genieten."
      : "Je legioenen breken. Je wordt naar een eiland gestuurd, met een vriendelijke brief en een strenge wacht."),
  },
  assassinated: {
    title: "Sic semper tyrannis", latin: "Zo vergaat het tirannen", expr: "dead", badge: "var(--coral)", hat: "none",
    text: () => "Op de trappen van de Curia omringen de senatoren je. Te veel Tirannie, te weinig vrienden. Rome rouwt even, en gaat dan verder.",
  },
};

function EndScreen({ s, dispatch }: { s: State; dispatch: React.Dispatch<Action> }) {
  const end = ENDINGS[s.end!.kind];
  const won = s.end!.kind === "triumph" || s.end!.kind === "tyrant";
  const [picked, setPicked] = useState<number[]>([]);
  const candidates = s.deck.filter((c) => !isCurse(c.id) && !isAlly(c.id));
  const friend = (Object.entries(s.trouw) as [AllyId, number][]).filter(([a, t]) => a !== "julia" && !s.betrayed.includes(a) && t >= 4).sort((a, b) => b[1] - a[1])[0]?.[0];
  const next = heirName({ ...s.dyn, generation: s.dyn.generation + 1 });
  const toggle = (uid: number) => setPicked((p) => (p.includes(uid) ? p.filter((x) => x !== uid) : p.length >= 2 ? [p[1], uid] : [...p, uid]));
  return (
    <section className="space-y-4">
      <div className="rounded-3xl bg-panel p-6 sm:p-10 shadow-soft text-center">
        <div className="flex justify-center"><Cat fur={furOf(s)} expr={end.expr} hat={end.hat} size={150} badge={end.badge} label={end.title} /></div>
        <p className="mt-4 text-mute">{won ? "Overwinning" : "Einde van de loopbaan van"} {s.name}</p>
        <h2 className="font-display text-4xl sm:text-5xl font-bold leading-none">{end.title}</h2>
        <p className="mt-1 italic text-mute">{end.latin}</p>
        <p className="mx-auto mt-4 max-w-[60ch] text-[17px] text-ink">{end.text(s)}</p>
        <dl className="mx-auto mt-6 grid max-w-2xl grid-cols-2 sm:grid-cols-5 gap-3">
          {[["Ambt", OFFICES[s.office].name], ["Beurten", `${s.stats.turns}`], ["Tirannie", `${s.stats.tyrannyPlayed}`], ["Verraden", `${s.betrayed.length}`], ["Prestige", `+${runPrestige(s)}`]].map(([k, v]) => (
            <div key={k} className="rounded-2xl bg-bg p-3"><dt className="text-[13px] text-mute">{k}</dt><dd className="text-2xl font-extrabold tabular-nums">{v}</dd></div>
          ))}
        </dl>
      </div>
      <div className="rounded-3xl bg-panel p-6 shadow-soft">
        <h2 className="font-display text-2xl font-bold">De erfenis van de gens {s.dyn.gens}</h2>
        <p className="mt-1">{next} neemt het over. Kies tot twee <b>erfstukken</b>: kaarten die in zijn startstapel komen.
          {friend ? ` ${allyName(friend)} blijft trouw aan de familie en komt mee.` : " Geen bondgenoot was trouw genoeg om mee te komen."}
          {(s.end!.kind === "tyrant" || s.end!.kind === "assassinated") ? " Je erfgenaam erft ook 1 Tirannie: de erfzonde." : ""}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {candidates.map((c) => <CardView key={c.uid} card={c} s={s} compact selected={picked.includes(c.uid)} onClick={() => toggle(c.uid)} />)}
        </div>
        <div className="mt-5 flex flex-wrap gap-3">
          <button type="button" className="btn" onClick={() => dispatch({ type: "LEGACY", heirlooms: picked })}>Erfgenaam neemt het over ({picked.length}/2)</button>
        </div>
      </div>
    </section>
  );
}

function StartScreen({ s, dispatch }: { s: State; dispatch: React.Dispatch<Action> }) {
  const [seed, setSeed] = useState(String(s.seed));
  const [arch, setArch] = useState<ArchId>("populares");
  const d = s.dyn;
  return (
    <section className="grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] items-stretch">
      <div className="relative overflow-hidden rounded-3xl shadow-soft min-h-[320px] lg:min-h-full">
        <Backdrop arena="senate" />
        <div className="relative p-6 sm:p-8 flex flex-col gap-4 min-h-[320px] h-full justify-end">
          <Cat fur={ARCHETYPES[arch].fur} expr="curious" size={120} badge="var(--butter)" label={s.name} />
          <div className="rounded-2xl bg-panel p-4 shadow-soft max-w-[56ch]">
            <div className="text-[13px] text-mute">Gens {d.gens} · generatie {d.generation} · prestige {d.prestige}</div>
            <h2 className="font-display text-2xl font-bold">{s.name}</h2>
            <p className="mt-1 text-ink">
              {d.generation === 1
                ? "Rome, 88 v.Chr. Je bent een ambitieuze kat uit een niet zo voorname familie. Bouw je stapel, win bondgenoten en klim van Quaestor tot Dictator."
                : `Je bent de erfgenaam van ${d.history[d.history.length - 1]?.name}. De familie rekent op je.`}
            </p>
            {(d.heirlooms.length > 0 || d.friend || d.sin > 0) && (
              <ul className="mt-2 flex flex-wrap gap-1.5 text-[13px]">
                {d.heirlooms.map((h, i) => <li key={i}><Chip tone="butter">Erfstuk: {CARDS[h.id].name}{h.up ? "+" : ""}</Chip></li>)}
                {d.friend && <li><Chip tone="sage">Vriend van de familie: {allyName(d.friend)}</Chip></li>}
                {d.sin > 0 && <li><Chip tone="coral">Erfzonde: {d.sin} Tirannie</Chip></li>}
              </ul>
            )}
          </div>
        </div>
      </div>
      <div className="space-y-4">
        <div className="rounded-2xl bg-panel p-5 shadow-soft">
          <h2 className="font-bold text-ink">Kies je archetype</h2>
          <div className="mt-3 space-y-2" role="radiogroup" aria-label="Archetype">
            {(Object.keys(ARCHETYPES) as ArchId[]).map((id) => {
              const a = ARCHETYPES[id];
              const open = d.prestige >= a.need;
              return (
                <button key={id} type="button" role="radio" aria-checked={arch === id} disabled={!open} onClick={() => setArch(id)}
                  className={`flex w-full items-center gap-3 rounded-2xl p-3 text-left transition ${arch === id ? "bg-butter ring-2 ring-ink" : open ? "bg-bg hover:bg-butter" : "bg-bg opacity-60"}`}>
                  <Cat fur={a.fur} size={52} expr={open ? "happy" : "sleepy"} badge="var(--panel)" />
                  <div className="min-w-0">
                    <div className="font-bold text-ink">{a.name}</div>
                    <div className="text-[14px] text-ink">{open ? `${a.text} Start met ${RELICS[a.relic].name}.` : `Vrij te spelen bij ${a.need} prestige (je hebt ${d.prestige}).`}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
        <div className="rounded-2xl bg-panel p-5 shadow-soft">
          <h2 className="font-bold text-ink">Zo speel je</h2>
          <ul className="mt-2 space-y-1.5 text-[15px] text-ink list-disc pl-5">
            <li>Reis over de kaart van Italië: debatten, veldslagen, de markt, je villa en grote keuzes.</li>
            <li>In de Senaat breng je <b>Overtuiging</b> en <b>Weerlegging</b> in. Op het slagveld zijn het <b>Verliezen</b> en <b>Formatie</b>.</li>
            <li><b>Bondgenoten</b> zijn kaarten met Trouw en een wens. Teleurstel ze niet.</li>
            <li>Twee <b>Tirannie</b> in je hand is een aanslag. Drie is je dood.</li>
          </ul>
          <form className="mt-4 flex flex-wrap items-end gap-3" onSubmit={(ev) => { ev.preventDefault(); const n = Number.parseInt(seed, 10); dispatch({ type: "START", seed: Number.isFinite(n) ? n >>> 0 : 1, arch }); }}>
            <label className="text-[14px] text-mute" htmlFor="seed">Seed
              <input id="seed" inputMode="numeric" value={seed} onChange={(ev) => setSeed(ev.target.value)} className="mt-1 block w-36 rounded-xl border border-line bg-bg px-3 py-2 text-[16px] text-ink" />
            </label>
            <button type="submit" className="btn">Begin je loopbaan</button>
          </form>
        </div>
        {d.history.length > 0 && (
          <div className="rounded-2xl bg-panel p-5 shadow-soft">
            <h2 className="font-bold text-ink">Stamboom van de gens {d.gens}</h2>
            <ol className="mt-2 space-y-1.5">
              {d.history.map((g, i) => (
                <li key={i} className="flex flex-wrap items-baseline justify-between gap-2 rounded-xl bg-bg px-3 py-2 text-[14px]">
                  <span><b>{g.name}</b> · {ARCHETYPES[g.arch].name}</span>
                  <span className="text-mute">{OFFICES[g.office].name} · {ENDINGS[g.end].title} · +{g.prestige}</span>
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>
    </section>
  );
}

/* ================================================================== */
/*  APP                                                                */
/* ================================================================== */

const DYN_KEY = "cursus-honorum:gens:v1";
function loadDyn(): Dynasty | null {
  try { const raw = localStorage.getItem(DYN_KEY); return raw ? (JSON.parse(raw) as Dynasty) : null; } catch { return null; }
}
function saveDyn(d: Dynasty) {
  try { localStorage.setItem(DYN_KEY, JSON.stringify(d)); } catch { /* geen opslag: prima */ }
}

export default function RomeDeckbuilder({ initial, onState }: { initial?: State | null; onState?: (s: State) => void }) {
  const [s, dispatch] = useReducer(reducer, null, () => {
    if (initial && initial.v === 3) return initial;
    return initialState((Math.random() * 1e9) >>> 0, loadDyn() ?? newDynasty());
  });
  const [deckOpen, setDeckOpen] = useState(false);
  useEffect(() => { onState?.(s); }, [s, onState]);
  useEffect(() => { saveDyn(s.dyn); }, [s.dyn]);
  return (
    <div className="mx-auto max-w-[1240px] px-4 py-5 sm:py-8">
      <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[34px] sm:text-[44px] font-bold leading-none text-ink">Cursus Honorum</h1>
          <p className="mt-1 text-mute">Een roguelite deckbuilder over de val van de Republiek</p>
        </div>
        {s.screen !== "start" && s.screen !== "end" && s.at && <div className="text-[14px] text-mute">{MAP[s.at].place} · {MAP[s.at].year}</div>}
      </header>
      {s.screen !== "start" && s.screen !== "end" && s.screen !== "combat" && <div className="mb-4"><CareerBar s={s} onDeck={() => setDeckOpen(true)} /></div>}
      {s.screen === "start" && <StartScreen s={s} dispatch={dispatch} />}
      {s.screen === "map" && <MapScreen s={s} dispatch={dispatch} />}
      {s.screen === "combat" && <CombatScreen s={s} dispatch={dispatch} />}
      {s.screen === "reward" && <RewardScreen s={s} dispatch={dispatch} />}
      {s.screen === "market" && <MarketScreen s={s} dispatch={dispatch} />}
      {s.screen === "villa" && <VillaScreen s={s} dispatch={dispatch} />}
      {s.screen === "event" && <EventScreen s={s} dispatch={dispatch} />}
      {s.screen === "end" && <EndScreen s={s} dispatch={dispatch} />}
      {deckOpen && <PileModal s={s} title="Je stapel" cards={s.deck} onClose={() => setDeckOpen(false)} />}
    </div>
  );
}
