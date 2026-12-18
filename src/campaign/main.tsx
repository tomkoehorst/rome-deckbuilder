import React from "react";
import { createRoot } from "react-dom/client";
import Campaign, { type Saved } from "./Campaign";

type Hot = { snapshot(fn: () => unknown): void; ready(fn: (d: unknown) => void): void; data?: unknown };
const hot = (window as unknown as { claude?: { hot?: Hot } }).claude?.hot;

let latest: Saved | null = null;
hot?.snapshot(() => ({ state: latest }));
const onState = (s: Saved) => { latest = s; };

function start(data: unknown) {
  const init = (data as { state?: Saved | null } | undefined)?.state ?? null;
  const el = document.getElementById("root")!;
  el.textContent = "";
  createRoot(el).render(<Campaign initial={init} onState={onState} />);
}

if (hot?.ready) hot.ready(start);
else start(hot?.data ?? {});
