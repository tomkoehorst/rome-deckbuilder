import { RELICS } from "./relics";
import React, { useEffect, useMemo, useRef, useState } from "react";
import Curia3D from "./Curia3D";
import { FoeTurn, type Beat } from "./FoeTurn";
import { useMuziek } from "../audio/MuziekKnop";
import { slot, spanning } from "../audio/muziek";
import { MomentBanner, SpeechBubble, speechFor, ScandalEdge, VoteReveal, flyCard, useFx, type GroupFx } from "./fx";
import {
  CARDS, INTEREST_LABEL, LEAN_MAX, RHET_LABEL,
  canPlay, costOf, coachMove, coachEndWhy, forecast, lessons, sharePct, effectText, PLAN_INFO, KEYWORD_TEXT, relicName, groupOf, intentText, needsTarget, prepNeeded, reduce, tally, type Action,
  type Card, type Group, type GroupId, type Interest, type State,
} from "./logic";

const INTEREST_TONE: Record<Interest, string> = { traditie: "bg-lav", geld: "bg-butter", veiligheid: "bg-powder", eer: "bg-peach" };
type Sel = { uid: number; mode: "zaal" | "gang" } | null;

function Tag({ children, tone = "bg-stone" }: { children: React.ReactNode; tone?: string }) {
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-bold ${tone}`}>{children}</span>;
}

function Clock({ s }: { s: State }) {
  return (
    <ol className="flex items-center gap-1" aria-label={`Beurt ${s.round} van ${s.rounds}`}>
      {s.sc.roundNames.map((n, i) => {
        const done = i < s.round - 1 || s.phase === "end", now = i === s.round - 1 && s.phase === "play";
        return (
          <li key={n} className="flex flex-col items-center gap-1" title={n}>
            <span className={`block h-3 w-3 rounded-full ${now ? "bg-coral ring-2 ring-ink" : done ? "bg-mute" : "bg-butter"}`}
              style={{ transform: `translateY(${Math.round(6 * Math.abs(i - (s.rounds - 1) / 2) / Math.max(1, (s.rounds - 1) / 2))}px)` }} />
          </li>
        );
      })}
      <span className="ml-2 text-sm font-bold">{s.phase === "end" ? "Stemming" : s.phase === "prep" ? "Voor de zitting" : s.sc.roundNames[s.round - 1]}</span>
    </ol>
  );
}

/** In de laatste beurt van een echte zitting zie je de stand niet meer in getallen, alleen een peiling in woorden. */
function pollWords(s: State): string {
  const f = forecast(s), total = f.you + f.cato || 1, m = (f.you - f.cato) / total, now = tally(s.groups);
  const words = m > 0.15 ? "Je staat ruim voor" : m > 0.04 ? "Je staat licht voor" : m >= -0.04 ? "Dit wordt nipt" : m >= -0.15 ? "Je staat licht achter" : "Je staat ver achter";
  // Leg uit als de aangekondigde plannen van de tegenstander de stand omkeren
  const nowLead = now.you > now.cato;
  const uitleg = nowLead && !f.won ? ` Zonder tegenzet sta je voor, maar de plannen van ${s.sc.foe} kunnen dat omkeren.` : !nowLead && f.won ? ` Nu sta je nog achter, maar na zijn eigen plannen kom je voor.` : "";
  return words + "." + uitleg;
}
function TallyBar({ s, secret }: { s: State; secret?: boolean }) {
  const t = tally(s.groups);
  const total = t.you + t.cato;
  if (secret) return (
    <div>
      <div className="text-sm font-bold">De laatste beurt: daarna wordt er gestemd.</div>
      <p className="mt-1 rounded-xl bg-butter px-2 py-1 text-sm font-bold" title="Een schatting van de zaal: de exacte stand zie je pas bij de stemming.">Peiling in de zaal: {pollWords(s)}</p>
      <p className="mt-1 text-xs text-mute">De groepen hierboven laten per groep zien hoe ze neigen. De totale stand blijft verborgen tot de stemming.</p>
    </div>
  );
  const pct = (n: number) => `${(n / total) * 100}%`;
  const lead = t.you > t.cato ? "Je hebt nu een meerderheid" : t.you === t.cato ? "Het staat gelijk" : `${cap(s.sc.foe)} heeft nu een meerderheid`;
  const f = s.phase === "play" ? forecast(s) : null;
  return (
    <div>
      <div className="flex justify-between text-sm font-bold">
        <span>{s.sc.yes}: {t.you} ({Math.round((t.you / total) * 100)}%)</span><span>{s.sc.no}: {t.cato} ({Math.round((t.cato / total) * 100)}%)</span>
      </div>
      <div className="relative mt-1 flex h-4 overflow-hidden rounded-full bg-stone" role="img" aria-label={`${t.you} voor, ${t.cato} tegen`}>
        <div className="bar bg-sage" style={{ width: pct(t.you) }} />
        <div className="bar bg-coral" style={{ width: pct(t.cato) }} />
        <div className="absolute inset-y-0 left-1/2 w-0.5 bg-ink/50" />
      </div>
      <p className="mt-1 text-xs text-mute">{lead}. De streep in het midden is de helft: wie daarover gaat, wint.{t.you <= t.cato ? ` Jij hebt nog ${Math.floor(total / 2) + 1 - t.you} stemmen nodig.` : ""} Elke groep verdeelt haar stemmen: 10% meer voor jou per punt voorsprong.</p>
      {f && (
        <p className={`mt-1 rounded-xl px-2 py-1 text-xs font-bold ${f.won ? "bg-sage/70" : "bg-peach"}`} title="De tegenstander speelt zijn beurten uit en jij speelt niets meer.">
          Als je nu stopt: {f.you} tegen {f.cato}, {f.won ? "je wint nog net" : `je verliest met ${f.cato - f.you}`}. {s.round < s.rounds ? "Speel je kaarten om dat om te buigen." : ""}
        </p>
      )}
    </div>
  );
}

function LeanMeter({ g }: { g: Group }) {
  const pips = [];
  for (let i = -LEAN_MAX; i <= LEAN_MAX; i++) {
    const on = (g.lean < 0 && i < 0 && i >= g.lean) || (g.lean > 0 && i > 0 && i <= g.lean);
    pips.push(
      <span key={i} className={`h-2.5 flex-1 rounded-sm ${i === 0 ? "bg-ink opacity-30 max-w-[3px]" : on ? (i > 0 ? "bg-sage" : "bg-coral") : "bg-stone"}`} />
    );
  }
  return (
    <div>
      <div className="flex items-center gap-0.5" role="img" aria-label={`Stemming ${g.lean > 0 ? "+" : ""}${g.lean}`}>{pips}</div>
      <div className="mt-0.5 flex justify-between text-[11px] text-mute"><span>tegen</span><span>voor</span></div>
    </div>
  );
}

function threatOn(s: State, id: GroupId): number {
  let n = 0;
  for (const it of s.intents) {
    if (it.cancelled) continue;
    if (it.kind === "speech" && it.target === id) n += it.amount;
    if (it.kind === "glare" && it.targets.includes(id)) n += 1;
    if (it.kind === "expose") n += Math.floor(s.scandal / 2);
  }
  return n;
}

function GroupCard({ s, g, sel, onPick, fx, hide }: { s: State; g: Group; sel: Card | null; selMode: "zaal" | "gang" | null; onPick?: () => void; fx?: GroupFx; hide?: boolean }) {
  const threat = s.phase === "play" ? threatOn(s, g.id) : 0;
  const match = sel && sel.appeal && g.interest === sel.appeal;
  const side = g.lean > 0 ? "Voor" : g.lean < 0 ? "Tegen" : "Onbeslist";
  const Body = (
    <>
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="font-display text-base font-bold leading-tight">{g.name}</h3>
          <p className="text-xs text-mute">{g.who}</p>
        </div>
        <div className="shrink-0 text-right">
          {hide ? <><div className="text-lg font-extrabold leading-none">{g.lean > 0 ? "Voor" : g.lean < 0 ? "Tegen" : "Twijfel"}</div><div className="text-[11px] text-mute">{g.votes} stemmen</div></>
            : <><div className="text-lg font-extrabold leading-none">{sharePct(g)}%</div><div className="text-[11px] text-mute">van {g.votes} voor jou</div></>}
        </div>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1">
        {g.interest ? <Tag tone={INTEREST_TONE[g.interest]}>{INTEREST_LABEL[g.interest]}</Tag> : <Tag>Volgt de winnaar</Tag>}
        <Tag tone={g.lean > 0 ? "bg-sage" : g.lean < 0 ? "bg-coral" : "bg-stone"}>{side}</Tag>
        {g.pledge > 0 && <Tag tone="bg-powder">Toezegging {g.pledge}</Tag>}
        {threat > 0 && <span className="text-xs font-bold text-down">{cap(s.sc.foe)}: −{threat}</span>}
      </div>
      {!hide && <div className="mt-2"><LeanMeter g={g} /></div>}
      {onPick && match && <p className="mt-1 text-xs font-bold text-up">Raakt hun belang: dubbel effect</p>}
    </>
  );
  const base = "rounded-2xl border p-3 text-left transition";
  // Effect van de laatste zet op deze groep: oplichten, schudden, een zwevend getal
  const fxCls = fx ? (fx.d > 0 ? "fx-up" : fx.d < 0 ? "fx-down" : fx.absorbed ? "fx-shield" : "") : "";
  const card = onPick ? (
    <button onClick={onPick} className={`${base} w-full border-ink bg-panel shadow-lift outline outline-2 outline-ink hover:-translate-y-0.5 ${match ? "ring-4 ring-sage" : ""}`}>
      {Body}
    </button>
  ) : <div className={`${base} border-line bg-panel shadow-soft`}>{Body}</div>;
  return (
    <div key={fx?.key ?? 0} data-group={g.id} className={`relative rounded-2xl ${fxCls}`}>
      {card}
      {fx && fx.d !== 0 && <span className={`fx-num ${fx.d > 0 ? "text-up" : "text-down"}`}>{fx.d > 0 ? `+${fx.d}` : fx.d}</span>}
      {fx && fx.match && fx.d > 0 && <span className="fx-badge rounded-full bg-butter px-2 py-0.5 text-xs font-extrabold shadow-soft outline outline-1 outline-ink">Raak! Dubbel</span>}
      {fx && fx.absorbed && fx.d === 0 && <span className="fx-badge rounded-full bg-powder px-2 py-0.5 text-xs font-extrabold shadow-soft">Toezegging</span>}
    </div>
  );
}

function CardFace({ c, s, selected, onPick, disabledAll }: {
  c: Card; s: State | null; selected?: "zaal" | "gang" | null;
  onPick?: (mode: "zaal" | "gang") => void; disabledAll?: boolean;
}) {
  const why = (m: "zaal" | "gang") => (s && onPick ? canPlay(s, c, m) : null);
  const half = (m: "zaal" | "gang") => {
    const blocked = why(m);
    const active = selected === m;
    const cls = m === "zaal"
      ? `rounded-t-2xl p-3 ${active ? "bg-butter" : "bg-panel"}`
      : `rounded-b-2xl border-t border-dashed border-line p-3 ${active ? "bg-butter" : "bg-stone"}`;
    const inner = m === "zaal" ? (
      <>
        <div className="flex items-start justify-between gap-1">
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-ink text-sm font-extrabold text-bg">{s ? costOf(s, c) : c.cost}</span>
          <div className="flex flex-wrap justify-end gap-1">
            {c.plan && <span className="rounded-full px-2 py-0.5 text-[11px] font-bold text-white" style={{ background: PLAN_INFO[c.plan].color }}>{PLAN_INFO[c.plan].name}</span>}
            {c.rhet && <Tag>{RHET_LABEL[c.rhet]}</Tag>}
            {c.appeal && <Tag tone={INTEREST_TONE[c.appeal]}>{INTEREST_LABEL[c.appeal]}</Tag>}
          </div>
        </div>
        <div className="mt-2 font-display text-[15px] font-bold leading-tight">{c.name}</div>
        {c.latin && <div className="text-xs italic text-mute">{c.latin}</div>}
        <div className="mt-1 text-[11px] font-bold uppercase tracking-wide text-mute">In de zaal</div>
        <div className="text-sm">{effectText(c, "zaal")}</div>
        {c.plan && s && <div className="mt-1 text-xs font-bold" style={{ color: PLAN_INFO[c.plan].color }}>{s.deck.filter((d) => CARDS[d]?.plan === c.plan).length} kaarten {PLAN_INFO[c.plan].name} in je stapel</div>}
        {c.gang.scandal ? <div className="mt-1 text-xs text-mute">In de zaal: geen Schandaal.</div> : null}
        {c.keywords?.map((k) => <div key={k} className="mt-1 text-xs font-bold text-mute">{KEYWORD_TEXT[k]}</div>)}
      </>
    ) : (
      <>
        <div className="text-[11px] font-bold uppercase tracking-wide text-mute">In de wandelgang</div>
        <div className="text-sm font-bold">{c.gangName}</div>
        <div className="text-sm">{effectText(c, "gang")}</div>
        {c.gang.scandal ? <div className="mt-1 inline-block rounded-full bg-coral px-2 py-0.5 text-xs font-extrabold text-white">+{c.gang.scandal} Schandaal bij spelen</div> : null}
      </>
    );
    if (!onPick) return <div className={cls}>{inner}</div>;
    return (
      <button className={`${cls} block w-full text-left disabled:opacity-50 hover:brightness-[.97]`} disabled={!!blocked || disabledAll}
        title={blocked ?? undefined} aria-pressed={active} onClick={() => onPick(m)}>
        {inner}
        {blocked && <div className="mt-1 text-xs font-bold text-down">{blocked}</div>}
      </button>
    );
  };
  return (
    <div className={`flex w-[176px] shrink-0 flex-col sm:w-auto rounded-2xl border bg-panel shadow-soft ${selected ? "-translate-y-2 border-ink shadow-lift" : "border-line"} transition`}>
      {half("zaal")}
      <div className="flex-1" />
      {!s?.zaalOnly && half("gang")}
    </div>
  );
}

function SpeechTrack({ s }: { s: State }) {
  const steps = ["Opening", "Argument", "Slot"];
  return (
    <div>
      <div className="text-xs font-bold text-mute">Toespraak deze beurt</div>
      <div className="mt-1 flex items-center gap-1">
        {steps.map((n, i) => (
          <React.Fragment key={n}>
            <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${i < s.speech ? "bg-sage" : i === s.speech ? "bg-butter outline outline-1 outline-ink" : "bg-stone text-mute"}`}>{n}</span>
            {i < 2 && <span className="text-mute">›</span>}
          </React.Fragment>
        ))}
      </div>
      <p className="mt-1 text-xs text-mute">Speel ze op volgorde in de zaal: het slot geeft applaus (+1 bij elke groep die je toesprak).</p>
    </div>
  );
}

function Stats({ s }: { s: State }) {
  return (
    <div className="flex flex-wrap items-start gap-x-6 gap-y-3">
      <div>
        <div className="text-xs font-bold text-mute">Auctoritas</div>
        <div className="mt-1 flex gap-1" aria-label={`${s.ap} Auctoritas`}>
          {Array.from({ length: Math.max(s.ap, 3) }, (_, i) => (
            <span key={i} className={`h-5 w-5 rounded-full border-2 border-ink ${i < s.ap ? "bg-butter" : "bg-transparent opacity-30"}`} />
          ))}
        </div>
      </div>
      <div>
        <div className="text-xs font-bold text-mute">Denarii</div>
        <div className="text-lg font-extrabold">{s.denarii}</div>
      </div>
      <div>
        <div className="text-xs font-bold text-mute">Schandaal</div>
        <div className="mt-1 flex gap-1">
          {Array.from({ length: 6 }, (_, i) => (
            <span key={i} className={`h-5 w-3 rounded-sm ${i < s.scandal ? "bg-coral" : "bg-stone"}`} />
          ))}
          {s.scandal > 6 && <span className="text-sm font-bold">+{s.scandal - 6}</span>}
        </div>
        <div className="mt-0.5 text-[11px] text-mute">{s.scandal >= 2 ? `${cap(s.sc.foe)} ontmaskert je elke beurt` : s.scandal === 1 ? "Nog 1 en je wordt ontmaskerd" : "Nog veilig"}</div>
      </div>
      <SpeechTrack s={s} />
    </div>
  );
}

function CatoPanel({ s, pickIntent }: { s: State; pickIntent?: (i: number) => void }) {
  return (
    <section className="rounded-2xl bg-panel p-4 shadow-soft">
      <h2 className="font-display text-lg font-bold">{s.sc.foeFull}</h2>
      <p className="text-xs text-mute">Zijn plannen voor het einde van deze beurt</p>
      <ul className="mt-2 grid gap-2">
        {s.intents.map((it, i) => {
          const inner = (
            <>
              <div className="font-bold">{it.title}</div>
              <div className="text-sm">{intentText(s, it)}</div>
              {it.kind === "expose" && <div className="text-xs font-bold">Niet te verijdelen. Komt door je Schandaal.</div>}
            </>
          );
          return (
            <li key={i} data-intent={i}>
              {pickIntent && !it.cancelled && it.kind !== "expose" ? (
                <button onClick={() => pickIntent(i)} className="w-full rounded-xl bg-coral p-2 text-left outline outline-2 outline-ink hover:-translate-y-0.5 transition">{inner}<div className="text-xs font-bold">Klik om te verijdelen</div></button>
              ) : (
                <div className={`rounded-xl p-2 ${it.cancelled ? "bg-stone line-through opacity-60" : "bg-coral"}`}>{inner}</div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Help({ s }: { s: State }) {
  const foe = s.sc.foe;
  return (
    <details className="rounded-2xl bg-panel p-4 shadow-soft">
      <summary className="cursor-pointer font-bold">Hoe werkt een zitting?</summary>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
        <li>De zaal telt {s.groups.reduce((a, g) => a + g.votes, 0)} stemmen in {s.groups.length} groepen. Na {s.rounds} beurten wordt gestemd. Groepen die voor leunen stemmen voor, tegen leunende groepen stemmen tegen, onbesliste groepen onthouden zich.</li>
        <li>Elke kaart heeft twee helften. <b>In de zaal</b> spreek je openlijk: veilig, en een argument dat het belang van een groep raakt werkt dubbel.</li>
        <li><b>In de wandelgang</b> regel je het achter de schermen: vaak sterker, maar elke keer +1 Schandaal. Vanaf 2 Schandaal ontmaskert {foe} je aan het eind van elke beurt: de groepen die om Traditie of Eer geven verliezen dan 1 per 2 Schandaal. Een onthulling kun je niet verijdelen. Bij 3 en 5 Schandaal gaan er bovendien meteen geruchten rond (−1 bij die groepen). De Ridders kan het niet schelen.</li>
        <li>Bouw elke beurt een toespraak op: Opening, Argument, Slot. Het slot geeft applaus bij elke groep die je die beurt in de zaal toesprak.</li>
        <li>Een toezegging op een groep vangt de aanvallen van {foe} op die groep op. Een interruptie verijdelt één van zijn plannen.</li>
        {s.sc.id === "senaat" && <li>De achterbank stemt met de winnaar: na elke beurt schuift ze 1 op richting de kant die op dat moment de meeste stemmen heeft.</li>}
      </ul>
    </details>
  );
}

function Log({ s }: { s: State }) {
  const lines = s.log.slice(-14);
  return (
    <section className="rounded-2xl bg-panel p-4 shadow-soft" aria-live="polite">
      <h2 className="font-display text-base font-bold">Verslag</h2>
      <ul className="mt-2 space-y-1 text-sm">
        {lines.map((l, i) => (
          <li key={s.log.length - lines.length + i} className={`rounded-lg px-2 py-1 ${l.tone === "good" ? "bg-sage" : l.tone === "bad" ? "bg-peach" : "bg-bg"}`}>{l.text}</li>
        ))}
      </ul>
    </section>
  );
}

function Prep({ s, dispatch }: { s: State; dispatch: (a: Action) => void }) {
  return (
    <section className="rounded-2xl bg-panel p-4 shadow-soft">
      <h2 className="font-display text-xl font-bold">Voorbereiding</h2>
      <p className="text-sm text-mute">Bekijk de zaal hieronder en kies {prepNeeded(s)} kaarten om aan je stapel van {s.deck.length} toe te voegen. Welke belangen wil je raken?</p>
      <div className="mt-3 flex items-start gap-3 overflow-x-auto px-1 pb-3 pt-3">
        {s.prepOffer.map((id) => {
          const on = s.prepPicked.includes(id);
          return (
            <button key={id} onClick={() => dispatch({ type: "PREP_PICK", id })} aria-pressed={on}
              className={`w-[190px] shrink-0 rounded-2xl text-left ${on ? "outline outline-4 outline-ink" : ""}`}>
              <CardFace c={CARDS[id]} s={null} selected={null} />
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button className="btn" disabled={s.prepPicked.length !== prepNeeded(s)} style={{ opacity: s.prepPicked.length === prepNeeded(s) ? 1 : 0.5 }}
          onClick={() => dispatch({ type: "BEGIN" })}>Open de zitting</button>
        <span className="text-sm text-mute">{s.prepPicked.length}/{prepNeeded(s)} gekozen</span>
      </div>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer font-bold">Je stapel ({s.deck.length} kaarten)</summary>
        <ul className="mt-2 flex flex-wrap gap-1">{s.deck.map((id, i) => <li key={i}><Tag>{CARDS[id].name}</Tag></li>)}</ul>
      </details>
    </section>
  );
}

function EndPanel({ s, children }: { s: State; children?: React.ReactNode }) {
  const r = s.result!;
  const foe = s.sc.foe;
  const senate = s.sc.id === "senaat";
  return (
    <section className={`rounded-2xl p-5 shadow-soft ${r.won ? "bg-sage" : "bg-peach"}`}>
      <h2 className="font-display text-2xl font-bold">{r.won ? s.sc.winText : s.sc.loseText}</h2>
      <p className="mt-1">{r.you} {s.sc.yes.toLowerCase()}, {r.cato} {s.sc.no.toLowerCase()}. Schandaal aan het eind: {s.scandal}.</p>
      <p className="mt-1 text-sm">{r.won
        ? (s.scandal >= 3 ? "Gewonnen, maar half Rome weet hoe. Dat Schandaal zou in een hele run je volgende stap duurder maken."
          : s.sc.winNote ?? (senate ? "Een schone overwinning: de veteranen krijgen hun land en je naam groeit." : "Het forum spreekt over je. Je faam groeit."))
        : s.sc.loseNote ?? (senate ? `${cap(foe)} heeft de zaal gehouden. Probeer andere kaarten in de voorbereiding, of richt je eerder op de groepen die twijfelen.`
          : "Publius gaat in ballingschap. Maar je hebt geleerd hoe een zaal werkt: je welsprekendheid groeit.")}</p>
      {lessons(s).length > 0 && (
        <div className="mt-3 rounded-xl bg-panel/70 p-3 text-sm">
          <b>{r.won ? "Wat werkte" : "Waarom het misging"}</b>
          <ul className="mt-1 list-disc pl-5">{lessons(s).map((l, i) => <li key={i}>{l}</li>)}</ul>
        </div>
      )}
      <div className="mt-3 flex flex-wrap gap-2">{children}</div>
    </section>
  );
}

const cap = (t: string) => t[0].toUpperCase() + t.slice(1);

// Tips voor de oefenzitting: steeds de eerstvolgende die van toepassing is.
function coachTip(s: State, sel: Sel, selCard: Card | null, need: string | null, seen: Set<string>): { id: string; text: string } | null {
  if (s.phase !== "play") return null;
  const foe = s.sc.foe;
  const tips: [string, boolean, string][] = [
    ["target-intent", need === "intent", `Klik nu op een plan van ${foe} (in het rode vak) om het te verijdelen.`],
    ["target-match", need === "group" && sel?.mode === "zaal" && !!selCard?.appeal,
      `Kies een groep. Groepen met belang ${selCard?.appeal ? INTEREST_LABEL[selCard.appeal] : ""} hebben een groene rand: daar telt je argument dubbel.`],
    ["target", need === "group", "Klik op de groep die je wilt overtuigen, in de zaal of op hun kaart. Kijk naar de meter: links is tegen, rechts is voor."],
    ["start", s.round === 1 && s.speech === 0 && s.ap === 3,
      `Welkom in de zaal. Bovenaan zie je de stand: groepen die voor je leunen stemmen voor, de rest tegen of blanco. Begin met een kaart met het label Opening: klik op de bovenkant ("In de zaal") van die kaart.`],
    ["arg", s.speech === 1, "Je toespraak is geopend. Speel nu een Argument. Zoek een groep met hetzelfde belang als de kaart (de gekleurde labels): dan telt het dubbel."],
    ["slot", s.speech === 2, "Sluit af met een Slot (Peroratio). Dan krijg je applaus: +1 bij elke groep die je deze beurt hebt toegesproken."],
    ["intents", s.round === 1 && s.ap <= 2, `In het rode vak staat wat ${foe} aan het eind van deze beurt doet. Op de groepskaarten zie je wie hij aanvalt. Met een Interruptie verijdel je één plan.`],
    ["end", s.ap === 0 || !s.hand.length, `Je Auctoritas is op. Klik op "Beurt beëindigen": dan voert ${foe} zijn plannen uit en begint een nieuwe beurt.`],
    ["risico", !s.zaalOnly && s.round === 1 && s.played >= 1 && s.scandal === 0 && s.hand.some((h) => CARDS[h.id].gang.scandal),
      "Let op: de onderste helft ('In de wandelgang') is sterk maar geeft Schandaal, zichtbaar als rode chip op de kaart. Bij 2 Schandaal ontmaskert je tegenstander je elke beurt, en dat kost je stemmen. Het Reinigingsoffer haalt Schandaal weer weg."],
    ["gang", s.round === 2 && !s.zaalOnly, "Nieuw: de onderste helft van een kaart is de wandelgang. Achter de schermen is vaak sterker, maar je krijgt Schandaal. Vanaf 2 Schandaal ontmaskert je tegenstander je elke beurt, en dat kun je niet verijdelen."],
    ["last", s.round === s.rounds, "Laatste beurt: daarna stemt de jury. Zorg dat de meeste stemmen aan jouw kant staan."],
  ];
  for (const [id, cond, text] of tips) if (cond && !(seen.has(id) && ["start", "intents", "gang", "last", "risico"].includes(id))) return { id, text };
  return null;
}

export function Session({ s, dispatch, hints, end, title, demo }: {
  demo?: boolean;
  s: State; dispatch: (a: Action) => void; hints?: boolean; end?: React.ReactNode; title?: string;
}) {
  const [sel, setSel] = useState<Sel>(null);
  const [seen] = useState(() => new Set<string>());
  useEffect(() => { if (sel && !s.hand.some((c) => c.uid === sel.uid)) setSel(null); }, [s, sel]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setSel(null); };
    addEventListener("keydown", k); return () => removeEventListener("keydown", k);
  }, []);

  // De beurt van de tegenstander naspelen zodra er een nieuwe is (niet bij het openen van een opgeslagen spel)
  const [shown, setShown] = useState(() => s.foeTurn?.round ?? 0);
  const [beat, setBeat] = useState<Beat | null>(null);
  const stage = React.useRef<HTMLDivElement>(null);
  const narrating = !!s.foeTurn && s.foeTurn.round !== shown;
  // Demo: je leraar speelt, jij kijkt. Elke klik is één zet, met uitleg.
  const [why, setWhy] = useState<string | null>(null);
  const coachAuto = () => {
    // Speel de hele zitting automatisch uit (voor wie het al kent)
    let st = s;
    for (let i = 0; i < 60 && st.phase === "play"; i++) { const m = coachMove(st); const act: Action = m ? m.action : { type: "END_TURN" }; dispatch(act); st = reduce(st, act); }
  };
  // Testen: ?autoplay=final speelt tot de laatste beurt (peiling in woorden), ?autoplay=end speelt alles uit (de stemming)
  const autoDone = useRef(false);
  useEffect(() => {
    const m = typeof location !== "undefined" ? /[?&]autoplay=(final|end)/.exec(location.search) : null;
    if (!m || autoDone.current || s.phase !== "play") return;
    autoDone.current = true;
    let st = s;
    for (let i = 0; i < 80 && st.phase === "play" && !(m[1] === "final" && st.round === st.rounds); i++) { const mv = coachMove(st); const act: Action = mv ? mv.action : { type: "END_TURN" }; dispatch(act); st = reduce(st, act); }
  }, [s.phase]);
  const coachStep = () => {
    const m = coachMove(s);
    if (m) { setWhy(m.why); dispatch(m.action); } else { setWhy(coachEndWhy(s)); dispatch({ type: "END_TURN" }); }
  };
  useEffect(() => {
    if (narrating) stage.current?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  }, [narrating]);
  const [said, setSaid] = useState<{ key: number; text: string; whisper: boolean } | null>(null);
  useEffect(() => { if (!said) return; const t = setTimeout(() => setSaid(null), 2600); return () => clearTimeout(t); }, [said]);
  const speak = (uid: number, mode: "zaal" | "gang", group: string | null) => {
    const c = CARDS[s.hand.find((h) => h.uid === uid)?.id ?? ""]; if (!c) return;
    setSaid({ key: s.nextUid + s.played, ...speechFor(c, mode, group, s.nextUid + s.played) });
  };
  const doneNarrating = () => { setShown(s.foeTurn?.round ?? 0); setBeat(null); };
  const fx = useFx(s, narrating);
  // De stemming als telling (niet opnieuw bij een opgeslagen spel dat al klaar is)
  const [revealed, setRevealed] = useState(() => s.phase === "end");
  useEffect(() => { if (s.phase !== "end") setRevealed(false); }, [s.phase]);
  const revealing = s.phase === "end" && !narrating && !revealed;
  // Muziek: de zaal (of het Forum bij een proces), de telling, en daarna een zege- of klaaglied
  useMuziek(revealing ? "stemming" : s.phase === "end" ? null : s.sc.venue === "forum" ? "proces" : "senaat");
  useEffect(() => {
    const t = s.rounds > 1 ? (s.round - 1) / (s.rounds - 1) : 1;
    spanning(s.phase === "prep" ? 0 : Math.min(1, t * 0.75 + s.scandal * 0.08));
  }, [s.phase, s.round, s.rounds, s.scandal]);
  const onthul = () => { setRevealed(true); if (s.result) slot(s.result.won); };
  // Nieuw getrokken kaarten worden gedeeld; onthoud welke al op tafel lagen
  const dealt = React.useRef(new Set<number>());
  const dealIdx = new Map<number, number>();
  { let k = 0; for (const h of s.hand) if (!dealt.current.has(h.uid)) dealIdx.set(h.uid, k++); }
  useEffect(() => { if (!narrating) for (const h of s.hand) dealt.current.add(h.uid); }, [s.hand, narrating]);
  const fly = (uid: number, mode: "zaal" | "gang", to: Element | null) => {
    const c = CARDS[s.hand.find((h) => h.uid === uid)?.id ?? ""];
    if (c) flyCard(document.querySelector(`[data-uid="${uid}"]`), to, mode === "zaal" ? c.name : c.gangName, mode);
  };
  const visible = (sel: string) => Array.from(document.querySelectorAll(sel)).find((e) => (e as HTMLElement).offsetParent !== null) ?? null;

  const selCard = useMemo(() => (sel ? CARDS[s.hand.find((c) => c.uid === sel.uid)?.id ?? ""] ?? null : null), [sel, s.hand]);
  const need = selCard && sel ? needsTarget(selCard, sel.mode) : null;
  // In de laatste beurt van een echte zitting en tijdens de stemming blijft alleen de richting per groep zichtbaar
  const hideStand = !hints && !demo && s.rounds > 1 && ((s.phase === "play" && s.round === s.rounds) || (s.phase === "end" && !revealed));
  const tip = hints ? coachTip(s, sel, selCard, need, seen) : null;
  useEffect(() => { if (tip) seen.add(tip.id); }, [tip, seen]);

  const pickMode = (uid: number, mode: "zaal" | "gang") => {
    const c = CARDS[s.hand.find((h) => h.uid === uid)!.id];
    if (sel && sel.uid === uid && sel.mode === mode) { setSel(null); return; }
    if (!needsTarget(c, mode)) { if (!canPlay(s, c, mode)) fly(uid, mode, stage.current); speak(uid, mode, null); dispatch({ type: "PLAY", uid, mode }); setSel(null); return; }
    setSel({ uid, mode });
  };
  const pickGroup = (id: GroupId) => { if (!sel) return; fly(sel.uid, sel.mode, document.querySelector(`[data-group="${id}"]`)); speak(sel.uid, sel.mode, s.groups.find((x) => x.id === id)?.name.toLowerCase() ?? null); dispatch({ type: "PLAY", uid: sel.uid, mode: sel.mode, target: id }); setSel(null); };
  const pickIntent = (i: number) => { if (!sel) return; fly(sel.uid, sel.mode, visible(`[data-intent="${i}"]`)); dispatch({ type: "PLAY", uid: sel.uid, mode: sel.mode, intent: i }); setSel(null); };

  const prompt = !tip && sel && selCard
    ? need === "group" ? `Kies een groep voor "${sel.mode === "zaal" ? selCard.name : selCard.gangName}". Esc om te annuleren.`
      : `Kies een plan van ${s.sc.foe} om te verijdelen. Esc om te annuleren.`
    : null;

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold">{title ?? s.sc.title}</h1>
          <p className="text-mute">{s.sc.place}</p>
        </div>
        <Clock s={s} />
      </header>

      <div ref={stage} className="mt-4 scroll-mt-2">
        <Curia3D s={s} pickable={need === "group" && !narrating} onPick={(id) => pickGroup(id)} beat={narrating ? beat : null} narrated>
          {narrating ? <FoeTurn key={s.foeTurn!.round} s={s} onBeat={setBeat} onDone={doneNarrating} />
            : revealing ? <VoteReveal s={s} onDone={onthul} />
            : <>{fx.moment ? <MomentBanner key={fx.moment.key} m={fx.moment} /> : null}{said && !fx.moment ? <SpeechBubble said={said} /> : null}</>}
        </Curia3D>
      </div>
      {!(s.phase === "end" && !revealed) && <div className="mt-4 rounded-2xl bg-panel p-4 shadow-soft"><TallyBar s={s} secret={!hints && !demo && s.phase === "play" && s.round === s.rounds && s.rounds > 1} />{s.relics.length > 0 && <p className="mt-3 flex flex-wrap gap-1 text-xs" aria-label="Relics">{s.relics.map((r) => <span key={r} title={RELICS[r]?.text} className="rounded-full bg-butter px-2 py-0.5 font-bold">{relicName(r)}</span>)}</p>}</div>}

      {tip && (
        <div className="sticky top-2 z-10 mt-4 flex gap-3 rounded-2xl border-2 border-ink bg-butter p-3 shadow-lift" role="status">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-ink font-display font-bold text-bg">i</span>
          <p className="text-sm font-semibold">{tip.text}</p>
        </div>
      )}

      {s.phase === "prep" && <div className="mt-4"><Prep s={s} dispatch={dispatch} /></div>}
      <ScandalEdge scandal={s.phase === "play" ? s.scandal : 0} flash={fx.flash} />
      {s.phase === "end" && revealed && <div className="mt-4"><EndPanel s={s}>{end}</EndPanel></div>}

      <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_300px]">
        <div className="grid gap-4">
          {s.phase === "play" && <div className="lg:hidden"><CatoPanel s={s} pickIntent={need === "intent" ? pickIntent : undefined} /></div>}
          <section aria-label="De zaal">
            {prompt && <p className="mb-2 rounded-xl bg-butter px-3 py-2 text-sm font-bold" role="status">{prompt}</p>}
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {s.groups.map((g) => (
                <GroupCard key={g.id} hide={hideStand} s={s} g={g} fx={fx.groups[g.id]} sel={sel?.mode === "zaal" ? selCard : null} selMode={sel?.mode ?? null}
                  onPick={need === "group" ? () => pickGroup(g.id) : undefined} />
              ))}
            </div>
          </section>

          {s.phase === "play" && (
            <section className="rounded-2xl bg-panel p-4 shadow-soft">
              <Stats s={s} />
              {demo && (
                <div className="mt-3 rounded-2xl bg-butter p-3">
                  <div className="text-xs font-bold uppercase tracking-wide text-mute">Je leraar speelt, jij kijkt</div>
                  <p className="mt-1 text-sm">{why ?? "Je leraar neemt je mee de zitting in. Hij speelt zijn kaarten één voor één en legt uit wat hij doet. Klik op 'Volgende zet'."}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button className="btn" autoFocus disabled={narrating} onClick={coachStep}>Volgende zet</button>
                    <button className="btn-ghost" disabled={narrating} onClick={coachAuto}>Speel automatisch uit</button>
                  </div>
                </div>
              )}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex gap-2 text-sm text-mute">
                  <span>Trekstapel {s.draw.length}</span>·<span>Aflegstapel {s.discard.length}</span>
                </div>
                {!demo && <button className={`btn ${s.round === s.rounds ? "fx-last bg-down" : ""}`} onClick={() => { setSel(null); dispatch({ type: "END_TURN" }); }}>
                  {s.round === s.rounds ? "Laat stemmen" : "Beurt beëindigen"}
                </button>}
              </div>
              <div className="mt-3 flex gap-3 overflow-x-auto pb-3 pt-2 sm:grid sm:grid-cols-3 sm:overflow-visible md:grid-cols-5">
                {s.hand.map((h) => (
                  <div key={h.uid} data-uid={h.uid} className={`grid shrink-0 sm:shrink ${dealIdx.has(h.uid) && !narrating ? "fx-deal" : ""}`} style={{ animationDelay: `${(dealIdx.get(h.uid) ?? 0) * 90}ms` }}>
                    <CardFace c={CARDS[h.id]} s={s} selected={sel?.uid === h.uid ? sel.mode : null}
                      onPick={demo ? undefined : (m) => pickMode(h.uid, m)} />
                  </div>
                ))}
                {!s.hand.length && <p className="text-sm text-mute">Je hand is leeg. Beëindig je beurt.</p>}
              </div>
            </section>
          )}
        </div>

        <aside className="grid content-start gap-4">
          {s.phase === "play" && <div className="hidden lg:block"><CatoPanel s={s} pickIntent={need === "intent" ? pickIntent : undefined} /></div>}
          <Log s={s} />
          <Help s={s} />
        </aside>
      </div>
    </div>
  );
}

export { groupOf, Tag, CardFace };
