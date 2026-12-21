import { build } from "esbuild";
import { execSync } from "node:child_process";
import { copyFileSync, cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";

const globals = { react: "React", "react-dom/client": "ReactDOM" };
const globalPlugin = {
  name: "globals",
  setup(b) {
    b.onResolve({ filter: /^(react|react-dom\/client)$/ }, (a) => ({ path: a.path, namespace: "g" }));
    b.onLoad({ filter: /.*/, namespace: "g" }, (a) => ({ contents: `module.exports = window.${globals[a.path]};`, loader: "js" }));
  },
};
rmSync("dist-campaign", { recursive: true, force: true });
mkdirSync("dist-campaign");
const r = await build({
  entryPoints: ["src/campaign/main.tsx"], bundle: true, write: false, format: "esm", target: "es2022", minify: true, external: ["three", "three/webgpu", "three/tsl", "three/addons/*"],
  jsx: "transform", jsxFactory: "React.createElement", jsxFragment: "React.Fragment",
  plugins: [globalPlugin], legalComments: "none", charset: "utf8",
});
const js = r.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
execSync("npx tailwindcss -c tailwind.config.cjs -i src/base.css -o dist-campaign/app.css --minify", { stdio: "inherit" });
const css = readFileSync("dist-campaign/app.css", "utf8");
rmSync("dist-campaign/app.css");
writeFileSync("dist-campaign/index.html", `<!DOCTYPE html>
<html lang="nl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Cursus Honorum · Eén leven</title>
<meta name="claude:search" content="Eén leven is een korte campagne van Cursus Honorum, een Romeinse strategie-deckbuilder. Je leeft van 75 tot 49 v.Chr. op een 3D-kaart van Italië en de Middellandse Zee. Kies een afkomst, opleiding, leefstijl en partij, en klim op van quaestor tot consul. Pompeius, Crassus, Caesar, Cato, Cicero, Clodius en Catilina leven hun eigen leven. Verkiezingen, wetten en processen speel je uit in een 3D-senaatszaal of op het forum met kaarten uit je vaardigheden; als proconsul verover je provincies. Het eindigt met de crisis van 49 v.Chr. aan de Rubicon.">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700&family=Nunito:wght@400;600;700;800&display=swap">
<style>${css}</style>
<script type="importmap">${JSON.stringify({ imports: {
  three: "https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.webgpu.js",
  "three/webgpu": "https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.webgpu.js",
  "three/tsl": "https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.tsl.js",
  "three/addons/": "https://cdn.jsdelivr.net/npm/three@0.187.0/examples/jsm/",
} })}</script>
</head>
<body>
<div id="root"><p style="padding:24px;font:16px Nunito,sans-serif">Rome wordt geladen…</p></div>
<script src="https://cdnjs.cloudflare.com/ajax/libs/react/18.3.1/umd/react.production.min.js" crossorigin="anonymous"></script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/react-dom/18.3.1/umd/react-dom.production.min.js" crossorigin="anonymous"></script>
<script>window.__forumTextureBase = "assets/textures/"; window.__forumModelBase = "assets/models/";</script>
<script type="module">${js}</script>
</body>
</html>
`);
copyFileSync("public/terrain.json", "dist-campaign/terrain.json");
// gescande texturen voor het Forum (Poly Haven, CC0)
cpSync("forum/assets/textures", "dist-campaign/assets/textures", { recursive: true });
cpSync("forum/assets/models", "dist-campaign/assets/models", { recursive: true });
console.log("built", (js.length / 1024).toFixed(0), "KB js");
