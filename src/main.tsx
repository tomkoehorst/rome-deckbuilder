import React from "react";
import { createRoot } from "react-dom/client";
import RomeDeckbuilder, { type State } from "./RomeDeckbuilder";

type Hot = { snapshot(fn: () => unknown): void; ready(fn: (d: unknown) => void): void; data?: unknown };
const hot = (window as unknown as { claude?: { hot?: Hot } }).claude?.hot;

let latest: State | null = null;
hot?.snapshot(() => ({ state: latest }));

function start(data: unknown) {
  const init = (data as { state?: State | null } | undefined)?.state ?? null;
  const el = document.getElementById("root")!;
  el.textContent = "";
  createRoot(el).render(<RomeDeckbuilder initial={init} onState={(s) => { latest = s; }} />);
}

if (hot?.ready) hot.ready(start);
else start(hot?.data ?? {});
