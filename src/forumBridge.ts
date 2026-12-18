// Typen voor de JavaScript-modules van de Forum-wandeling (forum/src), zodat de campagne ze netjes kan gebruiken.
import type * as THREE from "three/webgpu";
import { createRenderer as cr } from "../forum/src/render/index.js";
import { buildWorld as bw } from "../forum/src/world/index.js";
import { LAYOUT as LY, groundHeightAt as gh } from "../forum/src/shared/layout.js";
import { createCitizen as cc } from "../forum/src/game/player.js";
import { buildColliders as bc, resolve as rs, distanceTo as dt } from "../forum/src/game/colliders.js";
import { INFO as IN } from "../forum/src/game/buildings-info.js";

export type BuildingInfo = { name: string; nl: string; date: string; text: string[]; certainty: string; sources: string[] };
export type LayoutItem = { id: string; x: number; z: number; rot: number; w?: number; d?: number; r?: number; h: number; base?: number };
export type ForumRenderer = {
  renderer: THREE.WebGPURenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera; backend: string;
  render(dt: number): void; resize(w: number, h: number): void;
};
type Collider = unknown;

export const createRenderer = cr as (canvas: HTMLCanvasElement, opts?: { forceWebGL?: boolean; quality?: "low" | "medium" | "high"; hour?: number }) => Promise<ForumRenderer>;
export const buildWorld = bw as (scene: THREE.Scene) => { buildings: { id: string; root: THREE.Object3D }[]; update?: (dt: number, ctx?: unknown) => void };
export const LAYOUT = LY as LayoutItem[];
export const groundHeightAt = gh as (x: number, z: number) => number;
export const createCitizen = cc as (o?: { tunic?: number; toga?: number; skin?: number; hair?: number; border?: number | null }) => THREE.Group;
export const buildColliders = bc as () => Collider[];
export const resolve = rs as (cols: Collider[], x: number, z: number, r: number) => { x: number; z: number };
export const distanceTo = dt as (L: LayoutItem, x: number, z: number) => number;
export const INFO = IN as Record<string, BuildingInfo>;
