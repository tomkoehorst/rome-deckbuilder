import React, { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { abonneer, claim, instellingen, zetUit, zetVolume, type Stuk } from "./muziek";

// Een scherm vraagt om een stuk zolang het open is; het laatst geopende scherm wint.
// null = dit scherm laat de keuze aan het scherm eronder.
export function useMuziek(stuk: Stuk | null) {
  const c = useRef<ReturnType<typeof claim> | null>(null);
  useEffect(() => { c.current = claim(stuk); return () => { c.current?.los(); c.current = null; }; }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { c.current?.zet(stuk); }, [stuk]);
}

const Lier = ({ uit }: { uit: boolean }) => (
  <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {/* een lier: klankkast onderaan, twee uitwaaierende armen als hoorns, een juk en snaren */}
    <path d="M8.5 19.5C6 17 3.5 13 4 8.5c.2-2 1.4-3.6 3-4" />
    <path d="M15.5 19.5C18 17 20.5 13 20 8.5c-.2-2-1.4-3.6-3-4" />
    <path d="M5 8h14" />
    <path d="M7.5 19.5c0 1.2 2 1.8 4.5 1.8s4.5-.6 4.5-1.8-2-1.6-4.5-1.6-4.5.4-4.5 1.6z" />
    <path d="M10 8v10M12 8v10M14 8v10" strokeWidth="1" />
    {uit && <path d="M3 3l18 18" strokeWidth="2.2" />}
  </svg>
);

// Knop rechtsonder: dempen en volume. Blijft klein; het paneel klapt pas open bij een klik.
export function MuziekKnop() {
  const st = useSyncExternalStore(abonneer, instellingen);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const weg = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    addEventListener("pointerdown", weg); addEventListener("keydown", esc);
    return () => { removeEventListener("pointerdown", weg); removeEventListener("keydown", esc); };
  }, [open]);
  const uit = st.uit || st.volume <= 0;
  return (
    <div ref={ref} className="fixed bottom-3 right-3 z-50 flex items-end gap-2">
      {open && (
        <div className="flex items-center gap-3 rounded-2xl border-2 border-ink bg-panel px-3 py-2 shadow-lift" role="group" aria-label="Muziek">
          <button className="rounded-lg px-2 py-1 text-sm font-bold hover:bg-stone" onClick={() => zetUit(!uit)}>
            {uit ? "Aan" : "Stil"}
          </button>
          <label className="flex items-center gap-2 text-sm font-semibold">
            <span>Volume</span>
            <input type="range" min={0} max={100} value={Math.round((st.uit ? 0 : st.volume) * 100)} className="w-28 accent-[var(--ink)]"
              onChange={(e) => { const v = +e.target.value / 100; zetVolume(v); }} aria-label="Volume van de muziek" />
          </label>
        </div>
      )}
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} title={uit ? "Muziek staat uit" : "Muziek"}
        aria-label={uit ? "Muziek (staat uit)" : "Muziek"}
        className="grid h-10 w-10 place-items-center rounded-full border-2 border-ink bg-panel text-ink shadow-soft transition hover:-translate-y-0.5">
        <Lier uit={uit} />
      </button>
    </div>
  );
}
