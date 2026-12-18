// Panelen: intro, informatiekaart per gebouw, hover-label, nabijheidshint en minikaart.
import { INFO, PERIOD, GENERAL_SOURCES } from './buildings-info.js';
import { LAYOUT, STREETS, PLAZA } from '../shared/layout.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function showInfo(id) {
  const I = INFO[id]; if (!I) return;
  $('info-name').textContent = I.name;
  $('info-nl').textContent = I.nl;
  $('info-date').textContent = I.date;
  $('info-text').innerHTML = I.text.map(p => `<p>${esc(p)}</p>`).join('');
  $('info-cert').textContent = I.certainty;
  $('info-src').innerHTML = I.sources.map(s => `<li>${esc(s)}</li>`).join('');
  $('info').hidden = false;
  $('info').scrollTop = 0;
}
export function hideInfo() { $('info').hidden = true; }
export const infoOpen = () => !$('info').hidden;

export function setupIntro() {
  $('intro-when').textContent = PERIOD.when;
  $('intro-text').textContent = PERIOD.intro;
  $('about-src').innerHTML = GENERAL_SOURCES.map(s => `<li>${esc(s)}</li>`).join('');
}

export function setHover(id, x, y) {
  const el = $('hover');
  if (!id) { el.hidden = true; return; }
  el.textContent = INFO[id]?.name ?? id; el.hidden = false;
  el.style.transform = `translate(${x + 14}px, ${y + 14}px)`;
}

export function setNear(id) {
  const el = $('near');
  if (!id) { el.hidden = true; return; }
  el.innerHTML = `<b>${esc(INFO[id]?.name ?? id)}</b> <span>druk E of klik voor uitleg</span>`; el.hidden = false;
}

// Minikaart: noorden boven. Wereld -Z = noord.
export function createMinimap(canvas) {
  const g = canvas.getContext('2d'), S = canvas.width, scale = S / 340, cx = 0, cz = 5;
  const P = (x, z) => [S / 2 + (x - cx) * scale, S / 2 + (z - cz) * scale];
  return (player, yaw, selected) => {
    g.clearRect(0, 0, S, S);
    g.fillStyle = 'rgba(236,226,203,0.92)'; g.fillRect(0, 0, S, S);
    g.strokeStyle = '#7d766a'; g.lineCap = 'round';
    for (const s of STREETS) { g.lineWidth = s.w * scale; g.beginPath(); s.pts.forEach(([x, z], i) => { const [a, b] = P(x, z); i ? g.lineTo(a, b) : g.moveTo(a, b); }); g.stroke(); }
    const [px0, pz0] = P(PLAZA.minX, PLAZA.minZ), [px1, pz1] = P(PLAZA.maxX, PLAZA.maxZ);
    g.fillStyle = '#d8c9a6'; g.fillRect(px0, pz0, px1 - px0, pz1 - pz0);
    for (const L of LAYOUT) {
      g.fillStyle = L.id === selected ? '#b8452a' : '#5b4a36';
      const [x, y] = P(L.x, L.z);
      if (L.r) { g.beginPath(); g.arc(x, y, Math.max(2, L.r * scale), 0, 7); g.fill(); continue; }
      g.save(); g.translate(x, y); g.rotate(-L.rot); g.fillRect(-L.w * scale / 2, -L.d * scale / 2, L.w * scale, L.d * scale); g.restore();
    }
    const [x, y] = P(player.x, player.z);
    g.save(); g.translate(x, y); g.rotate(-yaw + Math.PI);
    g.fillStyle = '#c0392b'; g.strokeStyle = '#fff'; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(0, -7); g.lineTo(5, 5); g.lineTo(0, 2); g.lineTo(-5, 5); g.closePath(); g.fill(); g.stroke(); g.restore();
    g.fillStyle = '#3a3025'; g.font = '600 11px system-ui'; g.fillText('N', S / 2 - 4, 12);
  };
}
