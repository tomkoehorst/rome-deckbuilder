import React, { useEffect, useReducer, useState } from "react";
import { CARDS, newGame, reduce, type Action, type State } from "./logic";
import {
  CHARACTERS, SKILLS, SKILL_MAX, STEPS, applyBonus, bonusText, deckOf, newPro, senateSetup, trialSetup,
  type Bonus, type Option, type Pro,
} from "./proloog";
import { Session, Tag } from "./Zitting";
import { MuziekKnop, useMuziek } from "../audio/MuziekKnop";

export type Saved = { v: 3; mode: "pro" | "trial" | "senate"; pro: Pro; game: State | null; hints: boolean };
type AppAct =
  | { t: "CHOOSE"; opt: Option; key: string }
  | { t: "START_TRIAL" } | { t: "FINISH_TRIAL" }
  | { t: "START_SENATE" } | { t: "RETRY_SENATE" } | { t: "NEW_LIFE" }
  | { t: "GAME"; a: Action } | { t: "HINTS"; on: boolean };

const seed = () => (Math.random() * 1e9) | 0;
export const fresh = (): Saved => ({ v: 3, mode: "pro", pro: newPro(), game: null, hints: true });

function appReduce(s: Saved, a: AppAct): Saved {
  switch (a.t) {
    case "CHOOSE": {
      const p = applyBonus(s.pro, a.opt.bonus);
      if (a.key === "char") p.char = a.opt.id; else p.choices[a.key] = a.opt.id;
      p.last = `${a.opt.title}: ${[...bonusText(a.opt.bonus), a.opt.flavor].filter(Boolean).join(", ")}`;
      p.step += 1;
      return { ...s, pro: p };
    }
    case "START_TRIAL": return { ...s, mode: "trial", game: newGame(seed(), trialSetup()) };
    case "FINISH_TRIAL": {
      const won = !!s.game?.result?.won;
      const b: Bonus = won ? { skills: { faam: 1 } } : { skills: { spreken: 1 } };
      const p = applyBonus(s.pro, b);
      p.trial = won ? "won" : "lost"; p.step += 1;
      p.last = won ? "Vrijspraak! +1 Faam" : "Verloren, maar je leerde ervan: +1 Welsprekendheid";
      return { ...s, mode: "pro", pro: p, game: null };
    }
    case "START_SENATE": return { ...s, mode: "senate", game: newGame(seed(), senateSetup(s.pro)) };
    case "RETRY_SENATE": return { ...s, game: newGame(seed(), senateSetup(s.pro)) };
    case "NEW_LIFE": return { ...fresh(), hints: s.hints };
    case "GAME": return s.game ? { ...s, game: reduce(s.game, a.a) } : s;
    case "HINTS": return { ...s, hints: a.on };
  }
}

function SkillSheet({ p, preview }: { p: Pro; preview?: Bonus | null }) {
  return (
    <section className="rounded-2xl bg-panel p-4 shadow-soft">
      <h2 className="font-display text-lg font-bold">Vaardigheden</h2>
      <p className="text-xs text-mute">Elk punt levert een kaart op voor je stapel in de senaat.</p>
      <ul className="mt-3 grid gap-3">
        {SKILLS.map((sk) => {
          const lvl = p.skills[sk.id];
          const add = Math.min(SKILL_MAX - lvl, preview?.skills?.[sk.id] ?? 0);
          return (
            <li key={sk.id}>
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-bold">{sk.name} <span className="text-xs font-semibold italic text-mute">{sk.latin}</span></span>
                <span className="flex gap-1" aria-label={`niveau ${lvl} van ${SKILL_MAX}`}>
                  {Array.from({ length: SKILL_MAX }, (_, i) => (
                    <span key={i} className={`h-3 w-3 rounded-full border-2 border-ink ${i < lvl ? "bg-ink" : i < lvl + add ? "bg-sage" : ""}`} />
                  ))}
                </span>
              </div>
              <div className="text-xs text-mute">{sk.what}</div>
              {(lvl > 0 || add > 0) && (
                <div className="mt-1 flex flex-wrap gap-1">
                  {sk.cards.slice(0, lvl + add).map((id, i) => <Tag key={i} tone={i >= lvl ? "bg-sage" : "bg-stone"}>{i >= lvl ? "+ " : ""}{CARDS[id].name}</Tag>)}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <div className="mt-3 flex gap-4 border-t border-line pt-3 text-sm">
        <span><b>{p.denarii + (preview?.denarii ?? 0)}</b> denarii</span>
        <span><b>{deckOf(p).length}</b> kaarten</span>
        {p.scandal > 0 && <span className="font-bold text-down">Schandaal {p.scandal}</span>}
      </div>
    </section>
  );
}

function Choice({ o, onPick, onHover }: { o: Option; onPick: () => void; onHover: (b: Bonus | null) => void }) {
  return (
    <button onClick={onPick} onMouseEnter={() => onHover(o.bonus)} onMouseLeave={() => onHover(null)} onFocus={() => onHover(o.bonus)} onBlur={() => onHover(null)}
      className="rounded-2xl border border-line bg-panel p-4 text-left shadow-soft transition hover:-translate-y-0.5 hover:border-ink hover:shadow-lift">
      <div className="font-display text-lg font-bold leading-tight">{o.title}</div>
      <p className="mt-1 text-sm">{o.text}</p>
      <div className="mt-2 flex flex-wrap gap-1">
        {bonusText(o.bonus).map((t) => <Tag key={t} tone="bg-sage">{t}</Tag>)}
        {o.flavor && <Tag tone="bg-powder">{o.flavor}</Tag>}
      </div>
    </button>
  );
}

function Timeline({ p }: { p: Pro }) {
  const labels = ["Personage", ...STEPS.map((s) => s.title), "Senaat"];
  return (
    <ol className="flex flex-wrap gap-1 text-xs font-bold">
      {labels.map((l, i) => (
        <li key={l} className={`rounded-full px-2 py-1 ${i < p.step ? "bg-sage" : i === p.step ? "bg-butter outline outline-1 outline-ink" : "bg-stone text-mute"}`}>{l}</li>
      ))}
    </ol>
  );
}

function ProScreen({ s, d }: { s: Saved; d: (a: AppAct) => void }) {
  const p = s.pro;
  const [hover, setHover] = useState<Bonus | null>(null);
  useEffect(() => setHover(null), [p.step]);
  const charName = CHARACTERS.find((c) => c.id === p.char)?.title;
  let body: React.ReactNode;
  if (p.step === 0) {
    body = (
      <>
        <h2 className="font-display text-2xl font-bold">Wie ben je?</h2>
        <p className="text-mute">Rome, 100 v.Chr. Een jongen wordt geboren die ooit in de senaat zal spreken. Kies je afkomst: die bepaalt je eerste vaardigheden.</p>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          {CHARACTERS.map((o) => <Choice key={o.id} o={o} onHover={setHover} onPick={() => d({ t: "CHOOSE", opt: o, key: "char" })} />)}
        </div>
      </>
    );
  } else if (p.step <= STEPS.length) {
    const st = STEPS[p.step - 1];
    body = (
      <>
        <div className="text-sm font-bold text-mute">{st.age}</div>
        <h2 className="font-display text-2xl font-bold">{st.title}</h2>
        <p>{st.text}</p>
        {st.id === "proces" ? (
          <div className="mt-4 rounded-2xl bg-panel p-4 shadow-soft">
            <p className="text-sm">Je leert hier hoe een zitting werkt: drie juryblokken, drie beurten, en een aanklager die terugpraat. Winnen levert <b>+1 Faam</b> op; verliezen <b>+1 Welsprekendheid</b>, want ook van een nederlaag leer je.</p>
            <label className="mt-3 flex items-center gap-2 text-sm">
              <input type="checkbox" className="h-5 w-5" checked={s.hints} onChange={(e) => d({ t: "HINTS", on: e.target.checked })} /> Tips tonen tijdens het spelen
            </label>
            <button className="btn mt-3" onClick={() => d({ t: "START_TRIAL" })}>Naar het forum</button>
          </div>
        ) : (
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {st.options.map((o) => <Choice key={o.id} o={o} onHover={setHover} onPick={() => d({ t: "CHOOSE", opt: o, key: st.id })} />)}
          </div>
        )}
      </>
    );
  } else {
    body = (
      <>
        <div className="text-sm font-bold text-mute">35 jaar · 59 v.Chr.</div>
        <h2 className="font-display text-2xl font-bold">Consul van Rome</h2>
        <p>Je bent gekozen tot consul. Je eerste wet: land voor de veteranen. Cato wacht je op in de Curia. Je stapel bestaat uit de kaarten die je vaardigheden je opleverden; voor de zitting kies je er nog 2 bij.</p>
        <div className="mt-3 flex flex-wrap gap-1">{deckOf(p).map((id, i) => <Tag key={i}>{CARDS[id].name}</Tag>)}</div>
        <div className="mt-4 flex flex-wrap gap-2">
          <button className="btn" onClick={() => d({ t: "START_SENATE" })}>Naar de senaat</button>
          <button className="btn-ghost" onClick={() => d({ t: "NEW_LIFE" })}>Opnieuw beginnen</button>
        </div>
      </>
    );
  }
  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <header>
        <h1 className="font-display text-3xl font-bold">Cursus Honorum</h1>
        <p className="text-mute">{charName ? `Het leven van ${charName}` : "Van jongeling tot consul"}</p>
        <div className="mt-3"><Timeline p={p} /></div>
      </header>
      {p.last && <p className="mt-4 rounded-xl bg-sage px-3 py-2 text-sm font-bold" role="status">{p.last}</p>}
      <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_320px]">
        <main>{body}</main>
        <aside><SkillSheet p={p} preview={hover} /></aside>
      </div>
    </div>
  );
}

export default function App({ initial, onState }: { initial: Saved | null; onState: (s: Saved) => void }) {
  const [s, d] = useReducer(appReduce, null, () => (initial?.v === 3 ? initial : fresh()));
  useEffect(() => onState(s), [s, onState]);
  useEffect(() => { window.scrollTo(0, 0); }, [s.mode, s.pro.step]);
  useMuziek("titel");
  const dispatch = (a: Action) => d({ t: "GAME", a });
  let body: React.ReactNode;
  if (s.mode === "trial" && s.game) {
    body = <Session s={s.game} dispatch={dispatch} hints={s.hints}
      end={<button className="btn" onClick={() => d({ t: "FINISH_TRIAL" })}>Verder met je leven</button>} />;
  } else if (s.mode === "senate" && s.game) {
    body = <Session s={s.game} dispatch={dispatch} hints={false}
      end={<>
        <button className="btn" onClick={() => d({ t: "RETRY_SENATE" })}>Zitting opnieuw</button>
        <button className="btn-ghost" onClick={() => d({ t: "NEW_LIFE" })}>Nieuw leven</button>
      </>} />;
  } else body = <ProScreen s={s} d={d} />;
  return <>{body}<MuziekKnop /></>;
}
