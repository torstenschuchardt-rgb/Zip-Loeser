// ==UserScript==
// @name         Zip-Löser (LinkedIn)
// @namespace    https://github.com/torstenschuchardt-rgb/Zip-Loeser
// @version      1.0
// @description  Liest das LinkedIn-Zip-Feld aus, löst es per Backtracking und zeigt den Pfad als Overlay
// @match        https://www.linkedin.com/games/zip*
// @grant        none
// @run-at       document-idle
// ==/UserScript==

(function () {
  'use strict';

  function solveZip(R, C, nums, walls) {
    const N = R * C;
    const nb = Array.from({length: N}, () => []);
    for (let i = 0; i < N; i++) {
      const r = Math.floor(i / C), c = i % C;
      const cand = [[r-1,c,'T','B'],[r+1,c,'B','T'],[r,c-1,'L','R'],[r,c+1,'R','L']];
      for (const [rr, cc, s, o] of cand) {
        if (rr < 0 || rr >= R || cc < 0 || cc >= C) continue;
        const j = rr * C + cc;
        if (walls[i] && walls[i].has(s)) continue;
        if (walls[j] && walls[j].has(o)) continue;
        nb[i].push(j);
      }
    }
    const numAt = new Array(N).fill(0);
    let maxNum = 0, start = -1, end = -1;
    for (const k in nums) { numAt[k] = nums[k]; if (nums[k] > maxNum) { maxNum = nums[k]; end = +k; } if (nums[k] === 1) start = +k; }
    if (start < 0) return null;
    // Paritätscheck (Schachbrettfärbung) gegen unlösbare Endlossuchen
    const col = i => (Math.floor(i / C) + i % C) & 1;
    if (N % 2 === 0 && col(start) === col(end)) return null;
    if (N % 2 === 1) { let black = 0; for (let i = 0; i < N; i++) black += col(i) === 0; const maj = black * 2 > N ? 0 : 1; if (col(start) !== maj || col(end) !== maj) return null; }
    const vis = new Uint8Array(N), path = [start];
    vis[start] = 1;
    const stack = new Int32Array(N);
    function ok(head) {
      // Grad-Check: jedes freie Feld braucht 2 Ausgänge (Endfeld 1)
      for (let i = 0; i < N; i++) {
        if (vis[i]) continue;
        let d = 0;
        for (const j of nb[i]) if (!vis[j] || j === head) d++;
        if (d < (i === end ? 1 : 2)) {
          // Ein Feld mit Grad 1 darf nur Nachbar des Kopfes sein und muss dann Endfeld sein
          return false;
        }
      }
      // Zusammenhang
      let cnt = 0, sp = 0, seen = new Uint8Array(N);
      stack[sp++] = head; seen[head] = 1;
      while (sp) { const x = stack[--sp]; for (const j of nb[x]) if (!vis[j] && !seen[j]) { seen[j] = 1; cnt++; stack[sp++] = j; } }
      return cnt === N - path.length;
    }
    function dfs(head, next) {
      if (path.length === N) return head === end;
      const cands = [];
      for (const j of nb[head]) {
        if (vis[j]) continue;
        let d = 0; for (const k of nb[j]) if (!vis[k]) d++;
        cands.push([d, j]);
      }
      cands.sort((a, b) => a[0] - b[0]);
      for (const [, j] of cands) {
        if (numAt[j] && numAt[j] !== next) continue;
        if (j === end && path.length !== N - 1) continue;
        vis[j] = 1; path.push(j);
        if (ok(j) && dfs(j, numAt[j] ? next + 1 : next)) return true;
        vis[j] = 0; path.pop();
      }
      return false;
    }
    return dfs(start, 2) ? path.slice() : null;
  }


  // ---------- Feld auslesen ----------
  function readBoard() {
    const grid = document.querySelector('[data-testid="interactive-grid"]');
    if (!grid) return null;
    const cells = [...grid.querySelectorAll('[data-cell-idx]')]
      .sort((a, b) => a.dataset.cellIdx - b.dataset.cellIdx);
    const N = cells.length;
    if (!N) return null;
    // Zeilen/Spalten: aus den Positionen der Zellen bestimmen (robust gegen Klassennamen)
    const tops = new Set(cells.map(c => Math.round(c.getBoundingClientRect().top)));
    const R = tops.size, C = Math.round(N / R);
    if (R * C !== N) return null;

    const nums = {};
    cells.forEach((c, i) => {
      const m = (c.getAttribute('aria-label') || '').match(/\d+/) || (c.innerText || '').trim().match(/^\d+$/);
      if (m) nums[i] = parseInt(m[0], 10);
    });

    const walls = cells.map(detectWalls);
    return { grid, cells, R, C, nums, walls };
  }

  // Wände: dicke Rahmen (>=3px) oder schmale, deckende Balken am Zellrand
  function alpha(col) {
    if (!col || col === 'transparent') return 0;
    const m = col.match(/rgba?\(([^)]+)\)/);
    if (!m) return 1;
    const p = m[1].split(/[ ,\/]+/).filter(Boolean);
    return p.length > 3 ? parseFloat(p[3]) : 1;
  }
  function detectWalls(cell) {
    const set = new Set();
    const cr = cell.getBoundingClientRect();
    const sides = ['Top', 'Right', 'Bottom', 'Left'], key = { Top: 'T', Right: 'R', Bottom: 'B', Left: 'L' };
    const els = [cell, ...cell.querySelectorAll('*')];
    for (const el of els) {
      for (const pseudo of [null, '::before', '::after']) {
        const s = getComputedStyle(el, pseudo);
        if (pseudo && (s.content === 'none' || s.content === 'normal')) continue;
        if (s.display === 'none' || s.visibility === 'hidden') continue;
        const round = /(^|\s)(50|100)%/.test(s.borderRadius);
        // 1) dicke Rahmen
        if (!round) {
          for (const d of sides) {
            const w = parseFloat(s['border' + d + 'Width']) || 0;
            if (w >= 3 && s['border' + d + 'Style'] !== 'none' && alpha(s['border' + d + 'Color']) > 0.5) set.add(key[d]);
          }
        }
        // 2) schmale deckende Balken am Rand
        if (round || alpha(s.backgroundColor) < 0.5) continue;
        let x, y, w, h;
        if (pseudo) {
          w = parseFloat(s.width); h = parseFloat(s.height);
          if (!(w > 0 && h > 0) || s.position !== 'absolute') continue;
          const t = parseFloat(s.top), l = parseFloat(s.left), b = parseFloat(s.bottom), r = parseFloat(s.right);
          const er = el.getBoundingClientRect();
          x = er.left - cr.left + (isNaN(l) ? er.width - (isNaN(r) ? 0 : r) - w : l);
          y = er.top - cr.top + (isNaN(t) ? er.height - (isNaN(b) ? 0 : b) - h : t);
        } else {
          if (el === cell) continue;
          const r = el.getBoundingClientRect();
          x = r.left - cr.left; y = r.top - cr.top; w = r.width; h = r.height;
        }
        const tol = 0.25;
        if (h <= cr.height * tol && w >= cr.width * 0.5) {
          if (y + h / 2 < cr.height * 0.3) set.add('T');
          else if (y + h / 2 > cr.height * 0.7) set.add('B');
        } else if (w <= cr.width * tol && h >= cr.height * 0.5) {
          if (x + w / 2 < cr.width * 0.3) set.add('L');
          else if (x + w / 2 > cr.width * 0.7) set.add('R');
        }
      }
    }
    return set;
  }

  // ---------- Overlay ----------
  const NS = 'http://www.w3.org/2000/svg';
  let svg = null, lastBoard = null, lastPath = null, visible = true;

  function draw() {
    if (!lastBoard || !lastPath) return;
    const { grid, cells, R, C, walls } = lastBoard;
    if (getComputedStyle(grid).position === 'static') grid.style.position = 'relative';
    if (!svg || !svg.isConnected) {
      svg = document.createElementNS(NS, 'svg');
      svg.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:50;overflow:visible';
      grid.appendChild(svg);
    }
    svg.style.display = visible ? '' : 'none';
    svg.innerHTML = '';
    const gr = grid.getBoundingClientRect();
    const ctr = i => { const r = cells[i].getBoundingClientRect(); return [r.left - gr.left + r.width / 2, r.top - gr.top + r.height / 2]; };
    const cw = cells[0].getBoundingClientRect().width;

    // erkannte Wände rot markieren (zur Kontrolle)
    cells.forEach((c, i) => {
      const r = c.getBoundingClientRect(), x0 = r.left - gr.left, y0 = r.top - gr.top;
      for (const s of walls[i]) {
        const l = document.createElementNS(NS, 'line');
        const seg = { T: [x0, y0, x0 + r.width, y0], B: [x0, y0 + r.height, x0 + r.width, y0 + r.height], L: [x0, y0, x0, y0 + r.height], R: [x0 + r.width, y0, x0 + r.width, y0 + r.height] }[s];
        l.setAttribute('x1', seg[0]); l.setAttribute('y1', seg[1]); l.setAttribute('x2', seg[2]); l.setAttribute('y2', seg[3]);
        l.setAttribute('stroke', 'red'); l.setAttribute('stroke-width', 3); l.setAttribute('stroke-dasharray', '4 3');
        svg.appendChild(l);
      }
    });

    const pl = document.createElementNS(NS, 'polyline');
    pl.setAttribute('points', lastPath.map(i => ctr(i).join(',')).join(' '));
    pl.setAttribute('fill', 'none');
    pl.setAttribute('stroke', 'rgba(0,160,255,0.55)');
    pl.setAttribute('stroke-width', Math.max(6, cw * 0.28));
    pl.setAttribute('stroke-linecap', 'round');
    pl.setAttribute('stroke-linejoin', 'round');
    svg.appendChild(pl);

    // Schrittnummern klein in jede Zelle
    lastPath.forEach((i, k) => {
      const [x, y] = ctr(i);
      const t = document.createElementNS(NS, 'text');
      t.setAttribute('x', x + cw * 0.3); t.setAttribute('y', y - cw * 0.25);
      t.setAttribute('font-size', Math.max(9, cw * 0.18)); t.setAttribute('fill', '#0a66c2');
      t.setAttribute('font-family', 'sans-serif'); t.setAttribute('text-anchor', 'middle');
      t.textContent = k + 1;
      svg.appendChild(t);
    });
  }

  function solve() {
    const b = readBoard();
    if (!b) { status('Kein Spielfeld gefunden'); return; }
    status('Löse ' + b.R + 'x' + b.C + ' …');
    setTimeout(() => {
      const t0 = performance.now();
      const p = solveZip(b.R, b.C, b.nums, b.walls);
      const dt = Math.round(performance.now() - t0);
      const nw = b.walls.reduce((a, s) => a + s.size, 0);
      console.log('[Zip-Löser]', { R: b.R, C: b.C, nums: b.nums, walls: b.walls.map(s => [...s].join('')), path: p, ms: dt });
      if (!p) { status('Keine Lösung gefunden (' + nw + ' Wandseiten erkannt, Wanderkennung prüfen)'); return; }
      lastBoard = b; lastPath = p; visible = true;
      draw();
      status('Gelöst in ' + dt + ' ms, ' + nw + ' Wandseiten erkannt');
    }, 10);
  }

  // ---------- Bedienleiste ----------
  let bar, msg;
  function status(t) { if (msg) msg.textContent = t; }
  function ui() {
    if (bar) return;
    bar = document.createElement('div');
    bar.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:99999;background:#1d2226;color:#fff;font:13px sans-serif;padding:8px 10px;border-radius:8px;box-shadow:0 2px 8px rgba(0,0,0,.4);display:flex;gap:8px;align-items:center';
    const mk = (txt, fn) => { const b = document.createElement('button'); b.textContent = txt; b.style.cssText = 'background:#0a66c2;color:#fff;border:0;border-radius:5px;padding:4px 10px;cursor:pointer;font:inherit'; b.onclick = fn; bar.appendChild(b); return b; };
    mk('Lösen', solve);
    mk('Ein/Aus', () => { visible = !visible; if (svg) svg.style.display = visible ? '' : 'none'; });
    msg = document.createElement('span'); msg.textContent = 'Zip-Löser bereit (Alt+Z)';
    bar.appendChild(msg);
    document.body.appendChild(bar);
  }

  document.addEventListener('keydown', e => { if (e.altKey && (e.key === 'z' || e.key === 'Z')) { e.preventDefault(); solve(); } });
  window.addEventListener('resize', () => draw());

  // LinkedIn ist eine SPA: warten, bis das Feld da ist, dann einmal automatisch lösen
  let auto = false;
  const mo = new MutationObserver(() => {
    if (!document.body) return;
    ui();
    const g = document.querySelector('[data-testid="interactive-grid"] [data-cell-idx]');
    if (g && !auto) { auto = true; setTimeout(solve, 500); }
    if (!g) auto = false;
    if (lastBoard && svg && !svg.isConnected) draw();
  });
  mo.observe(document.documentElement, { childList: true, subtree: true });
})();