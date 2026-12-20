import React, { useEffect, useRef, useState } from "react";
import type { State } from "./logic";
import { createCuria, type CuriaHandle } from "./curiaScene";
import type { Beat } from "./FoeTurn";

const GL_KEY = "cursus-honorum:webgl";
const readGl = () => { try { return localStorage.getItem(GL_KEY) === "1"; } catch { return false; } };

type Props = { s: State; pickable: boolean; onPick: (id: string) => void; beat?: Beat | null; narrated?: boolean; children?: React.ReactNode };

function Stage({ s, pickable, onPick, forceWebGL, onToggle, sound, setSound, beat, narrated, children }: Props & {
  forceWebGL: boolean; onToggle: () => void; sound: boolean; setSound: (b: boolean) => void;
}) {
  const host = useRef<HTMLDivElement>(null), overlay = useRef<HTMLDivElement>(null);
  const view = useRef<CuriaHandle | null>(null);
  const pickRef = useRef(onPick); pickRef.current = onPick;
  const [backend, setBackend] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const latest = useRef({ s, pickable, narrated }); latest.current = { s, pickable, narrated };
  useEffect(() => {
    let dead = false;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    createCuria(host.current!, overlay.current!, { onPick: (id) => pickRef.current(id), reducedMotion: reduced, forceWebGL, venue: latest.current.s.sc.venue })
      .then((v) => {
        if (dead) { v.dispose(); return; }
        view.current = v; setBackend(v.backend);
        v.update(latest.current.s, latest.current.pickable, latest.current.narrated);
      })
      .catch((e) => setErr(String(e?.message ?? e)));
    return () => { dead = true; view.current?.dispose(); view.current = null; };
  }, [forceWebGL]);
  useEffect(() => { view.current?.update(s, pickable, narrated); }, [s, pickable]);
  // Elke zet van de tegenstander speelt de 3D-zaal mee
  useEffect(() => { if (beat) view.current?.foeBeat(beat.step, beat.outro); }, [beat?.key]);
  useEffect(() => { view.current?.setSound(sound); }, [sound, backend]);
  return (
    <div className="relative overflow-hidden rounded-2xl bg-[#E9DFD0] shadow-soft">
      <div ref={host} className="h-[300px] w-full sm:h-[420px]" />
      <div ref={overlay} className="curia-overlay pointer-events-none absolute inset-0" />
      {!backend && !err && <p className="absolute inset-0 grid place-items-center text-sm text-ink">{s.sc.venue === "forum" ? "Het Forum wordt gebouwd…" : "De Curia wordt gebouwd…"}</p>}
      {err && <p className="absolute inset-0 grid place-items-center p-4 text-center text-sm text-ink">De 3D-zaal kon niet laden ({err}). Het spel werkt ook zonder.</p>}
      {children}
      <div className={`absolute bottom-2 left-2 right-2 flex flex-wrap items-center gap-2 ${children ? "hidden" : ""}`}>
        <button className="rounded-full bg-panel px-3 py-1.5 text-xs font-bold shadow-soft" onClick={() => setSound(!sound)} aria-pressed={sound}>
          {sound ? "Geluid uit" : "Geluid aan"}
        </button>
        <button className="rounded-full bg-panel px-3 py-1.5 text-xs font-bold shadow-soft" onClick={onToggle}>
          {forceWebGL ? "Probeer WebGPU" : "Zaal leeg? Gebruik WebGL"}
        </button>
        {backend && <span className="rounded-full bg-black/40 px-2 py-1 text-[11px] text-white">{backend} · slepen om rond te kijken</span>}
      </div>
    </div>
  );
}

export default function Curia3D(props: Props) {
  const [gl, setGl] = useState(readGl);
  const [sound, setSound] = useState(false);
  const toggle = () => setGl((v) => { try { localStorage.setItem(GL_KEY, v ? "0" : "1"); } catch { /* geen opslag */ } return !v; });
  return <Stage key={(gl ? "gl" : "gpu") + (props.s.sc.venue ?? "curia")} {...props} forceWebGL={gl} onToggle={toggle} sound={sound} setSound={setSound} />;
}
