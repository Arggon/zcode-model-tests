// ============================================================================
// 20_atlas.js — procedural texture atlas (colour + emissive) + tile registry
// One 2048² canvas holds 32×32 tiles of 64px; each tile's live content is the
// central 48px and the gutter replicates the tile (3×3 blit) so mip-mapping
// never bleeds across unrelated tiles.
// ============================================================================
const AT = { size: 2048, T: 64, P: 8, S: 48, cols: 32, n: 0 };
const atCanvas = document.createElement('canvas'); atCanvas.width = atCanvas.height = AT.size;
const emCanvas = document.createElement('canvas'); emCanvas.width = emCanvas.height = AT.size;
const atCtx = atCanvas.getContext('2d'), emCtx = emCanvas.getContext('2d');
const _tmp = document.createElement('canvas'); _tmp.width = _tmp.height = AT.S;
const _tctx = _tmp.getContext('2d');
atCtx.fillStyle = '#808080'; atCtx.fillRect(0, 0, AT.size, AT.size);
emCtx.fillStyle = '#000'; emCtx.fillRect(0, 0, AT.size, AT.size);

const T = {};                 // name → tile index
const TV = {};                // name → array of variant indices

function tileAdd(name, draw, ems) {
  const i = AT.n++;
  const col = i % AT.cols, row = Math.floor(i / AT.cols);
  const x0 = col * AT.T, y0 = row * AT.T;
  const g = mulberry32(0xA71A5 + i * 7919);
  const localRnd = () => g();
  _tctx.setTransform(1, 0, 0, 1, 0, 0);
  _tctx.clearRect(0, 0, AT.S, AT.S);
  _tctx.fillStyle = '#000'; _tctx.fillRect(0, 0, AT.S, AT.S);
  draw(_tctx, AT.S, localRnd);
  for (const ctx of [atCtx]) for (const dx of [-AT.P, 0, AT.S]) for (const dy of [-AT.P, 0, AT.S]) ctx.drawImage(_tmp, x0 + AT.P + dx, y0 + AT.P + dy);
  if (ems) {
    _tctx.clearRect(0, 0, AT.S, AT.S);
    ems(_tctx, AT.S, mulberry32(0xA71A5 + i * 7919));
    for (const dx of [-AT.P, 0, AT.S]) for (const dy of [-AT.P, 0, AT.S]) emCtx.drawImage(_tmp, x0 + AT.P + dx, y0 + AT.P + dy);
  }
  T[name] = i;
  return i;
}
// atlas UV for tile i at local (u,v) in [0,1] (v up)
function tileUV(i, u, v) {
  const col = i % AT.cols, row = Math.floor(i / AT.cols);
  const x0 = col * AT.T + AT.P, y0 = row * AT.T + AT.P;
  return [(x0 + 0.5 + u * (AT.S - 1)) / AT.size, 1 - (y0 + 0.5 + (1 - v) * (AT.S - 1)) / AT.size];
}

// ---- drawing helpers --------------------------------------------------------
function grain(ctx, S, rnd, n, colors, s0 = 1, s1 = 2, alpha = 0.5) {
  for (let i = 0; i < n; i++) {
    ctx.globalAlpha = alpha * (0.4 + 0.6 * rnd());
    ctx.fillStyle = colors[Math.floor(rnd() * colors.length)];
    const s = s0 + rnd() * (s1 - s0);
    ctx.fillRect(rnd() * S, rnd() * S, s, s);
  }
  ctx.globalAlpha = 1;
}
function fillC(ctx, S, col) { ctx.fillStyle = col; ctx.fillRect(0, 0, S, S); }

// ---- terrain --------------------------------------------------------------
for (let v = 0; v < 4; v++) tileAdd('schist' + v, (c, S, r) => {
  fillC(c, S, ['#55575d', '#4d4f55', '#5b5d63', '#52545a'][v]);
  grain(c, S, r, 260, ['#6a6c72', '#43454b', '#75777d', '#3c3e44'], 1, 2.4, 0.55);
  // cracks
  c.strokeStyle = 'rgba(30,32,38,0.55)'; c.lineWidth = 1;
  for (let k = 0; k < 3; k++) { c.beginPath(); let x = r() * S, y = r() * S; c.moveTo(x, y); for (let j = 0; j < 4; j++) { x += (r() - 0.5) * 22; y += (r() - 0.5) * 14; c.lineTo(x, y); } c.stroke(); }
  c.fillStyle = 'rgba(255,255,255,0.08)'; for (let k = 0; k < 6; k++) c.fillRect(r() * S, r() * S, 3 + r() * 6, 1);
});
for (let v = 0; v < 4; v++) tileAdd('soil' + v, (c, S, r) => {
  fillC(c, S, ['#6b4a33', '#5f4130', '#75543a', '#654634'][v]);
  grain(c, S, r, 240, ['#7d5c42', '#4e3527', '#8a6a4e', '#3f2a1e'], 1, 2.5, 0.6);
  c.fillStyle = 'rgba(200,180,150,0.25)'; for (let k = 0; k < 10; k++) c.fillRect(r() * S, r() * S, 2, 2);
});
for (let v = 0; v < 4; v++) tileAdd('stone' + v, (c, S, r) => {
  fillC(c, S, ['#b9b0a0', '#b1a795', '#c1b8a8', '#aba290'][v]);
  // fractured blocks
  const rows = 3;
  c.strokeStyle = 'rgba(70,60,50,0.6)'; c.lineWidth = 1.2;
  for (let ry = 0; ry <= rows; ry++) { const y = ry * S / rows + (r() - 0.5) * 3; c.beginPath(); c.moveTo(0, y); c.lineTo(S, y + (r() - 0.5) * 3); c.stroke(); }
  for (let ry = 0; ry < rows; ry++) for (let k = 0; k < 2; k++) { const x = r() * S, y = ry * S / rows; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - 0.5) * 6, y + S / rows); c.stroke(); }
  grain(c, S, r, 160, ['#9c9282', '#cfc6b6', '#8f8678', '#d8d0c2'], 1, 2.2, 0.5);
});
for (let v = 0; v < 2; v++) tileAdd('wet' + v, (c, S, r) => {
  fillC(c, S, v ? '#2b2e35' : '#31343b');
  grain(c, S, r, 220, ['#3d4048', '#23262c', '#4a4d55'], 1, 2.4, 0.6);
  c.fillStyle = 'rgba(140,170,200,0.10)'; for (let k = 0; k < 8; k++) c.fillRect(r() * S, r() * S, 6 + r() * 14, 1);
});
for (let v = 0; v < 3; v++) tileAdd('roots' + v, (c, S, r) => {
  fillC(c, S, '#b4aa98'); grain(c, S, r, 120, ['#9c9282', '#cfc6b6'], 1, 2, 0.5);
  c.strokeStyle = ['#4a2e1c', '#3e2617', '#573823'][v]; c.lineCap = 'round';
  for (let k = 0; k < 5; k++) { c.lineWidth = 1.4 + r() * 1.8; c.beginPath(); let x = r() * S; c.moveTo(x, 0); for (let j = 0; j < 5; j++) { x += (r() - 0.5) * 8; c.lineTo(x, (j + 1) * S / 5); } c.stroke(); }
});
tileAdd('pilings', (c, S, r) => {
  fillC(c, S, '#2a211a');
  for (let x = 0; x < S; x += 6) { c.fillStyle = ['#2f251d', '#3a2d23', '#251c16', '#332820'][Math.floor(r() * 4)]; c.fillRect(x + 1, 0, 4.5, S); c.fillStyle = 'rgba(255,255,255,0.08)'; c.fillRect(x + 1, 0, 1, S); c.fillStyle = 'rgba(0,0,0,0.4)'; c.fillRect(x + 5, 0, 1, S); }
});
tileAdd('mossTop', (c, S, r) => { fillC(c, S, '#5a6a3a'); grain(c, S, r, 220, ['#6c7d46', '#4a5a2e', '#7d8d52', '#3e4c26'], 1, 2.5, 0.6); });

// ---- ground / streets -------------------------------------------------------
tileAdd('asphalt', (c, S, r) => { fillC(c, S, '#2d2e33'); grain(c, S, r, 240, ['#383a40', '#26272c', '#42444a', '#1f2024'], 1, 2, 0.5); });
function roadTile(side, ew) {             // side: -1 sidewalk at low side, +1 at high side; ew: east-west road
  return (c, S, r) => {
    fillC(c, S, '#2d2e33');
    c.fillStyle = '#8f9094'; c.fillRect(0, 0, S, S);
    // asphalt portion
    c.fillStyle = '#2e2f34';
    if (!ew) c.fillRect(side < 0 ? 12 : 0, 0, S - 12, S); else c.fillRect(0, side < 0 ? 12 : 0, S, S - 12);
    // curb
    c.fillStyle = '#b4b5b8';
    if (!ew) c.fillRect(side < 0 ? 11 : S - 12, 0, 1.5, S); else c.fillRect(0, side < 0 ? 11 : S - 12, S, 1.5);
    // sidewalk joints
    c.fillStyle = 'rgba(0,0,0,0.18)';
    if (!ew) c.fillRect(side < 0 ? 0 : S - 12, 23, 12, 1); else c.fillRect(23, side < 0 ? 0 : S - 12, 1, 12);
    // centre line (dashed yellow half on the opposite edge)
    c.fillStyle = '#c9a43a';
    if (!ew) c.fillRect(side < 0 ? S - 1.6 : 0, 4, 1.6, 18); else c.fillRect(4, side < 0 ? S - 1.6 : 0, 18, 1.6);
    // grain
    c.globalAlpha = 0.5; for (let i = 0; i < 120; i++) { c.fillStyle = ['#383a40', '#26272c', '#42444a'][Math.floor(r() * 3)]; c.fillRect(r() * S, r() * S, 1.4, 1.4); } c.globalAlpha = 1;
  };
}
tileAdd('roadL_ns', roadTile(-1, false)); tileAdd('roadR_ns', roadTile(1, false));
tileAdd('roadN_ew', roadTile(-1, true)); tileAdd('roadS_ew', roadTile(1, true));
tileAdd('xwalk_ns', (c, S) => { fillC(c, S, '#2d2e33'); c.fillStyle = '#8e9094'; for (let x = 3; x < S; x += 8) c.fillRect(x, 6, 4, S - 12); });
tileAdd('xwalk_ew', (c, S) => { fillC(c, S, '#2d2e33'); c.fillStyle = '#8e9094'; for (let y = 3; y < S; y += 8) c.fillRect(6, y, S - 12, 4); });
tileAdd('cobble', (c, S, r) => {
  fillC(c, S, '#4a4742');
  for (let y = 0; y < S; y += 7) for (let x = -3; x < S; x += 9) {
    const ox = ((y / 7) % 2) * 4; c.fillStyle = ['#5e5a53', '#6a655d', '#55514b', '#736d64'][Math.floor(r() * 4)];
    c.beginPath(); c.ellipse(x + ox + 4, y + 3.5, 3.6, 2.6, 0, 0, TAU); c.fill();
  }
  c.fillStyle = 'rgba(0,0,0,0.25)'; for (let y = 6; y < S; y += 7) c.fillRect(0, y, S, 1);
});
tileAdd('plaza', (c, S, r) => { fillC(c, S, '#9a9690'); c.fillStyle = 'rgba(0,0,0,0.14)'; for (let k = 0; k <= 2; k++) { c.fillRect(k * S / 2, 0, 1, S); c.fillRect(0, k * S / 2, S, 1); } grain(c, S, r, 120, ['#a8a49e', '#8c8882'], 1, 2, 0.4); });
tileAdd('plazaDark', (c, S, r) => { fillC(c, S, '#5c5a58'); grain(c, S, r, 140, ['#666462', '#524f4d'], 1, 2, 0.4); });
tileAdd('redStep', (c, S, r) => { fillC(c, S, '#d42a2c'); grain(c, S, r, 80, ['#e04040', '#c02022'], 1, 2, 0.4); c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(0, S - 4, S, 4); });
tileAdd('sidewalk', (c, S, r) => { fillC(c, S, '#9c9c9a'); c.fillStyle = 'rgba(0,0,0,0.16)'; c.fillRect(S / 2, 0, 1, S); c.fillRect(0, S / 2, S, 1); grain(c, S, r, 120, ['#a8a8a6', '#8e8e8c'], 1, 2, 0.35); });
tileAdd('pier', (c, S, r) => {
  fillC(c, S, '#6a5a48');
  for (let y = 0; y < S; y += 6) { c.fillStyle = ['#73624f', '#625340', '#7b6a55', '#5a4b3a'][Math.floor(r() * 4)]; c.fillRect(0, y, S, 5.4); c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(0, y + 5.4, S, 0.8); }
});
tileAdd('pierConc', (c, S, r) => { fillC(c, S, '#8a8884'); grain(c, S, r, 160, ['#94928e', '#7c7a76', '#9e9c98'], 1, 2, 0.45); c.fillStyle = 'rgba(0,0,0,0.2)'; c.fillRect(0, 0, S, 1); });
for (let v = 0; v < 4; v++) tileAdd('grass' + v, (c, S, r) => {
  fillC(c, S, ['#41682f', '#3c6029', '#477035', '#3a5d2a'][v]);
  grain(c, S, r, 260, ['#4f7a3a', '#2f4f22', '#5a8842', '#355826', '#6a9348'], 1, 2.4, 0.6);
});
tileAdd('lawn', (c, S, r) => { fillC(c, S, '#5f8a3c'); grain(c, S, r, 200, ['#6c9846', '#527a34', '#7aa450'], 1, 2.2, 0.55); });
for (let v = 0; v < 3; v++) tileAdd('leaves' + v, (c, S, r) => {
  fillC(c, S, ['#8a5a2a', '#a0642a', '#7a4e28'][v]);
  grain(c, S, r, 300, ['#c8782a', '#e0a030', '#a04422', '#d8682a', '#6a3a1a', '#c0502a'], 1.4, 3, 0.7);
});
tileAdd('path', (c, S, r) => { fillC(c, S, '#b8ab92'); grain(c, S, r, 200, ['#c4b89f', '#a89b83', '#cdc2aa'], 1, 2.2, 0.5); });
tileAdd('poolBlack', (c, S, r) => { fillC(c, S, '#07090c'); grain(c, S, r, 60, ['#10141a', '#0a0d11'], 2, 5, 0.4); });
tileAdd('mulch', (c, S, r) => { fillC(c, S, '#4a3624'); grain(c, S, r, 200, ['#5a4430', '#3a2a1a', '#66503a'], 1, 2.5, 0.6); });

// ---- roofs -----------------------------------------------------------------
for (let v = 0; v < 3; v++) tileAdd('roofTar' + v, (c, S, r) => { fillC(c, S, ['#3a3836', '#343230', '#403d3a'][v]); grain(c, S, r, 220, ['#4a4845', '#2a2826', '#55524f', '#5c5650'], 1, 3, 0.5); c.fillStyle = 'rgba(0,0,0,0.25)'; for (let k = 0; k < 3; k++) c.fillRect(r() * S, r() * S, 10 + r() * 20, 1); });
tileAdd('roofGravel', (c, S, r) => { fillC(c, S, '#9a9690'); grain(c, S, r, 320, ['#aaa6a0', '#88847e', '#b8b4ae'], 1, 2.2, 0.6); });
tileAdd('roofGreen', (c, S, r) => { fillC(c, S, '#5c7a3a'); grain(c, S, r, 260, ['#6c8c46', '#4c6a2e', '#7c9a52', '#a0a050'], 1, 2.4, 0.6); });
tileAdd('roofLight', (c, S, r) => { fillC(c, S, '#c8c6c0'); grain(c, S, r, 160, ['#d2d0ca', '#b8b6b0'], 1, 2, 0.4); c.fillStyle = 'rgba(0,0,0,0.12)'; c.fillRect(0, S / 2, S, 1); });
tileAdd('copper', (c, S, r) => { fillC(c, S, '#5f9a86'); grain(c, S, r, 240, ['#6fae98', '#4f8a76', '#7fbfa8', '#487a68'], 1, 2.4, 0.6); });
tileAdd('mottle', (c, S, r) => { fillC(c, S, '#c0c0c0'); grain(c, S, r, 300, ['#d0d0d0', '#a8a8a8', '#dcdcdc', '#989898'], 1, 3, 0.45); });
tileAdd('silver', (c, S, r) => { fillC(c, S, '#d8dde2'); c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(0, 0, S, 2); c.fillRect(0, S / 2, S, 1); c.fillStyle = 'rgba(0,0,0,0.18)'; c.fillRect(0, S / 2 + 1, S, 1); c.fillRect(0, S - 2, S, 2); });
tileAdd('limestonePlain', (c, S, r) => { fillC(c, S, '#d4cfc4'); c.fillStyle = 'rgba(0,0,0,0.10)'; for (let y = 0; y < S; y += 8) c.fillRect(0, y, S, 1); c.fillStyle = 'rgba(255,255,255,0.10)'; for (let y = 1; y < S; y += 8) c.fillRect(0, y, S, 1); grain(c, S, r, 120, ['#dcd7cc', '#c8c3b8'], 1, 2, 0.4); });
tileAdd('granitePed', (c, S, r) => {
  fillC(c, S, '#b6a898');
  for (let y = 0; y < S; y += 8) { c.fillStyle = 'rgba(0,0,0,0.22)'; c.fillRect(0, y, S, 1); const off = ((y / 8) % 2) * 12; c.fillStyle = 'rgba(0,0,0,0.18)'; for (let x = off; x < S; x += 24) c.fillRect(x, y, 1, 8); }
  grain(c, S, r, 160, ['#c2b4a4', '#a89888', '#bfb0a0'], 1, 2, 0.4);
});
tileAdd('bridgeGranite', (c, S, r) => {
  fillC(c, S, '#c9c0ae');
  for (let y = 0; y < S; y += 12) { c.fillStyle = 'rgba(60,50,40,0.35)'; c.fillRect(0, y, S, 1.2); const off = ((y / 12) % 2) * 12; for (let x = off; x < S; x += 24) { c.fillStyle = 'rgba(60,50,40,0.3)'; c.fillRect(x, y, 1.2, 12); } c.fillStyle = 'rgba(255,255,255,0.14)'; c.fillRect(0, y + 1.2, S, 1); }
  grain(c, S, r, 180, ['#d4cbb9', '#bcb3a1', '#d0c6b4'], 1, 2, 0.45);
});
tileAdd('bridgeGraniteDark', (c, S, r) => {
  fillC(c, S, '#8f8778');
  for (let y = 0; y < S; y += 12) { c.fillStyle = 'rgba(30,25,20,0.5)'; c.fillRect(0, y, S, 1.4); const off = ((y / 12) % 2) * 12; for (let x = off; x < S; x += 24) { c.fillStyle = 'rgba(30,25,20,0.45)'; c.fillRect(x, y, 1.4, 12); } }
  grain(c, S, r, 160, ['#9a9282', '#827a6c'], 1, 2, 0.5);
});
tileAdd('deckRoad', (c, S, r) => { fillC(c, S, '#2e2f34'); grain(c, S, r, 120, ['#383a40', '#26272c'], 1, 2, 0.5); c.fillStyle = '#cfd0d2'; c.fillRect(0, 22, S, 2); });
tileAdd('boardwalk', (c, S, r) => { fillC(c, S, '#7a6248'); for (let x = 0; x < S; x += 5) { c.fillStyle = ['#846a4e', '#6e563e', '#8c7054'][Math.floor(r() * 3)]; c.fillRect(x, 0, 4.4, S); } c.fillStyle = 'rgba(0,0,0,0.3)'; for (let x = 4; x < S; x += 5) c.fillRect(x, 0, 0.8, S); });
tileAdd('steel', (c, S, r) => { fillC(c, S, '#6a6e74'); grain(c, S, r, 120, ['#767a80', '#5c6066'], 1, 2, 0.4); c.fillStyle = 'rgba(255,255,255,0.15)'; c.fillRect(0, 0, S, 1); });
tileAdd('white', (c, S) => fillC(c, S, '#ffffff'));
tileAdd('black', (c, S) => fillC(c, S, '#101010'));

// ---- facades (grayscale walls tinted by vertex colour; emissive = lit windows) --
const FACADE_STYLES = {
  brick:     { cols: 3, rows: 3, win: [0.30, 0.26], wall: 'brick', lit: 'warm' },
  brown:     { cols: 2, rows: 3, win: [0.36, 0.30], wall: 'brown', lit: 'warm' },
  limestone: { cols: 2, rows: 3, win: [0.40, 0.30], wall: 'lime', lit: 'warmWhite' },
  office:    { cols: 4, rows: 2, band: true, win: [0.84, 0.42], wall: 'conc', lit: 'white' },
  glass:     { cols: 6, rows: 6, win: [0.84, 0.80], wall: 'mullion', glass: '#8ea2b8', lit: 'white' },
  darkglass: { cols: 6, rows: 6, win: [0.84, 0.80], wall: 'mullion', glass: '#3a4552', lit: 'cool' },
  white:     { cols: 3, rows: 3, win: [0.44, 0.34], wall: 'white', lit: 'white' },
  warehouse: { cols: 2, rows: 2, win: [0.56, 0.56], arched: true, wall: 'brick', lit: 'warm' },
  deco:      { cols: 3, rows: 4, win: [0.26, 0.34], wall: 'deco', lit: 'warmWhite' },
};
function drawWall(c, S, kind, r) {
  switch (kind) {
    case 'brick': case 'brown': {
      const bh = kind === 'brick' ? 4 : 6, bw = kind === 'brick' ? 12 : 16;
      fillC(c, S, '#9a9a9a');
      for (let y = 0, row = 0; y < S; y += bh, row++) {
        for (let x = -((row % 2) * bw / 2); x < S; x += bw) {
          c.fillStyle = `rgb(${150 + Math.floor(r() * 50)},${150 + Math.floor(r() * 50)},${150 + Math.floor(r() * 50)})`;
          c.fillRect(x + 0.6, y + 0.6, bw - 1.2, bh - 1.2);
        }
      }
      c.fillStyle = 'rgba(60,60,60,0.55)'; for (let y = 0; y < S; y += bh) c.fillRect(0, y, S, 0.8);
      break;
    }
    case 'lime': {
      fillC(c, S, '#e8e4dc'); c.fillStyle = 'rgba(0,0,0,0.10)'; for (let y = 0; y < S; y += 8) c.fillRect(0, y, S, 1);
      for (let k = 0; k < 60; k++) { c.fillStyle = 'rgba(0,0,0,0.06)'; c.fillRect(r() * S, r() * S, 3, 2); }
      break;
    }
    case 'conc': { fillC(c, S, '#c4c2be'); grain(c, S, r, 100, ['#cfcdc9', '#b4b2ae'], 2, 4, 0.4); break; }
    case 'mullion': { fillC(c, S, '#8a8a8a'); break; }
    case 'white': { fillC(c, S, '#f0f0ee'); grain(c, S, r, 60, ['#ffffff', '#e2e2e0'], 2, 4, 0.35); break; }
    case 'deco': {
      fillC(c, S, '#8c8c8c');
      for (let y = 0; y < S; y += 6) { c.fillStyle = (y % 12 === 0) ? '#f4f4f4' : '#6a6a6a'; c.fillRect(0, y, S, 2.2); }
      for (let x = 0; x < S; x += 6) { c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(x, 0, 1, S); }
      break;
    }
  }
}
function windowRects(S, st) {
  const rects = [];
  if (st.band) {
    const rh = S / st.rows;
    for (let j = 0; j < st.rows; j++) { const h = rh * st.win[1], y = j * rh + (rh - h) / 2; for (let i = 0; i < st.cols; i++) { const w = S / st.cols * st.win[0]; rects.push([i * S / st.cols + (S / st.cols - w) / 2, y, w, h]); } }
    return rects;
  }
  const cw = S / st.cols, ch = S / st.rows, w = cw * st.win[0], h = ch * st.win[1];
  for (let j = 0; j < st.rows; j++) for (let i = 0; i < st.cols; i++) rects.push([i * cw + (cw - w) / 2, S - (j + 1) * ch + (ch - h) / 2, w, h]);
  return rects;
}
function windowPath(c, x, y, w, h, arched) {
  c.beginPath();
  if (arched) { c.moveTo(x, y + h); c.lineTo(x, y + w / 2); c.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0); c.lineTo(x + w, y + h); c.closePath(); }
  else c.rect(x, y, w, h);
}
const LIT_COLS = { warm: ['#ffd08a', '#ffc070', '#ffe0b0', '#ffb860', '#fff0d0'], warmWhite: ['#ffe6c0', '#fff2dc', '#ffd8a0', '#ffffff'], white: ['#ffffff', '#f4f8ff', '#ffe9c8', '#eef4ff'], cool: ['#e8f2ff', '#d0e4ff', '#ffffff', '#ffe0b0'] };
function facadeTile(styleName, variant) {
  const st = FACADE_STYLES[styleName];
  const r = mulberry32(0xFACADE + styleName.length * 977 + variant * 131 + styleName.charCodeAt(0) * 31);
  const rects = windowRects(AT.S, st);
  const frac = (variant % 16) / 15;
  const lit = rects.map(() => r() < frac);
  const bright = rects.map(() => 0.75 + r() * 0.25);
  const cols = rects.map(() => LIT_COLS[st.lit][Math.floor(r() * LIT_COLS[st.lit].length)]);
  const floorLit = [];  // for glass: whole-floor lighting
  if (st.wall === 'mullion') for (let j = 0; j < st.rows; j++) floorLit[j] = r() < frac * 1.1;
  return {
    draw: (c, S) => {
      drawWall(c, S, st.wall, r);
      if (st.glass) {
        rects.forEach((rc, k) => {
          const j = Math.floor(k / st.cols), i = k % st.cols;
          c.fillStyle = st.glass; c.fillRect(rc[0], rc[1], rc[2], rc[3]);
          // sky reflection gradient: brighter toward the top of each pane
          const g = c.createLinearGradient(0, rc[1], 0, rc[1] + rc[3]); g.addColorStop(0, 'rgba(255,255,255,0.28)'); g.addColorStop(1, 'rgba(0,0,0,0.18)');
          c.fillStyle = g; c.fillRect(rc[0], rc[1], rc[2], rc[3]);
          if ((i + j) % 2 === 0) { c.fillStyle = 'rgba(0,0,0,0.12)'; c.fillRect(rc[0], rc[1], rc[2], rc[3]); }
        });
      } else {
        rects.forEach((rc) => {
          windowPath(c, rc[0], rc[1], rc[2], rc[3], st.arched); c.fillStyle = '#161c26'; c.fill();
          // sill + reflection
          c.fillStyle = 'rgba(255,255,255,0.10)'; c.fillRect(rc[0], rc[1], rc[2], Math.max(1, rc[3] * 0.18));
          if (!st.arched) { c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(rc[0], rc[1] + rc[3], rc[2], 1); }
        });
      }
    },
    ems: (c, S) => {
      rects.forEach((rc, k) => {
        const j = Math.floor(k / st.cols);
        const isLit = st.wall === 'mullion' ? (floorLit[j] ? (k % 3 !== 1) : (lit[k] && frac > 0.02)) : lit[k];
        if (!isLit) return;
        windowPath(c, rc[0], rc[1], rc[2], rc[3], st.arched);
        c.fillStyle = cols[k]; c.globalAlpha = bright[k]; c.fill(); c.globalAlpha = 1;
      });
    }
  };
}
const FAC_STYLES = Object.keys(FACADE_STYLES);
const FAC = {};   // style → [32 tiles]
for (const s of FAC_STYLES) {
  FAC[s] = [];
  for (let v = 0; v < 32; v++) { const t = facadeTile(s, v); FAC[s].push(tileAdd(`fac_${s}_${v}`, t.draw, t.ems)); }
}
// pick a facade tile by lit fraction 0..1 (deterministic rng)
const facTile = (style, frac) => FAC[style][ri(0, 1) * 16 + clamp(Math.round(frac * 15 + rr(-1.5, 1.5)), 0, 15)];
// half-resolution facade tiles for landmarks (0.5 unit faces): 2 cols x 3 rows narrow windows
function facadeHalf(kind) {
  const r = mulberry32(0x11A7 + kind.length * 13);
  const rects = [];
  const cols = kind === 'esb' ? 2 : kind === 'wt' ? 1 : 2, rows = kind === 'wt' ? 1 : 3;
  const cw = AT.S / cols, ch = AT.S / rows;
  const w = cw * (kind === 'esb' ? 0.34 : kind === 'wt' ? 0.9 : 0.4), h = ch * (kind === 'wt' ? 0.9 : 0.5);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) rects.push([i * cw + (cw - w) / 2, j * ch + (ch - h) / 2, w, h]);
  const tiles = [];
  for (let v = 0; v < 8; v++) {
    const frac = v / 7, lit = rects.map(() => r() < frac);
    tiles.push(tileAdd(`half_${kind}_${v}`, (c, S) => {
      if (kind === 'esb') { fillC(c, S, '#e6e0d4'); c.fillStyle = 'rgba(0,0,0,0.08)'; for (let y = 0; y < S; y += 6) c.fillRect(0, y, S, 1); }
      else if (kind === 'wt') { fillC(c, S, '#8aa0b6'); const g = c.createLinearGradient(0, 0, 0, S); g.addColorStop(0, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(0,0,0,0.25)'); c.fillStyle = g; c.fillRect(0, 0, S, S); c.fillStyle = '#5a6a7a'; c.fillRect(0, 0, 1.5, S); c.fillRect(S - 1.5, 0, 1.5, S); }
      else if (kind === 'chrysler') { fillC(c, S, '#787878'); for (let y = 0; y < S; y += 8) { c.fillStyle = (y % 16 === 0) ? '#f0f0f0' : '#5a5a5a'; c.fillRect(0, y, S, 3); } }
      else { fillC(c, S, '#d8d2c6'); c.fillStyle = 'rgba(0,0,0,0.10)'; for (let y = 0; y < S; y += 8) c.fillRect(0, y, S, 1); }
      rects.forEach((rc) => {
        if (kind === 'wt') return;
        c.fillStyle = '#121820'; c.fillRect(rc[0], rc[1], rc[2], rc[3]);
        c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(rc[0], rc[1], rc[2], 1.5);
      });
    }, (c, S) => {
      rects.forEach((rc, k) => {
        if (!lit[k]) return;
        c.fillStyle = kind === 'wt' ? (k % 2 ? '#ffe6c0' : '#f4f8ff') : ['#ffe6c0', '#fff2dc', '#ffffff', '#ffd8a0'][k % 4];
        if (kind === 'wt') { c.globalAlpha = 0.32; c.fillRect(rc[0], rc[1], rc[2], rc[3]); c.globalAlpha = 1; }
        else c.fillRect(rc[0], rc[1], rc[2], rc[3]);
      });
    }));
  }
  return tiles;
}
const HFAC = { esb: facadeHalf('esb'), wt: facadeHalf('wt'), chrysler: facadeHalf('chrysler'), stone: facadeHalf('stone') };

// ---- textures --------------------------------------------------------------
let atTex = null, emTex = null;
function buildAtlasTextures(maxAniso) {
  atTex = new THREE.CanvasTexture(atCanvas); atTex.colorSpace = THREE.SRGBColorSpace;
  atTex.anisotropy = maxAniso; atTex.generateMipmaps = true; atTex.minFilter = THREE.LinearMipmapLinearFilter; atTex.magFilter = THREE.LinearFilter; atTex.wrapS = atTex.wrapT = THREE.ClampToEdgeWrapping;
  emTex = new THREE.CanvasTexture(emCanvas); emTex.colorSpace = THREE.SRGBColorSpace;
  emTex.anisotropy = maxAniso; emTex.generateMipmaps = true; emTex.minFilter = THREE.LinearMipmapLinearFilter; emTex.magFilter = THREE.LinearFilter; emTex.wrapS = emTex.wrapT = THREE.ClampToEdgeWrapping;
}
