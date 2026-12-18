import { build } from "esbuild";
import { execSync } from "node:child_process";
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";

const THREE = "0.187.0";
const globals = { react: "React", "react-dom/client": "ReactDOM" };
const globalPlugin = {
  name: "globals",
  setup(b) {
    b.onResolve({ filter: /^(react|react-dom\/client)$/ }, (a) => ({ path: a.path, namespace: "g" }));
    b.onLoad({ filter: /.*/, namespace: "g" }, (a) => ({ contents: `module.exports = window.${globals[a.path]};`, loader: "js" }));
  },
};
rmSync("dist", { recursive: true, force: true });
mkdirSync("dist");
await build({
  entryPoints: ["src/main.tsx"], bundle: true, outfile: "dist/app.js", format: "esm", target: "es2022",
  jsx: "transform", jsxFactory: "React.createElement", jsxFragment: "React.Fragment",
  external: ["three", "three/webgpu", "three/addons/*"],
  plugins: [globalPlugin], legalComments: "none", charset: "utf8",
});
copyFileSync("public/terrain.json", "dist/terrain.json");
execSync("npx tailwindcss -c tailwind.config.cjs -i src/base.css -o dist/app.css --minify", { stdio: "inherit" });
const css = readFileSync("dist/app.css", "utf8");
rmSync("dist/app.css");
const importMap = {
  imports: {
    three: `https://cdn.jsdelivr.net/npm/three@${THREE}/build/three.webgpu.js`,
    "three/webgpu": `https://cdn.jsdelivr.net/npm/three@${THREE}/build/three.webgpu.js`,
    "three/addons/": `https://cdn.jsdelivr.net/npm/three@${THREE}/examples/jsm/`,
  },
};
const html = `<!DOCTYPE html>
<html lang="nl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Cursus Honorum</title>
<meta name="claude:search" content="Cursus Honorum is een speelbare roguelite deckbuilder over de val van de Romeinse Republiek. Je reist over een 3D-kaart van Italië langs debatten, veldslagen, een markt en keuzemomenten, bouwt je kaartstapel, wint bondgenoten met trouw en laat een erfgenaam verder spelen. Pastelkleuren met getekende katten als Romeinse politici; geïnspireerd door Slay the Spire en Crusader Kings.">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700&family=Nunito:wght@400;600;700;800&display=swap">
<style>${css}</style>
<script type="importmap">${JSON.stringify(importMap)}</script>
</head>
<body>
<div id="root"><p style="padding:24px;font:16px Nunito,sans-serif">Cursus Honorum wordt geladen…</p></div>
<script src="https://cdnjs.cloudflare.com/ajax/libs/react/18.3.1/umd/react.production.min.js" crossorigin="anonymous"></script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/react-dom/18.3.1/umd/react-dom.production.min.js" crossorigin="anonymous"></script>
<script type="module" src="app.js"></script>
</body>
</html>
`;
writeFileSync("dist/index.html", html);
console.log("built", (readFileSync("dist/app.js").length / 1024).toFixed(0), "KB js");
