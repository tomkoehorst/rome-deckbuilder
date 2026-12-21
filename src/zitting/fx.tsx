// Effecten tijdens het kaartspel: kaarten die naar een groep vliegen, groepen die reageren,
// momenten als applaus en geruchten, en de stemming als telling. Alleen weergave: de regels blijven in logic.ts.
import React, { useEffect, useRef, useState } from "react";
import { tally, type Card, type State } from "./logic";
import { effect } from "../audio/muziek";

export const reducedMotion = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const cap = (t: string) => t[0].toUpperCase() + t.slice(1);

/** Laat een kaart van de hand naar een doel vliegen (een groep, een plan, of de zaal). */
export function flyCard(from: Element | null, to: Element | null, label: string, tone: "zaal" | "gang") {
  effect(tone === "gang" ? "kaartGang" : "kaartZaal");   // geluid ook bij verminderde beweging
  if (!from || reducedMotion()) return;
  const a = from.getBoundingClientRect();
  let b = to?.getBoundingClientRect();
  if (!b || b.bottom < 0 || b.top > innerHeight) b = new DOMRect(innerWidth / 2 - 60, 80, 120, 60);
  const el = document.createElement("div");
  el.className = `fx-fly ${tone === "gang" ? "fx-fly-gang" : ""}`;
  el.textContent = label;
  document.body.appendChild(el);
  const w = 150, h = 70;
  const sx = a.left + a.width / 2 - w / 2, sy = a.top + a.height / 2 - h / 2;
  const ex = b.left + b.width / 2 - w / 2, ey = b.top + b.height / 2 - h / 2;
  const mx = (sx + ex) / 2 + (ex > sx ? -60 : 60), my = Math.min(sy, ey) - 90;
  const anim = el.animate([
    { transform: `translate(${sx}px, ${sy}px) scale(1) rotate(0deg)`, opacity: 1 },
    { transform: `translate(${mx}px, ${my}px) scale(1.12) rotate(${ex > sx ? 8 : -8}deg)`, opacity: 1, offset: 0.45 },
    { transform: `translate(${ex}px, ${ey}px) scale(.55) rotate(0deg)`, opacity: 0.9, offset: 0.9 },
    { transform: `translate(${ex}px, ${ey}px) scale(.3)`, opacity: 0 },
  ], { duration: 620, easing: "cubic-bezier(.3,.7,.4,1)" });
  anim.onfinish = () => el.remove();
}

export type GroupFx = { key: number; d: number; match: boolean; absorbed: boolean };
export type Moment = { key: number; kind: "applaus" | "gerucht" | "meerderheid" | "kwijt" | "laatste" | "verijdeld"; title: string; text: string };

/** Vergelijkt elke nieuwe toestand met de vorige en maakt daar effecten van. */
export function useFx(s: State, narrating: boolean) {
  const prev = useRef<State | null>(null);
  const seq = useRef(1);
  const [groups, setGroups] = useState<Record<string, GroupFx>>({});
  const [moment, setMoment] = useState<Moment | null>(null);
  const [flash, setFlash] = useState(0);         // schandaal-flits over het scherm
  const lastShown = useRef(0);

  useEffect(() => {
    const p = prev.current; prev.current = s;
    if (!p || p.sc.id !== s.sc.id || p.seed !== s.seed) return;
    const roundChanged = p.round !== s.round || p.phase !== s.phase;
    if (roundChanged) return; // de beurt van de tegenstander heeft een eigen verteller
    // reduce() houdt de laatste 60 regels van de vorige toestand en voegt daarna nieuwe toe
    const newLines = s.log.slice(Math.min(60, p.log.length));
    const txt = newLines.map((l) => l.text);
    const g: Record<string, GroupFx> = {};
    for (const grp of s.groups) {
      const o = p.groups.find((x) => x.id === grp.id)!;
      const d = grp.lean - o.lean;
      if (d || grp.pledge !== o.pledge) g[grp.id] = { key: seq.current++, d, match: txt.some((t) => t.includes("raakt hun belang") && t.includes(grp.name)), absorbed: grp.pledge > o.pledge };
    }
    if (Object.keys(g).length) setGroups((x) => ({ ...x, ...g }));
    // geluid per groep: een dubbele treffer, een toezegging, of een stap op of neer (kleine vertraging zodat ze niet over elkaar vallen)
    Object.values(g).forEach((x, i) => setTimeout(() => effect(x.match && x.d > 0 ? "raak" : x.absorbed && x.d === 0 ? "toezegging" : x.d > 0 ? "groepOp" : "groepNeer"), 380 + i * 140));
    if (s.scandal > p.scandal) { setFlash(seq.current++); effect("schandaal"); }
    const say = (m: Omit<Moment, "key">) => { setMoment({ ...m, key: seq.current++ }); setTimeout(() => effect(m.kind), 250); };
    const before = tally(p.groups), now = tally(s.groups);
    if (txt.some((t) => t.startsWith("Er gaan geruchten"))) say({ kind: "gerucht", title: "Er wordt gefluisterd…", text: "Geruchten over je wandelgang gaan door de zaal. Traditie en Eer keren zich af." });
    else if (txt.some((t) => t.startsWith("Applaus"))) say({ kind: "applaus", title: "Applaus!", text: "Je toespraak is af. Elke groep die je toesprak schuift een stap naar je toe." });
    else if (now.you > now.cato && before.you <= before.cato) say({ kind: "meerderheid", title: "Je hebt de meerderheid!", text: `${now.you} tegen ${now.cato}. Nu vasthouden tot de stemming.` });
    else if (now.you <= now.cato && before.you > before.cato) say({ kind: "kwijt", title: "Meerderheid kwijt", text: `${now.you} tegen ${now.cato}.` });
    else if (s.intents.filter((i) => i.cancelled).length > p.intents.filter((i) => i.cancelled).length) say({ kind: "verijdeld", title: "Verijdeld!", text: `${cap(s.sc.foe)} kan zijn plan vergeten.` });
  }, [s]);

  // De laatste beurt voelbaar maken, zodra de verteller klaar is
  useEffect(() => {
    if (!narrating && s.phase === "play" && s.round === s.rounds && s.round > 1 && lastShown.current !== s.seed) {
      lastShown.current = s.seed;
      effect("laatste");
      setMoment({ key: seq.current++, kind: "laatste", title: "Laatste beurt", text: "Hierna wordt er gestemd. Alles wat je nog hebt, moet nu op tafel." });
    }
  }, [narrating, s.round, s.phase, s.rounds, s.seed]);

  useEffect(() => {
    if (!moment) return;
    const t = setTimeout(() => setMoment(null), moment.kind === "laatste" ? 2600 : 1900);
    return () => clearTimeout(t);
  }, [moment]);

  return { groups, moment, flash };
}

const MOMENT_TONE: Record<Moment["kind"], string> = {
  applaus: "bg-butter", gerucht: "bg-coral", meerderheid: "bg-sage", kwijt: "bg-peach", laatste: "bg-lav", verijdeld: "bg-sage",
};

export function MomentBanner({ m }: { m: Moment }) {
  return (
    <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center" aria-live="polite">
      {m.kind === "applaus" && <Laurels />}
      <div key={m.key} className={`fx-moment rounded-3xl px-7 py-4 text-center shadow-lift ${MOMENT_TONE[m.kind]}`}>
        <div className="font-display text-3xl font-bold leading-tight">{m.title}</div>
        <div className="mt-1 max-w-sm text-sm font-semibold">{m.text}</div>
      </div>
    </div>
  );
}

// Rozenblaadjes en lauwerblaadjes die neerdwarrelen bij applaus
function Laurels() {
  const leaves = Array.from({ length: 22 }, (_, i) => i);
  return (
    <div className="absolute inset-0 overflow-hidden">
      {leaves.map((i) => (
        <span key={i} className="fx-leaf" style={{
          left: `${(i * 37) % 100}%`, animationDelay: `${(i % 7) * 90}ms`, animationDuration: `${1500 + (i % 5) * 180}ms`,
          background: i % 3 ? "#9CCBB3" : "#E9A9A0", transform: `rotate(${i * 29}deg)`,
        }} />
      ))}
    </div>
  );
}

/** Een rode rand die oplicht bij nieuw schandaal en blijft gloeien naarmate het schandaal groeit. */
export function ScandalEdge({ scandal, flash }: { scandal: number; flash: number }) {
  const glow = Math.min(1, scandal / 5);
  return (
    <>
      {glow > 0 && <div className="pointer-events-none fixed inset-0 z-30 fx-edge" style={{ opacity: 0.25 + glow * 0.45 }} aria-hidden="true" />}
      {flash > 0 && <div key={flash} className="pointer-events-none fixed inset-0 z-30 fx-edge fx-edge-flash" aria-hidden="true" />}
    </>
  );
}

/** De stemming als scène: tromgeroffel, groep voor groep (de duidelijkste eerst, de twijfelaars laatst), een stilte voor de laatste groep, dan de zaal en de uitslag. */
export function VoteReveal({ s, onDone }: { s: State; onDone: () => void }) {
  const order = [...s.groups].sort((a, b) => Math.abs(b.lean) - Math.abs(a.lean) || b.votes - a.votes);
  const L = order.length;
  // n: 0 = trommels, 1..L = groepen geteld, L+1 = stilte met zaal, L+2 = uitslag
  const [n, setN] = useState(0);
  const calm = reducedMotion();
  useEffect(() => {
    if (n === 0) effect("tromgeroffel");
    else if (n >= 1 && n <= L) { const gr = order[n - 1]; effect(gr.lean > 0 ? "telJa" : gr.lean < 0 ? "telNee" : "telNeutraal"); if (n === L - 1) effect("hartslag"); }
    else if (n === L + 1) effect("hartslag");
    else if (n === L + 2) effect(s.result!.won ? "uitslagJa" : "uitslagNee");
    if (n >= L + 2) return;
    // elke stap duurt langer naarmate de beslissing dichterbij komt
    const base = calm ? 500 : 1400;
    const wait = n === 0 ? (calm ? 700 : 2600) : n === L - 1 ? base * 1.7 : n === L ? base * 2.15 : n === L + 1 ? base * 1.6 : base;
    const t = setTimeout(() => setN(n + 1), wait);
    return () => clearTimeout(t);
  }, [n]);
  const counted = order.slice(0, Math.min(n, L));
  const yes = counted.filter((g) => g.lean > 0).reduce((a, g) => a + g.votes, 0);
  const no = counted.filter((g) => g.lean < 0).reduce((a, g) => a + g.votes, 0);
  const total = order.reduce((a, g) => a + g.votes, 0);
  const done = n >= L + 2;
  const r = s.result!;
  const last = counted[counted.length - 1];
  const next = order[n];
  const tense = n >= L - 1 && !done;
  const crowd = r.won ? "Applaus op de banken" : "Gemompel gaat door de zaal";
  return (
    <div className={`absolute inset-0 z-20 flex flex-col items-center justify-end gap-2 p-3 transition-colors duration-700 sm:p-5 ${tense ? "bg-gradient-to-t from-black/75 via-black/40 to-black/20" : "bg-gradient-to-t from-black/60 via-black/20 to-transparent"}`} role="dialog" aria-label="De stemming">
      <button className="absolute right-2 top-2 rounded-full bg-panel/95 px-3 py-1.5 text-xs font-bold shadow-soft sm:right-4 sm:top-4" onClick={onDone}>Overslaan</button>
      {n === 0 && <div key="roll" className="fx-moment rounded-2xl bg-panel/95 px-6 py-3 text-center shadow-lift"><div className="font-display text-2xl font-bold">De stemming begint…</div><div className="text-sm text-mute">Het wordt stil in de zaal.</div></div>}
      {last && n <= L && (
        <div key={last.id} className={`fx-moment rounded-2xl px-5 py-2 text-center shadow-lift ${last.lean > 0 ? "bg-sage" : last.lean < 0 ? "bg-coral" : "bg-stone"}`}>
          <div className="font-display text-xl font-bold">{last.name}</div>
          <div className="text-sm font-bold">{last.votes} stemmen · {last.lean > 0 ? s.sc.yes : last.lean < 0 ? s.sc.no : "onthouden zich"}</div>
        </div>
      )}
      {n >= 1 && n < L && tense && next && <div className="rounded-full bg-black/60 px-4 py-1.5 text-sm font-bold text-white">Nog te tellen: {order.slice(n).map((g) => g.name).join(", ")}…</div>}
      {n === L + 1 && <div key="stil" className="fx-moment rounded-2xl bg-black/65 px-6 py-3 text-center text-white shadow-lift"><div className="font-display text-xl font-bold">Alle stemmen zijn geteld.</div><div className="text-sm">De voorzitter staat op…</div></div>}
      {done && (
        <>
          <div className="rounded-full bg-black/60 px-4 py-1 text-sm font-bold text-white">{crowd}</div>
          <div className={`fx-verdict rounded-3xl px-8 py-4 text-center shadow-lift ${r.won ? "bg-sage" : "bg-coral"}`}>
            <div className="font-display text-3xl font-bold leading-tight">{r.won ? s.sc.winText : s.sc.loseText}</div>
          </div>
        </>
      )}
      <div className="w-full max-w-xl rounded-3xl bg-panel/95 p-4 shadow-lift">
        <div className="text-xs font-bold uppercase tracking-wide text-mute">{done ? "De uitslag" : "De stemming: groep voor groep"}</div>
        <div className="relative mt-2 flex h-6 overflow-hidden rounded-full bg-stone" role="img" aria-label={`${yes} voor, ${no} tegen`}>
          <div className="bg-sage transition-all duration-700" style={{ width: `${(yes / total) * 100}%` }} />
          <div className="ml-auto bg-coral transition-all duration-700" style={{ width: `${(no / total) * 100}%` }} />
          <div className="absolute inset-y-0 left-1/2 w-0.5 bg-ink/60" />
        </div>
        <div className="mt-2 grid grid-cols-2 gap-3 text-center">
          <div className="rounded-2xl bg-sage/60 p-2"><div className="text-xs font-bold">{s.sc.yes}</div><div key={yes} className="fx-count font-display text-3xl font-bold">{yes}</div></div>
          <div className="rounded-2xl bg-coral/60 p-2"><div className="text-xs font-bold">{s.sc.no}</div><div key={no} className="fx-count font-display text-3xl font-bold">{no}</div></div>
        </div>
        <div className="mt-2 flex flex-wrap justify-center gap-1">
          {order.map((g, i) => (
            <span key={g.id} className={`rounded-full px-2 py-0.5 text-[11px] font-bold transition ${i < n ? (g.lean > 0 ? "bg-sage" : g.lean < 0 ? "bg-coral" : "bg-stone") : "bg-stone opacity-40"}`}>{g.name}</span>
          ))}
        </div>
        {done && <div className="mt-3 flex justify-end"><button className="btn" autoFocus onClick={onDone}>Verder</button></div>}
      </div>
    </div>
  );
}

/** Eén gesproken zin bij elke gespeelde kaart: de zaal hoort wat je zegt. */
export function speechFor(c: Card, mode: "zaal" | "gang", group: string | null, seed: number): { text: string; whisper: boolean } {
  const e = mode === "zaal" ? c.zaal : c.gang;
  const g = group ?? "heren";
  const pick = (a: string[]) => a[(seed + c.id.length * 7) % a.length];
  if (mode === "gang") return { whisper: true, text: pick([`Tussen ons gezegd, ${g}…`, `Een woord onder vrienden, ${g}: dit hebt u niet van mij.`, `Kom even dichterbij, ${g}. Wat ik nu zeg, blijft onder ons.`]) };
  let t: string;
  if (e.scandalDown) t = pick(["Laat de waarheid spreken: mijn naam is zuiver.", "Ik leg mijn eer in uw handen: onderzoek mij."]);
  else if (e.cancel) t = pick(["Dat plan is niet wat het lijkt, ik ken zijn bedoeling!", "Laat hem zijn plan eerst maar eens verdedigen!"]);
  else if (e.pledge || e.cashPledge || e.pledgeLeaning) t = pick([`U hebt mijn woord, ${g}: dit komt uw belang ten goede.`, `Ik beloof u, ${g}, dat ik dit niet vergeet.`]);
  else if (c.rhet === "ex") t = pick(["Hooggeachte aanwezigen, geef mij uw gehoor!", "Mannen van de raad, hoor mij aan."]);
  else if (c.rhet === "per") t = pick(["Zo besluit ik: kies voor het recht, kies voor Rome!", "Dit is mijn laatste woord: laat uw geweten spreken."]);
  else if (c.appeal === "traditie") t = pick([`Denk aan de voorouders, ${g}!`, `Wat deden onze vaderen in zo'n geval, ${g}?`]);
  else if (c.appeal === "geld") t = pick([`Denk aan uw handel, ${g}: de cijfers liegen niet.`, `Rekent u maar na, ${g}: dit loont.`]);
  else if (c.appeal === "veiligheid") t = pick([`Denk aan de rust in uw stad, ${g}!`, `Wilt u wanorde, ${g}? Ik niet.`]);
  else if (e.swayAll || e.swayAppeal) t = pick(["Burgers, ik spreek tot u allen!", "Laat niemand hier zwijgen: dit raakt ons allemaal."]);
  else t = pick([`Luister naar mij, ${g}…`, `${cap(g)}, weeg mijn woorden.`, "Een ogenblik, ik zoek de juiste woorden."]);
  return { text: t, whisper: false };
}

export function SpeechBubble({ said }: { said: { key: number; text: string; whisper: boolean } }) {
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-3 z-10 flex justify-center px-3" aria-live="polite">
      <div key={said.key} className={`fx-moment max-w-md rounded-2xl px-4 py-2 text-center shadow-lift ${said.whisper ? "bg-coral/90 italic" : "bg-panel/95"}`}>
        <span className="text-[11px] font-bold uppercase tracking-wide text-mute">{said.whisper ? "Jij fluistert" : "Jij zegt"}</span>
        <div className="font-display text-base font-bold leading-snug">«{said.text}»</div>
      </div>
    </div>
  );
}
