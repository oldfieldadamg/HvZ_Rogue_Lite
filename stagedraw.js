'use strict';
// Drawing for stages: ground textures, ice and conveyor zones, stage-specific obstacles, decor and lights.

const _ground = {};
function resetGroundArt() { for (const k in _ground) delete _ground[k]; }   // the theme changed
function groundPattern(ctx, st) {
  if (_ground[st.id]) return _ground[st.id];
  const G = st.ground, c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d'), rng = mulberry32(st.seed + 3);
  x.fillStyle = G.base; x.fillRect(0, 0, 256, 256);
  if (G.kind === 'grass') plainGround(x, G, rng);      // normal theme
  else if (G.kind === 'snow') {
    x.fillStyle = G.dark; for (let i = 0; i < 40; i++) { x.beginPath(); x.arc(rng() * 256, rng() * 256, 1 + rng() * 2.5, 0, 6.3); x.fill(); }
    x.fillStyle = G.light; for (let i = 0; i < 30; i++) { x.beginPath(); x.arc(rng() * 256, rng() * 256, 1 + rng() * 2, 0, 6.3); x.fill(); }
  } else if (G.kind === 'planks') {
    for (let row = 0; row < 8; row++) {
      const y = row * 32, off = (row % 2) * 96;
      x.fillStyle = row % 2 ? G.base : G.light; x.globalAlpha = 0.35; x.fillRect(0, y, 256, 32); x.globalAlpha = 1;
      x.fillStyle = G.dark; x.fillRect(0, y + 31, 256, 2);                                   // seam
      for (let k = -1; k < 3; k++) { const sx = (k * 128 + off + 256) % 256; x.fillRect(sx, y, 2, 32); x.fillStyle = '#4a2a14'; x.fillRect(sx + 5, y + 5, 2, 2); x.fillRect(sx + 5, y + 24, 2, 2); x.fillStyle = G.dark; }
      x.strokeStyle = 'rgba(60,30,10,0.25)'; x.lineWidth = 1;                                // grain
      for (let k = 0; k < 4; k++) { const gy = y + 6 + rng() * 20; x.beginPath(); x.moveTo(0, gy); x.bezierCurveTo(80, gy + rng() * 6 - 3, 170, gy + rng() * 6 - 3, 256, gy); x.stroke(); }
    }
  } else if (G.kind === 'asphalt') {
    for (let i = 0; i < 900; i++) { x.fillStyle = rng() < 0.5 ? G.dark : G.light; x.fillRect(rng() * 256, rng() * 256, 2, 2); }
    x.fillStyle = 'rgba(240,240,230,0.75)';                                                   // parking stall lines
    for (let k = 0; k < 256; k += 64) x.fillRect(k, 0, 4, 100);
    x.fillStyle = 'rgba(255,209,102,0.6)'; for (let k = 0; k < 256; k += 40) x.fillRect(k, 178, 22, 4); // centre dashes
    x.fillStyle = snowInk(0.22); for (let i = 0; i < 10; i++) { x.beginPath(); x.ellipse(rng() * 256, rng() * 256, 6 + rng() * 14, 3 + rng() * 5, rng() * 3, 0, 6.3); x.fill(); }   // slush
  } else if (G.kind === 'concrete') {
    for (let i = 0; i < 700; i++) { x.fillStyle = rng() < 0.5 ? G.dark : G.light; x.fillRect(rng() * 256, rng() * 256, 2, 2); }
    x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(0, 127, 256, 2); x.fillRect(127, 0, 2, 256);   // slab joints
    x.fillStyle = 'rgba(230,200,60,0.5)'; for (let k = 0; k < 256; k += 32) x.fillRect(k, 250, 18, 4);
    x.fillStyle = 'rgba(20,20,25,0.35)'; for (let i = 0; i < 5; i++) { x.beginPath(); x.ellipse(rng() * 256, rng() * 256, 8 + rng() * 16, 5 + rng() * 8, rng() * 3, 0, 6.3); x.fill(); }   // oil stains
  }
  return (_ground[st.id] = ctx.createPattern(c, 'repeat'));
}

function drawGround(ctx, g, t) {
  const A = CONFIG.arena, st = g.stage || stageById('yard');
  ctx.fillStyle = st.id === 'yard' && st.ground.kind === 'snow' ? snowPattern : groundPattern(ctx, st); ctx.fillRect(0, 0, A.width, A.height);
  for (const z of g.zones || []) {
    if (z.kind === 'ice' && !Theme.xmas) drawMud(ctx, z);
    else if (z.kind === 'ice') {
      ctx.save(); ctx.beginPath(); ctx.ellipse(z.x, z.y, z.rx, z.ry, 0, 0, 6.3);
      ctx.fillStyle = '#7fb2da'; ctx.fill(); ctx.clip();
      const gr = ctx.createLinearGradient(z.x - z.rx, z.y - z.ry, z.x + z.rx, z.y + z.ry);
      gr.addColorStop(0, 'rgba(220,240,255,0.35)'); gr.addColorStop(0.45, 'rgba(60,120,190,0.25)'); gr.addColorStop(0.55, 'rgba(60,120,190,0.25)'); gr.addColorStop(1, 'rgba(220,240,255,0.3)');
      ctx.fillStyle = gr; ctx.fillRect(z.x - z.rx, z.y - z.ry, z.rx * 2, z.ry * 2);
      ctx.strokeStyle = 'rgba(235,248,255,0.5)'; ctx.lineWidth = 2.5;                       // skate streaks
      const rng = mulberry32(Math.round(z.x + z.y));
      for (let i = 0; i < z.rx / 25; i++) { const sx = z.x + (rng() - 0.5) * z.rx * 1.8, sy = z.y + (rng() - 0.5) * z.ry * 1.8, l = 20 + rng() * 60, a = -0.4 + rng() * 0.3; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + Math.cos(a) * l, sy + Math.sin(a) * l); ctx.stroke(); }
      ctx.restore();
      ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 6; ctx.beginPath(); ctx.ellipse(z.x, z.y, z.rx, z.ry, 0, 0, 6.3); ctx.stroke();   // snowy rim
    } else if (z.kind === 'belt') {
      ctx.fillStyle = '#2e3138'; ctx.fillRect(z.x, z.y, z.w, z.h);
      ctx.save(); ctx.beginPath(); ctx.rect(z.x + 6, z.y + 6, z.w - 12, z.h - 12); ctx.clip();
      ctx.fillStyle = '#4a4f58'; ctx.fillRect(z.x, z.y, z.w, z.h);
      const horiz = z.dx !== 0, len = horiz ? z.w : z.h, dir = horiz ? z.dx : z.dy, off = ((t * z.speed * dir) % 40 + 40) % 40;
      ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 4;
      for (let s = -40; s < len + 40; s += 40) {
        const u = s + off, a = 9 * dir;
        ctx.beginPath();
        if (horiz) { const cy = z.y + z.h / 2; ctx.moveTo(z.x + u - a, cy - 12); ctx.lineTo(z.x + u, cy); ctx.lineTo(z.x + u - a, cy + 12); }
        else { const cx = z.x + z.w / 2; ctx.moveTo(cx - 12, z.y + u - a); ctx.lineTo(cx, z.y + u); ctx.lineTo(cx + 12, z.y + u - a); }
        ctx.stroke();
      }
      ctx.restore();
      for (let k = 0; k < (horiz ? z.w : z.h); k += 16) {                                     // hazard edges
        ctx.fillStyle = (k / 16) % 2 ? '#1a1a1a' : '#e8b70a';
        if (horiz) { ctx.fillRect(z.x + k, z.y, 16, 6); ctx.fillRect(z.x + k, z.y + z.h - 6, 16, 6); }
        else { ctx.fillRect(z.x, z.y + k, 6, 16); ctx.fillRect(z.x + z.w - 6, z.y + k, 6, 16); }
      }
    }
  }
}

// returns true if it drew the obstacle
// V28: the new props, photographed from their 3D models (assets/props.webp).
// kind: [width, height, Christmas version, x, y, w, h in the sheet, left, top from the middle of the prop]
const PROP_ART = {
  doghouse: [[74,66,0,2,2,114,213,-35.5,-86.6]],
  woodpile: [[130,44,0,118,2,217,151,-73.5,-73.1],[44,130,0,337,2,88,252,-27.4,-88.6]],
  cans: [[62,44,0,427,2,111,129,-30.1,-43.8]],
  lakeA: [[100,70,0,540,2,162,182,-51,-71.8],[100,70,1,704,2,189,236,-55.4,-91.1]],
  lakeB: [[130,48,0,2,256,205,124,-62.3,-40.8],[130,48,1,209,256,187,92,-61.6,-39.5],[48,130,0,398,256,78,219,-13.1,-74.9],[48,130,1,478,256,78,189,-24.4,-70.5]],
  press: [[170,60,0,558,256,273,168,-85.4,-76.8],[170,60,1,2,477,277,138,-86.6,-57.4],[60,170,0,281,477,107,324,-28.5,-118.6],[60,170,1,390,477,97,312,-30.4,-109.3]],
  pallets: [[100,60,0,489,477,155,135,-47.9,-56.8],[60,100,0,646,477,89,196,-27.9,-74.9]],
  dumpster: [[88,48,0,737,477,151,176,-45,-77.6],[48,88,0,890,477,102,200,-31.3,-88.9]],
  hotdogs: [[96,52,0,2,803,149,212,-50.3,-109]],
  hollowlog: [[140,46,0,153,803,217,129,-67.9,-52.3],[46,140,0,372,803,84,257,-22.1,-93.6]],
  camp: [[150,84,0,458,803,231,179,-74.8,-73.8]],
  gazebo: [[128,128,0,691,803,222,325,-69.4,-125.1]],
  playtower: [[140,60,0,2,1130,231,193,-73.5,-94.3]],
  roundabout: [[84,84,0,235,1130,128,163,-39.9,-66.3]],
  forklift: [[104,50,0,365,1130,143,145,-40.5,-69.3],[50,104,0,510,1130,71,183,-22.3,-81.9]],
  booth: [[110,56,0,583,1130,172,162,-57.3,-72.3]],
  vault: [[88,44,0,757,1130,148,113,-45,-51.3],[44,88,0,907,1130,64,153,-19.9,-51.4]],
  helpphone: [[36,36,0,2,1325,53,165,-16.5,-85.4]],
  foodtruck: [[160,62,0,57,1325,257,190,-79.1,-89]],
  bikes: [[104,40,0,316,1325,168,89,-52.4,-34.9],[40,104,0,486,1325,73,188,-21,-63.8]],
  modtent: [[120,92,0,561,1325,199,233,-62.3,-97.1]],
  barricade: [[150,46,0,762,1325,250,139,-75.4,-61.6],[46,150,0,2,1560,78,280,-24,-102.4]],
  airdrop: [[62,62,0,82,1560,160,148,-46.4,-66.5]],
};
const PropSheet = (typeof Image !== 'undefined') ? Object.assign(new Image(), { src: 'assets/props.webp' }) : null;
function drawProp(ctx, o) {
  const list = PROP_ART[o.kind]; if (!list || !PropSheet || !PropSheet.complete || !PropSheet.naturalWidth) return false;
  const cx = o.bx + o.bw / 2, cy = o.by + o.bh / 2, wide = o.bw >= o.bh, x9 = Theme.xmas ? 1 : 0;
  const a = list.find((q) => q[2] === x9 && (q[0] >= q[1]) === wide) || list.find((q) => (q[0] >= q[1]) === wide) || list[0], k = o.bw / a[0];
  ctx.fillStyle = 'rgba(8,14,30,0.28)'; ctx.beginPath(); ctx.ellipse(cx + 6, cy + o.bh * 0.22, o.bw * 0.56, o.bh * 0.42, 0, 0, 6.3); ctx.fill();
  ctx.drawImage(PropSheet, a[3], a[4], a[5], a[6], cx + a[7] * k, cy + a[8] * k, a[5] / 1.6 * k, a[6] / 1.6 * k);
  return true;
}
function drawStageObstacle(ctx, o, t) {
  const k = o.kind;
  if (k === 'tree' && (o.pine || o.cane)) {
    if (o.cane) {                                               // giant candy cane
      shadow(ctx, o.x + 8, o.y + o.r * 0.5, o.r * 0.9, 1);
      const h = o.r * 2.2;
      ctx.lineCap = 'round'; ctx.lineWidth = o.r * 0.55;
      ctx.strokeStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(o.x, o.y + o.r * 0.4); ctx.lineTo(o.x, o.y - h + o.r * 0.5); ctx.arc(o.x + o.r * 0.5, o.y - h + o.r * 0.5, o.r * 0.5, Math.PI, 0); ctx.stroke();
      ctx.strokeStyle = '#c8102e'; ctx.setLineDash([o.r * 0.35, o.r * 0.35]); ctx.stroke(); ctx.setLineDash([]);
      ctx.lineWidth = o.r * 0.15; ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.moveTo(o.x - o.r * 0.12, o.y + o.r * 0.3); ctx.lineTo(o.x - o.r * 0.12, o.y - h + o.r * 0.6); ctx.stroke();
      ctx.lineCap = 'butt';
      ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.beginPath(); ctx.ellipse(o.x, o.y + o.r * 0.45, o.r * 0.6, o.r * 0.22, 0, 0, 6.3); ctx.fill();
      return true;
    }
    shadow(ctx, o.x + o.r * 0.3, o.y + o.r * 0.55, o.r * 1.3, 1.1);   // dark pine, heavy snow, no lights
    ctx.fillStyle = '#3a2410'; ctx.fillRect(o.x - 4, o.y + o.r * 0.4, 8, o.r * 0.8);
    for (let i = 0; i < 4; i++) {
      const w = o.r * (1.35 - i * 0.28), y = o.y + o.r * 0.55 - i * o.r * 0.55, top = y - o.r * 0.85;
      ctx.fillStyle = i % 2 ? '#0d4a3a' : '#0a3a2e';
      ctx.beginPath(); ctx.moveTo(o.x - w, y); ctx.lineTo(o.x + w, y); ctx.lineTo(o.x, top); ctx.closePath(); ctx.fill();
      ctx.fillStyle = Theme.xmas ? snowInk(0.85) : 'rgba(120,170,120,0.22)'; ctx.beginPath(); ctx.moveTo(o.x - w, y); ctx.lineTo(o.x - w * 0.3, y - 4); ctx.lineTo(o.x, top + 4); ctx.lineTo(o.x - w * 0.6, y - 2); ctx.closePath(); ctx.fill();
    }
    return true;
  }
  if (k === 'rock') {
    shadow(ctx, o.x + 4, o.y + o.r * 0.4, o.r * 1.1, 1);
    ctx.fillStyle = '#6b7480'; ctx.beginPath(); ctx.ellipse(o.x, o.y, o.r, o.r * 0.8, 0, 0, 6.3); ctx.fill();
    ctx.fillStyle = '#8a94a0'; ctx.beginPath(); ctx.ellipse(o.x - o.r * 0.25, o.y - o.r * 0.15, o.r * 0.6, o.r * 0.45, 0, 0, 6.3); ctx.fill();
    ctx.fillStyle = snowInk(1); ctx.beginPath(); ctx.ellipse(o.x - o.r * 0.1, o.y - o.r * 0.55, o.r * 0.75, o.r * 0.3, 0, 0, 6.3); ctx.fill();
    return true;
  }
  if (k === 'reeds') {
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * 6.28 + o.r, rx = o.x + Math.cos(a) * o.r * 0.5, ry = o.y + Math.sin(a) * o.r * 0.3, sway = Math.sin(t * 1.5 + i) * 2;
      ctx.strokeStyle = '#7a6a3a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(rx, ry + 6); ctx.lineTo(rx + sway, ry - 22); ctx.stroke();
      ctx.fillStyle = '#5a3a1a'; ctx.fillRect(rx + sway - 2, ry - 26, 4, 9);
    }
    ctx.fillStyle = snowInk(0.8); ctx.beginPath(); ctx.ellipse(o.x, o.y + 5, o.r * 0.9, o.r * 0.35, 0, 0, 6.3); ctx.fill();
    return true;
  }
  if (k === 'pillar') {
    shadow(ctx, o.x + 5, o.y + 4, o.r * 1.1, 1);
    for (let i = 0; i < 6; i++) { ctx.fillStyle = i % 2 ? '#c8102e' : '#ffffff'; ctx.fillRect(o.x - o.r, o.y - o.r * 2.6 + i * o.r * 0.5, o.r * 2, o.r * 0.5); }
    disc(ctx, o.x, o.y + 1, o.r, '#ffffff', '#c8102e');
    ctx.fillStyle = '#ffe9a0'; ctx.fillRect(o.x - 5, o.y - o.r * 2.9, 10, 8);          // lantern on top
    return true;
  }
  if (k === 'hut') {                                             // ice fishing hut
    ctx.fillStyle = 'rgba(10,25,50,0.25)'; ctx.fillRect(o.x + 6, o.y + 8, o.w, o.h);
    ctx.fillStyle = '#7a3b1c'; ctx.fillRect(o.x, o.y, o.w, o.h);
    ctx.fillStyle = '#5c2a12'; for (let y = 8; y < o.h; y += 10) ctx.fillRect(o.x, o.y + y, o.w, 2);
    ctx.fillStyle = Theme.xmas ? '#ffffff' : '#4a5a46'; ctx.fillRect(o.x - 4, o.y - 6, o.w + 8, 12);                 // snowy roof
    ctx.fillStyle = '#3a1a08'; ctx.fillRect(o.x + o.w * 0.4, o.y + o.h * 0.45, o.w * 0.22, o.h * 0.55);   // door
    ctx.fillStyle = '#ffd98a'; ctx.fillRect(o.x + o.w * 0.12, o.y + o.h * 0.35, 12, 10);   // lit window
    ctx.fillStyle = '#9a9a9a'; ctx.fillRect(o.x + o.w - 16, o.y - 18, 7, 14);                // stovepipe
    return true;
  }
  if (k === 'bench') {                                           // elf workbench
    ctx.fillStyle = 'rgba(20,10,5,0.35)'; ctx.fillRect(o.x + 6, o.y + 8, o.w, o.h);
    ctx.fillStyle = '#b97a45'; ctx.fillRect(o.x, o.y, o.w, o.h);
    ctx.fillStyle = '#d69a5e'; ctx.fillRect(o.x, o.y, o.w, 6);
    ctx.strokeStyle = '#6b3f1d'; ctx.lineWidth = 2; ctx.strokeRect(o.x, o.y, o.w, o.h);
    const rng = mulberry32(Math.round(o.x * 7 + o.y)), n = Math.max(2, Math.round((o.w + o.h) / 60));
    for (let i = 0; i < n; i++) {                                // tools & toy parts on top
      const tx = o.x + 10 + rng() * (o.w - 24), ty = o.y + 10 + rng() * (o.h - 24), r = rng();
      if (r < 0.3) { ctx.fillStyle = '#6a6a72'; ctx.fillRect(tx, ty, 14, 4); ctx.fillStyle = '#7a4b1a'; ctx.fillRect(tx + 10, ty - 3, 4, 10); }      // hammer
      else if (r < 0.6) { ctx.fillStyle = ['#c8102e', '#2b6fd8', '#ffd166', '#1e8f4e'][Math.floor(rng() * 4)]; ctx.fillRect(tx, ty, 10, 10); ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.fillRect(tx, ty, 10, 3); } // block
      else { disc(ctx, tx + 5, ty + 5, 5, '#2a2a2a'); disc(ctx, tx + 5, ty + 5, 2, '#9a9a9a'); }   // wheel
    }
    return true;
  }
  if (k === 'toys') {
    ctx.fillStyle = 'rgba(20,10,5,0.3)'; ctx.fillRect(o.x + 6, o.y + 8, o.w, o.h);
    const rng = mulberry32(Math.round(o.x + o.y * 3)), cols = ['#c8102e', '#2b6fd8', '#ffd166', '#1e8f4e', '#ff8cf0', '#ffffff'];
    for (let i = 0; i < 9; i++) {
      const bw = 16 + rng() * 22, bh = 14 + rng() * 18, bx = o.x + rng() * (o.w - bw), by = o.y + rng() * (o.h - bh);
      ctx.fillStyle = cols[Math.floor(rng() * cols.length)]; ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.fillRect(bx, by, bw, 3); ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 1; ctx.strokeRect(bx, by, bw, bh);
    }
    disc(ctx, o.x + o.w * 0.7, o.y + o.h * 0.35, 9, '#a0642a'); disc(ctx, o.x + o.w * 0.7 - 6, o.y + o.h * 0.35 - 7, 4, '#a0642a'); disc(ctx, o.x + o.w * 0.7 + 6, o.y + o.h * 0.35 - 7, 4, '#a0642a');   // teddy
    return true;
  }
  if (k === 'car') {
    const horiz = o.w > o.h, alarm = o.alarmT > 0, flash = alarm && Math.floor(t * 6) % 2;
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(o.x + 5, o.y + 6, o.w, o.h);
    ctx.fillStyle = o.color; rrect(ctx, o.x, o.y, o.w, o.h, 8); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; rrect(ctx, o.x + 2, o.y + 2, horiz ? o.w - 4 : o.w * 0.4, horiz ? o.h * 0.35 : o.h - 4, 6); ctx.fill();
    ctx.fillStyle = '#1d2a38';                                     // windows
    if (horiz) { ctx.fillRect(o.x + o.w * 0.25, o.y + 6, o.w * 0.14, o.h - 12); ctx.fillRect(o.x + o.w * 0.62, o.y + 6, o.w * 0.12, o.h - 12); }
    else { ctx.fillRect(o.x + 6, o.y + o.h * 0.25, o.w - 12, o.h * 0.14); ctx.fillRect(o.x + 6, o.y + o.h * 0.62, o.w - 12, o.h * 0.12); }
    ctx.fillStyle = Theme.xmas ? snowInk(0.92) : 'rgba(255,255,255,0.14)';   // snow on the roof
    if (horiz) ctx.fillRect(o.x + o.w * 0.4, o.y + 5, o.w * 0.22, o.h - 10); else ctx.fillRect(o.x + 5, o.y + o.h * 0.4, o.w - 10, o.h * 0.22);
    ctx.fillStyle = flash ? '#ff3030' : '#ffe9a0';                 // lights
    if (horiz) { ctx.fillRect(o.x + o.w - 4, o.y + 4, 4, 8); ctx.fillRect(o.x + o.w - 4, o.y + o.h - 12, 4, 8); }
    else { ctx.fillRect(o.x + 4, o.y + o.h - 4, 8, 4); ctx.fillRect(o.x + o.w - 12, o.y + o.h - 4, 8, 4); }
    ctx.fillStyle = flash ? '#3080ff' : '#c8102e';
    if (horiz) { ctx.fillRect(o.x, o.y + 4, 4, 8); ctx.fillRect(o.x, o.y + o.h - 12, 4, 8); }
    else { ctx.fillRect(o.x + 4, o.y, 8, 4); ctx.fillRect(o.x + o.w - 12, o.y, 8, 4); }
    return true;
  }
  if (k === 'snowbank') {
    ctx.fillStyle = 'rgba(10,25,50,0.3)'; rrect(ctx, o.x + 5, o.y + 7, o.w, o.h, 14); ctx.fill();
    ctx.fillStyle = '#d6e2ec'; rrect(ctx, o.x, o.y, o.w, o.h, 14); ctx.fill();
    ctx.fillStyle = '#ffffff'; rrect(ctx, o.x + 3, o.y + 2, o.w - 6, o.h * 0.55, 12); ctx.fill();
    ctx.fillStyle = 'rgba(90,80,70,0.35)'; for (let i = 0; i < 5; i++) ctx.fillRect(o.x + 8 + i * (o.w - 16) / 5, o.y + o.h - 8, 6, 3);   // dirty plow slush
    return true;
  }
  if (k === 'cartcorral') {
    const horiz = o.w > o.h;
    ctx.strokeStyle = '#b8c0c8'; ctx.lineWidth = 3; ctx.strokeRect(o.x + 2, o.y + 2, o.w - 4, o.h - 4);
    for (let i = 0; i < 4; i++) {                                // carts nested inside
      const cx = horiz ? o.x + 8 + i * (o.w - 20) / 4 : o.x + 4, cy = horiz ? o.y + 4 : o.y + 8 + i * (o.h - 20) / 4;
      ctx.strokeStyle = '#8a929a'; ctx.lineWidth = 1.5; ctx.strokeRect(cx, cy, horiz ? 18 : o.w - 8, horiz ? o.h - 8 : 18);
    }
    ctx.fillStyle = '#c8102e'; ctx.fillRect(o.x - 2, o.y - 2, 8, 8);
    return true;
  }
  return drawV10Obstacle(ctx, o, t);
}

// V10 park and ZTDM map pieces
function drawV10Obstacle(ctx, o, t) {
  const k = o.kind, sh = (dx, dy) => { ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(o.x + dx, o.y + dy, o.w, o.h); };
  const horiz = o.w > o.h;
  if (k === 'picnic' || k === 'pbench') {
    sh(5, 7);
    ctx.fillStyle = '#7a4a24'; ctx.fillRect(o.x, o.y, o.w, o.h);
    ctx.fillStyle = '#9a6234';
    const n = k === 'picnic' ? 5 : 3;
    for (let i = 0; i < n; i++) { if (horiz) ctx.fillRect(o.x + 2, o.y + 2 + i * (o.h - 4) / n, o.w - 4, (o.h - 4) / n - 3); else ctx.fillRect(o.x + 2 + i * (o.w - 4) / n, o.y + 2, (o.w - 4) / n - 3, o.h - 4); }
    ctx.fillStyle = snowInk(0.85); if (horiz) ctx.fillRect(o.x + o.w * 0.15, o.y + 2, o.w * 0.4, 5); else ctx.fillRect(o.x + 2, o.y + o.h * 0.15, 5, o.h * 0.4);
    return true;
  }
  if (k === 'gazebo') {
    shadow(ctx, o.x + 8, o.y + 10, o.r * 1.1, 1);
    ctx.fillStyle = '#e8e2d6'; ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; ctx.lineTo(o.x + Math.cos(a) * o.r, o.y + Math.sin(a) * o.r); } ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#b03a2e'; ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; ctx.lineTo(o.x + Math.cos(a) * o.r * 0.92, o.y + Math.sin(a) * o.r * 0.92); } ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#7a2218'; ctx.lineWidth = 2; for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; ctx.beginPath(); ctx.moveTo(o.x, o.y); ctx.lineTo(o.x + Math.cos(a) * o.r * 0.92, o.y + Math.sin(a) * o.r * 0.92); ctx.stroke(); }
    ctx.fillStyle = snowInk(0.8); ctx.beginPath(); ctx.ellipse(o.x - o.r * 0.2, o.y - o.r * 0.3, o.r * 0.5, o.r * 0.25, -0.4, 0, 6.3); ctx.fill();
    disc(ctx, o.x, o.y, 6, '#ffd166');
    return true;
  }
  if (k === 'slide') {
    sh(5, 7);
    ctx.fillStyle = '#2b6fd8'; ctx.fillRect(o.x, o.y, o.w, o.h);
    ctx.fillStyle = '#ffd166'; if (horiz) ctx.fillRect(o.x + 6, o.y + 8, o.w - 12, o.h - 16); else ctx.fillRect(o.x + 8, o.y + 6, o.w - 16, o.h - 12);
    ctx.fillStyle = '#c8102e'; if (horiz) ctx.fillRect(o.x, o.y, 22, o.h); else ctx.fillRect(o.x, o.y, o.w, 22);   // ladder platform
    return true;
  }
  if (k === 'swing') {
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(o.x + 4, o.y + 6, o.w, o.h);
    ctx.fillStyle = '#c8102e'; if (horiz) { ctx.fillRect(o.x, o.y, 8, o.h); ctx.fillRect(o.x + o.w - 8, o.y, 8, o.h); } else { ctx.fillRect(o.x, o.y, o.w, 8); ctx.fillRect(o.x, o.y + o.h - 8, o.w, 8); }
    ctx.fillStyle = '#8a929a'; if (horiz) ctx.fillRect(o.x, o.y + o.h / 2 - 2, o.w, 4); else ctx.fillRect(o.x + o.w / 2 - 2, o.y, 4, o.h);
    ctx.fillStyle = '#222'; for (let i = 1; i < 4; i++) { const sw = Math.sin(t * 1.3 + i) * 3; if (horiz) ctx.fillRect(o.x + i * o.w / 4 - 8, o.y + o.h / 2 - 4 + sw, 16, 8); else ctx.fillRect(o.x + o.w / 2 - 4 + sw, o.y + i * o.h / 4 - 8, 8, 16); }
    return true;
  }
  if (k === 'climber') {
    sh(5, 7);
    ctx.strokeStyle = '#1e8f4e'; ctx.lineWidth = 4;
    for (let i = 0; i <= 4; i++) { ctx.beginPath(); ctx.moveTo(o.x + i * o.w / 4, o.y); ctx.lineTo(o.x + i * o.w / 4, o.y + o.h); ctx.stroke(); ctx.beginPath(); ctx.moveTo(o.x, o.y + i * o.h / 4); ctx.lineTo(o.x + o.w, o.y + i * o.h / 4); ctx.stroke(); }
    ctx.fillStyle = snowInk(0.7); ctx.fillRect(o.x, o.y, o.w, 4);
    return true;
  }
  if (k === 'crate' || k === 'ballcart' || k === 'mat') {
    sh(5, 7);
    const col = k === 'crate' ? ['#9a6a3a', '#7a4f26'] : k === 'mat' ? ['#2b5fa8', '#1d4380'] : ['#6a7480', '#4a525c'];
    ctx.fillStyle = col[0]; ctx.fillRect(o.x, o.y, o.w, o.h);
    ctx.strokeStyle = col[1]; ctx.lineWidth = 3; ctx.strokeRect(o.x + 1.5, o.y + 1.5, o.w - 3, o.h - 3);
    if (k === 'crate') { ctx.beginPath(); ctx.moveTo(o.x, o.y); ctx.lineTo(o.x + o.w, o.y + o.h); ctx.moveTo(o.x + o.w, o.y); ctx.lineTo(o.x, o.y + o.h); ctx.stroke(); }
    else if (k === 'ballcart') { for (let i = 0; i < 6; i++) disc(ctx, o.x + 8 + (i % 3) * 15, o.y + 10 + Math.floor(i / 3) * 14, 6, ['#ff8a3c', '#c8102e', '#ffffff'][i % 3]); }
    else { ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(o.x + 3, o.y + 3, o.w - 6, o.h * 0.3); }
    return true;
  }
  if (k === 'tires') {
    shadow(ctx, o.x + 5, o.y + 6, o.r * 1.05, 1);
    for (let i = 0; i < 3; i++) { disc(ctx, o.x, o.y - i * 5, o.r, '#1c1c20', '#333'); }
    disc(ctx, o.x, o.y - 10, o.r * 0.45, '#0c0c0e');
    return true;
  }
  if (k === 'cpillar' || k === 'barrier' || k === 'planter' || k === 'bleacher') {
    sh(5, 7);
    if (k === 'cpillar') { ctx.fillStyle = '#9a9ea4'; ctx.fillRect(o.x, o.y, o.w, o.h); ctx.fillStyle = '#e8b70a'; ctx.fillRect(o.x, o.y + o.h - 10, o.w, 10); ctx.fillStyle = '#1a1a1a'; for (let i = 0; i < o.w; i += 10) ctx.fillRect(o.x + i, o.y + o.h - 10, 5, 10); return true; }
    if (k === 'barrier') { ctx.fillStyle = '#c9c9c4'; ctx.fillRect(o.x, o.y, o.w, o.h); ctx.fillStyle = '#ff8a3c'; for (let i = 0; i < (horiz ? o.w : o.h); i += 24) horiz ? ctx.fillRect(o.x + i, o.y + 3, 10, o.h - 6) : ctx.fillRect(o.x + 3, o.y + i, o.w - 6, 10); return true; }
    if (k === 'planter') { ctx.fillStyle = '#8a8478'; ctx.fillRect(o.x, o.y, o.w, o.h); ctx.fillStyle = '#2a4a22'; ctx.fillRect(o.x + 5, o.y + 5, o.w - 10, o.h - 10); ctx.fillStyle = Theme.xmas ? snowInk(0.85) : 'rgba(120,190,90,0.35)'; ctx.fillRect(o.x + 5, o.y + 5, o.w - 10, (o.h - 10) * 0.5); return true; }
    ctx.fillStyle = '#5c6670'; ctx.fillRect(o.x, o.y, o.w, o.h);     // bleachers: stepped rows
    ctx.fillStyle = '#7a8692'; const n = 5; for (let i = 0; i < n; i++) horiz ? ctx.fillRect(o.x, o.y + i * o.h / n, o.w, o.h / n - 3) : ctx.fillRect(o.x + i * o.w / n, o.y, o.w / n - 3, o.h);
    return true;
  }
  if (k === 'statue') {
    shadow(ctx, o.x + 6, o.y + 8, o.r * 1.1, 1);
    disc(ctx, o.x, o.y, o.r, '#7d8690', '#5a626c'); disc(ctx, o.x, o.y, o.r * 0.55, '#4f6f62', '#3a5248');
    ctx.fillStyle = snowInk(0.85); ctx.beginPath(); ctx.ellipse(o.x - 4, o.y - o.r * 0.3, o.r * 0.4, o.r * 0.18, 0, 0, 6.3); ctx.fill();
    return true;
  }
  return false;
}

function drawStageDecor(ctx, d) {
  const k = d.kind;
  if (k === 'crack') {
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.5; ctx.beginPath();
    let x = d.x, y = d.y; ctx.moveTo(x, y);
    for (let i = 0; i < 5; i++) { x += Math.cos(d.a + i) * 10 * d.s; y += Math.sin(d.a + i * 1.7) * 7 * d.s; ctx.lineTo(x, y); }
    ctx.stroke(); return true;
  }
  if (k === 'sawdust') { ctx.fillStyle = 'rgba(240,200,140,0.5)'; ctx.beginPath(); ctx.ellipse(d.x, d.y, 16 * d.s, 7 * d.s, d.a, 0, 6.3); ctx.fill(); return true; }
  if (k === 'scuff') { ctx.fillStyle = 'rgba(60,35,15,0.22)'; ctx.beginPath(); ctx.ellipse(d.x, d.y, 15 * d.s, 1.6 * d.s, d.a, 0, 6.3); ctx.fill(); return true; }
  if (k === 'bolt') { disc(ctx, d.x, d.y, 3 * d.s, '#9aa0a8', '#5a6068'); return true; }
  if (k === 'block') { ctx.fillStyle = ['#c8102e', '#2b6fd8', '#ffd166', '#1e8f4e'][Math.floor(d.a) % 4]; ctx.fillRect(d.x - 5, d.y - 5, 10, 10); ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(d.x - 5, d.y - 5, 10, 3); return true; }
  if (k === 'slush') { ctx.fillStyle = 'rgba(200,210,220,0.45)'; ctx.beginPath(); ctx.ellipse(d.x, d.y, 18 * d.s, 8 * d.s, d.a, 0, 6.3); ctx.fill(); return true; }
  if (k === 'oil') { ctx.fillStyle = 'rgba(15,15,25,0.5)'; ctx.beginPath(); ctx.ellipse(d.x, d.y, 14 * d.s, 9 * d.s, d.a, 0, 6.3); ctx.fill(); ctx.fillStyle = 'rgba(140,90,200,0.25)'; ctx.beginPath(); ctx.ellipse(d.x - 3, d.y - 2, 6 * d.s, 3 * d.s, d.a, 0, 6.3); ctx.fill(); return true; }
  if (k === 'cart') {                                            // abandoned shopping cart
    ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(d.a);
    ctx.strokeStyle = '#aab2ba'; ctx.lineWidth = 1.5; ctx.strokeRect(-10, -7, 20, 14);
    for (let i = -6; i <= 6; i += 4) { ctx.beginPath(); ctx.moveTo(i, -7); ctx.lineTo(i, 7); ctx.stroke(); }
    ctx.fillStyle = '#c8102e'; ctx.fillRect(10, -7, 3, 14); ctx.restore(); return true;
  }
  if (k === 'mushroom') { ctx.fillStyle = '#efe6d0'; ctx.fillRect(d.x - 1.5, d.y - 2, 3, 6); ctx.fillStyle = '#c8102e'; ctx.beginPath(); ctx.arc(d.x, d.y - 2, 5 * d.s, Math.PI, 0); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(d.x - 2, d.y - 5, 2, 2); return true; }
  return false;
}

function stageLights(hole, glow, g, vis, t) {
  for (const o of g.obstacles) {
    const cx = o.shape === 'circle' ? o.x : o.x + o.w / 2, cy = o.shape === 'circle' ? o.y : o.y + o.h / 2;
    if (!vis(cx, cy, 160)) continue;
    if (o.kind === 'hut') { hole && hole(o.x + o.w * 0.12, o.y + o.h * 0.4, 90, 0.7); glow && glow('#ffd98a', o.x + o.w * 0.15, o.y + o.h * 0.4, 40, 0.4); }
    else if (o.kind === 'pillar') { hole && hole(o.x, o.y - o.r * 2.5, 150, 0.85); glow && glow('#ffe9a0', o.x, o.y - o.r * 2.7, 45, 0.4); }
    else if (o.kind === 'car' && o.alarmT > 0) {
      const f = Math.floor(t * 6) % 2;
      hole && hole(cx, cy, 160, 0.9); glow && glow(f ? '#ff3030' : '#3080ff', cx, cy, 120, 0.45);
    } else if (o.cane && Theme.xmas) { glow && glow('#ff8a9a', o.x, o.y - o.r, o.r * 2, 0.12); }
  }
}
