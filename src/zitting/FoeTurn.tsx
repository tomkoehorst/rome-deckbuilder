// De beurt van de tegenstander als korte voorstelling: hij staat op, kiest een groep, spreekt,
// en je ziet de zaal reageren. Elke stap komt uit state.foeTurn (de pure reducer legt hem vast).
import React, { useEffect, useRef, useState } from "react";
import { LEAN_MAX, tally, type FoeStep, type State } from "./logic";

const cap = (t: string) => t[0].toUpperCase() + t.slice(1);

// Wat de tegenstander zegt, per persoon en soort zet. Vrij naar hun karakter.
const QUOTES: Record<string, Partial<Record<FoeStep["kind"], string[]>>> = {
  cato: {
    speech: ["Onze voorouders hebben deze Republiek niet gebouwd met nieuwigheden.", "Ik zeg het nog eens: dit voorstel ruikt naar ambitie, niet naar plicht.", "Wie de wet buigt voor één man, buigt haar voor iedereen."],
    glare: ["Hij zegt niets. Hij kijkt alleen. Dat is erger.", "Een blik van Cato, en de zaal herinnert zich haar plicht."],
    filibuster: ["En dan nu, patres conscripti, de geschiedenis van de Lex Porcia, vanaf het begin…", "Ik ben nog niet klaar. Ik ben pas bij het jaar van mijn overgrootvader."],
    expose: ["Ik heb gezien wie er gisteravond in de wandelgang met zilver rammelde.", "Vraag hem waar zijn denarii vandaan komen."],
    cancelled: ["Hij wil spreken, maar komt er niet aan te pas."],
  },
  cicero: {
    speech: ["Quo usque tandem? Hoe lang nog laten wij ons dit welgevallen?", "Ik zal het kort houden. Dat zeg ik altijd, en ik meen het nooit.", "O tempora, o mores! De senaat ziet het, en toch zwijgt hij."],
    glare: ["Een opgetrokken wenkbrauw, een zucht naar de galerij.", "Cicero hoeft niets te zeggen; zijn zwijgen is een redevoering."],
    filibuster: ["Laat mij eerst nog drie precedenten aanhalen, en een anekdote uit Arpinum…"],
    expose: ["Ik noem geen namen. Ik beschrijf alleen wat iedereen al weet.", "Een eerlijk man heeft geen wandelgang nodig."],
    cancelled: ["Midden in zijn volzin valt de zaal stil. Het moment is weg."],
  },
  caesar: {
    speech: ["Ik vraag niets voor mezelf. Alleen voor Rome. En voor wie mij volgt.", "Mildheid is geen zwakte, vrienden. Kies de kant die vergeeft."],
    glare: ["Een glimlach naar de achterste banken. Ze weten wat hij bedoelt."],
    filibuster: ["Laat mij eerst uitleggen hoe Gallië in drie delen is verdeeld…"],
    expose: ["Iedereen heeft schulden. Maar niet iedereen betaalt ze in het donker."],
  },
  clodius: {
    speech: ["Het volk staat buiten. Hoort u ze? Ze willen een antwoord.", "Ik ben patriciër geweest, nu ben ik van het volk. En het volk is boos."],
    glare: ["Zijn mannen op de galerij tikken met hun knuppels op de reling."],
    expose: ["Zal ik het forum eens vertellen wat jij in de wandelgang doet?"],
  },
  pompeius: {
    speech: ["Ik heb de zee schoongeveegd en het oosten veroverd. Wat heeft hij gedaan?", "Mijn veteranen vergeten niet wie voor hen heeft gestemd."],
    glare: ["De Grote kijkt de zaal rond. Wie durft hem tegen te spreken?"],
    expose: ["Een generaal ziet alles. Ook wat er in de wandelgang gebeurt."],
  },
  crassus: {
    speech: ["Laten we reëel zijn: wie betaalt dit allemaal?", "Ik heb half Rome herbouwd. De andere helft staat bij mij in het krijt."],
    glare: ["Hij hoeft niets te zeggen. Hij kent ieders schulden."],
    expose: ["Ik weet precies hoeveel je hebt uitgegeven. Tot de laatste sestertius."],
  },
  catilina: {
    speech: ["Er zijn twee Romes: een rijk met een zwak hoofd, en een arm met een sterk lichaam.", "Wie niets te verliezen heeft, vreest niets. Ik vrees niets."],
    glare: ["Een donkere blik. Enkele senatoren schuiven ongemakkelijk op hun bank."],
    expose: ["Jij praat over eer? Ik heb je in de wandelgang gezien."],
  },
};
const GENERIC: Record<FoeStep["kind"], string[]> = {
  speech: ["Denk aan de mos maiorum, aan wat onze vaders ons leerden.", "Dit voorstel is gevaarlijk voor de Republiek."],
  glare: ["Een strenge blik gaat door de rijen."],
  filibuster: ["Hij blijft praten, en praten. De zon schuift verder."],
  expose: ["Hij onthult wat je in de wandelgang hebt gedaan."],
  cancelled: ["Je was hem voor. Zijn plan valt in het water."],
  backbench: ["De achterbank kijkt wie wint, en schuift mee."],
};

function quote(foe: string, step: FoeStep, n: number): string {
  const list = QUOTES[foe.toLowerCase()]?.[step.kind] ?? GENERIC[step.kind];
  return list[n % list.length];
}

const HEAD: Record<FoeStep["kind"], string> = {
  speech: "staat op en spreekt", glare: "kijkt de zaal rond", filibuster: "houdt het woord", expose: "onthult je praktijken",
  cancelled: "wordt onderbroken", backbench: "", 
};

function Meter({ before, after, go }: { before: number; after: number; go: boolean }) {
  const lean = go ? after : before;
  const pips = [];
  for (let i = -LEAN_MAX; i <= LEAN_MAX; i++) {
    if (i === 0) { pips.push(<span key={i} className="h-3 w-[3px] rounded-sm bg-ink opacity-30" />); continue; }
    const on = (lean < 0 && i < 0 && i >= lean) || (lean > 0 && i > 0 && i <= lean);
    const changed = go && ((i <= Math.max(before, after) && i > Math.min(before, after) && i > 0) || (i >= Math.min(before, after) && i < Math.max(before, after) && i < 0));
    pips.push(<span key={i} className={`foe-pip h-3 flex-1 rounded-sm ${on ? (i > 0 ? "bg-sage" : "bg-coral") : "bg-stone"} ${changed ? "hit" : ""}`} />);
  }
  return <div className="flex items-center gap-0.5">{pips}</div>;
}

export type Beat = { key: string; step: FoeStep | null; outro: boolean };

/** Speelt de laatste beurt van de tegenstander af. `onBeat` laat de 3D-zaal meespelen. */
export function FoeTurn({ s, onBeat, onDone }: { s: State; onBeat: (b: Beat) => void; onDone: () => void }) {
  const ft = s.foeTurn!;
  const reduced = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const STEP = reduced ? 3200 : 2900, INTRO = 1500;
  const steps = ft.steps;
  // -1 = intro, 0..n-1 = stappen, n = samenvatting
  const [i, setI] = useState(-1);
  const [go, setGo] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const step = i >= 0 && i < steps.length ? steps[i] : null;
  const ended = s.phase === "end";
  const roundName = s.sc.roundNames[ft.round - 1] ?? "";

  useEffect(() => { box.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => {
    onBeat({ key: `${ft.round}:${i}`, step, outro: i >= steps.length });
    setGo(false);
    const t1 = setTimeout(() => setGo(true), 650);
    const t2 = i < steps.length ? setTimeout(() => setI((x) => x + 1), i < 0 ? INTRO : STEP) : undefined;
    return () => { clearTimeout(t1); if (t2) clearTimeout(t2); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i]);
  const next = () => (i >= steps.length ? onDone() : setI(i + 1));
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") { e.preventDefault(); onDone(); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); next(); }
  };
  const name = (id: string) => s.groups.find((g) => g.id === id)?.name ?? id;
  const t = tally(s.groups);

  return (
    <div ref={box} tabIndex={-1} onKeyDown={onKey} role="dialog" aria-label={`De beurt van ${s.sc.foe}`}
      className="absolute inset-0 z-20 flex flex-col justify-end bg-gradient-to-t from-black/55 via-black/15 to-transparent p-2 outline-none sm:p-4">
      <div className="pointer-events-auto absolute right-2 top-2 flex gap-2 sm:right-4 sm:top-4">
        <button className="rounded-full bg-panel/95 px-3 py-1.5 text-xs font-bold shadow-soft" onClick={onDone}>Overslaan</button>
      </div>

      {i < 0 && (
        <div key="intro" className="foe-rise mx-auto mb-6 max-w-lg rounded-3xl bg-panel/95 px-6 py-4 text-center shadow-lift">
          <div className="text-xs font-bold uppercase tracking-wide text-mute">{roundName} loopt ten einde</div>
          <div className="font-display text-2xl font-bold">{s.sc.foeFull}</div>
          <div className="text-sm">neemt het woord. {steps.length ? `${steps.filter((x) => x.kind !== "cancelled" && x.kind !== "backbench").length} zet${steps.length === 1 ? "" : "ten"}.` : ""}</div>
        </div>
      )}

      {step && (
        <div key={`${ft.round}-${i}`} className="grid items-end gap-2 sm:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] sm:gap-3">
          <div className={`foe-in relative rounded-3xl p-4 shadow-lift ${step.kind === "cancelled" ? "bg-stone" : step.kind === "backbench" ? "bg-butter" : "bg-coral"}`}>
            <div className="text-xs font-bold uppercase tracking-wide opacity-75">
              {step.kind === "backbench" ? "De achterbank" : `${cap(s.sc.foe)} ${HEAD[step.kind]}`}
            </div>
            <div className={`font-display text-xl font-bold leading-tight ${step.kind === "cancelled" ? "line-through opacity-60" : ""}`}>{step.title}</div>
            <p className="foe-quote mt-1 text-[15px] italic leading-snug">“{quote(s.sc.foe, step, ft.round + i)}”</p>
            <p className="mt-1 text-sm font-bold">{step.kind === "cancelled" ? "Verijdeld: dit gebeurt niet." : step.kind === "filibuster" ? "Volgende beurt heb je 1 Auctoritas minder." : step.text}</p>
            {step.kind === "cancelled" && (
              <span className="foe-stamp absolute right-4 top-3 rounded-xl border-4 border-up px-3 py-1 font-display text-lg font-bold uppercase text-up">Verijdeld</span>
            )}
            <div className="mt-3 h-1 overflow-hidden rounded-full bg-black/10">
              <div className="foe-progress h-full bg-ink/60" style={{ animationDuration: `${STEP}ms` }} />
            </div>
          </div>
          {step.hits.length > 0 && (
            <ul className="grid gap-1.5">
              {step.hits.map((h, k) => {
                const d = h.after - h.before;
                return (
                  <li key={h.group} className="foe-rise relative rounded-2xl bg-panel/95 px-3 py-2 shadow-soft" style={{ animationDelay: `${200 + k * 120}ms` }}>
                    <div className="flex items-center justify-between gap-2 text-sm font-bold">
                      <span className="truncate">{name(h.group)}</span>
                      <span className="flex items-center gap-1">
                        {h.absorbed > 0 && <span className="foe-shield rounded-full bg-powder px-2 py-0.5 text-[11px]">toezegging vangt {h.absorbed} op</span>}
                        <span className={d < 0 ? "text-down" : d > 0 ? "text-up" : "text-mute"}>{d ? (d > 0 ? `+${d}` : d) : "±0"}</span>
                      </span>
                    </div>
                    <div className="mt-1"><Meter before={h.before} after={h.after} go={go} /></div>
                    {d !== 0 && <span className={`foe-float pointer-events-none absolute -top-2 right-10 font-display text-2xl font-bold ${d < 0 ? "text-down" : "text-up"}`}>{d > 0 ? `+${d}` : d}</span>}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      {i >= steps.length && (
        <div key="outro" className="foe-rise mx-auto w-full max-w-xl rounded-3xl bg-panel/95 p-4 shadow-lift">
          <div className="text-xs font-bold uppercase tracking-wide text-mute">Na deze beurt</div>
          <div className="mt-1 flex justify-between text-sm font-bold"><span>{s.sc.yes}: {t.you}</span><span className="font-semibold text-mute">Onbeslist: {t.abstain}</span><span>{s.sc.no}: {t.cato}</span></div>
          <div className="mt-1 flex h-3 overflow-hidden rounded-full bg-stone">
            <div className="bar bg-sage" style={{ width: `${(t.you / (t.you + t.cato + t.abstain)) * 100}%` }} />
            <div className="bar" style={{ width: `${(t.abstain / (t.you + t.cato + t.abstain)) * 100}%` }} />
            <div className="bar bg-coral" style={{ width: `${(t.cato / (t.you + t.cato + t.abstain)) * 100}%` }} />
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm">{ended ? "Het is tijd om te stemmen." : `Volgende beurt: ${s.sc.roundNames[s.round - 1] ?? ""}. Je trekt nieuwe kaarten.`}</span>
            <button className="btn" autoFocus onClick={onDone}>{ended ? "Naar de stemming" : "Aan de slag"}</button>
          </div>
        </div>
      )}
    </div>
  );
}
