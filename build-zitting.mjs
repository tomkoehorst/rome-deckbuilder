import { build } from "esbuild";
import { execSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";

const globals = { react: "React", "react-dom/client": "ReactDOM" };
const globalPlugin = {
  name: "globals",
  setup(b) {
    b.onResolve({ filter: /^(react|react-dom\/client)$/ }, (a) => ({ path: a.path, namespace: "g" }));
    b.onLoad({ filter: /.*/, namespace: "g" }, (a) => ({ contents: `module.exports = window.${globals[a.path]};`, loader: "js" }));
  },
};
rmSync("dist-zitting", { recursive: true, force: true });
mkdirSync("dist-zitting");
const r = await build({
  entryPoints: ["src/zitting/main.tsx"], bundle: true, write: false, format: "esm", target: "es2022", minify: true, external: ["three", "three/webgpu", "three/tsl", "three/addons/*"],
  jsx: "transform", jsxFactory: "React.createElement", jsxFragment: "React.Fragment",
  plugins: [globalPlugin], legalComments: "none", charset: "utf8",
});
const js = r.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
execSync("npx tailwindcss -c tailwind.config.cjs -i src/base.css -o dist-zitting/app.css --minify", { stdio: "inherit" });
const css = readFileSync("dist-zitting/app.css", "utf8");
rmSync("dist-zitting/app.css");
writeFileSync("dist-zitting/index.html", `<!DOCTYPE html>
<html lang="nl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Cursus Honorum · De Zitting</title>
<meta name="claude:search" content="De Zitting is een speelbare proef voor een senaatsstrijd in een Romeinse deckbuilder. Je brengt in 59 v.Chr. de Lex agraria in en moet in vijf beurten een meerderheid winnen in een zaal van zes groepen senatoren tegen Cato. Eerst leef je een proloog: kies een personage, maak keuzes in je jonge jaren en oefen in een rechtszaak. Je vaardigheden bepalen je kaarten. De zitting speelt zich af in een 3D-Curia met senatoren in toga die reageren, applaudisseren en bij de stemming naar hun kant lopen.">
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
<div id="root"><p style="padding:24px;font:16px Nunito,sans-serif">De Zitting wordt geladen…</p></div>
<script src="https://cdnjs.cloudflare.com/ajax/libs/react/18.3.1/umd/react.production.min.js" crossorigin="anonymous"></script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/react-dom/18.3.1/umd/react-dom.production.min.js" crossorigin="anonymous"></script>
<script type="module">${js}</script>
</body>
</html>
`);
console.log("built", (js.length / 1024).toFixed(0), "KB js");
