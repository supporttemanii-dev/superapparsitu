/* Generated from modules/shared/diagram.js by modules/shared-build.js. Edit that file. */
/*
 * ARsitu Diagram: a dependency-free interactive diagram canvas shared by ARsitu Stats (SEM Builder, path diagrams)
 * and ARsitu Q (project maps, networks, concept and mind maps).
 *   ArsDiagram.create(host, opts)  -> api   interactive editor (pan, zoom, pinch, drag, multi-select, box select,
 *                                            connect, align/distribute, auto layouts, snap to grid, undo/redo,
 *                                            fullscreen, PNG/SVG export, keyboard shortcuts, touch support)
 *   ArsDiagram.svg(model, opts)    -> string static SVG of the whole diagram (for reports and exports)
 *   ArsDiagram.layout(model, kind) -> model  force | circle | grid | tree | radial
 * Model: { nodes: [{ id, label, x, y, shape: 'rect'|'round'|'ellipse'|'circle'|'pill'|'hex', w, h, r, color, fill,
 *          text, sub, labelPos: 'center'|'below', badge: { label, side }, title, data }],
 *          edges: [{ id, from, to, label, dir: '->'|'<->'|'--', curve, width, color, dash, title, data }] }
 * Generated as modules/stats/src/Diagram.html and modules/q/src/Diagram.js by modules/shared-build.js; edit this file.
 */
(function (root) {
  'use strict';
  if (root.ArsDiagram) return;
  var NS = 'http://www.w3.org/2000/svg', FONT = "'Inter', 'Segoe UI', 'Helvetica Neue', Arial, sans-serif";
  var TXT = {
    id: { zoomIn: 'Perbesar', zoomOut: 'Perkecil', fit: 'Muat ke layar', reset: '100%', select: 'Pilih dan geser', pan: 'Geser kanvas', box: 'Pilih area', connect: 'Hubungkan (tarik dari simpul ke simpul)',
      layout: 'Tata letak', auto: 'Otomatis', force: 'Gaya (force)', circle: 'Lingkaran', grid: 'Grid', tree: 'Bertingkat', radial: 'Radial', align: 'Ratakan', aLeft: 'Rata kiri', aCenter: 'Rata tengah (vertikal)', aRight: 'Rata kanan',
      aTop: 'Rata atas', aMiddle: 'Rata tengah (horizontal)', aBottom: 'Rata bawah', dH: 'Sebar horizontal', dV: 'Sebar vertikal', snap: 'Tempel ke grid', undo: 'Urungkan (Ctrl+Z)', redo: 'Ulangi (Ctrl+Y)', del: 'Hapus yang dipilih (Delete)',
      full: 'Layar penuh', exitFull: 'Keluar layar penuh', png: 'Unduh PNG', svgx: 'Unduh SVG', more: 'Lainnya', hint: 'Seret simpul untuk memindah. Seret latar untuk menggeser. Gulir atau cubit untuk zoom. Shift + seret untuk memilih banyak.', selAll: 'Pilih semua (Ctrl+A)', labels: 'Ukuran teks', bigger: 'Teks lebih besar', smaller: 'Teks lebih kecil' },
    en: { zoomIn: 'Zoom in', zoomOut: 'Zoom out', fit: 'Fit to screen', reset: '100%', select: 'Select and move', pan: 'Pan canvas', box: 'Box select', connect: 'Connect (drag from node to node)',
      layout: 'Layout', auto: 'Automatic', force: 'Force', circle: 'Circle', grid: 'Grid', tree: 'Layered', radial: 'Radial', align: 'Align', aLeft: 'Align left', aCenter: 'Align centre (vertical)', aRight: 'Align right',
      aTop: 'Align top', aMiddle: 'Align middle (horizontal)', aBottom: 'Align bottom', dH: 'Distribute horizontally', dV: 'Distribute vertically', snap: 'Snap to grid', undo: 'Undo (Ctrl+Z)', redo: 'Redo (Ctrl+Y)', del: 'Delete selected (Delete)',
      full: 'Full screen', exitFull: 'Exit full screen', png: 'Download PNG', svgx: 'Download SVG', more: 'More', hint: 'Drag nodes to move. Drag the background to pan. Scroll or pinch to zoom. Shift + drag to select several.', selAll: 'Select all (Ctrl+A)', labels: 'Text size', bigger: 'Larger text', smaller: 'Smaller text' }
  };
  var ICON = {
    zoomIn: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21M10.5 7.5v6M7.5 10.5h6"/>', zoomOut: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21M7.5 10.5h6"/>',
    fit: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', select: '<path d="M5 3l12 8-5.5 1.5L9 18z"/>', pan: '<path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/>',
    box: '<rect x="4" y="4" width="16" height="16" rx="1" stroke-dasharray="3 2"/>', connect: '<circle cx="5.5" cy="12" r="2.5"/><circle cx="18.5" cy="12" r="2.5"/><path d="M8 12h8M13 9l3 3-3 3"/>',
    layout: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="8.5" y="14" width="7" height="7" rx="1"/><path d="M6.5 10v2h11v-2M12 12v2"/>',
    align: '<path d="M4 3v18M8 7h12M8 12h8M8 17h10"/>', snap: '<path d="M4 4h16v16H4zM4 10h16M4 15h16M10 4v16M15 4v16"/>', undo: '<path d="M9 7L4 12l5 5M4 12h11a5 5 0 010 10h-2"/>', redo: '<path d="M15 7l5 5-5 5M20 12H9a5 5 0 000 10h2"/>',
    del: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/>', full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', exitFull: '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>',
    png: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>', more: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>', text: '<path d="M5 6h14M12 6v13M9 19h6"/>'
  };
  var styleDone = false;
  function injectStyle() {
    if (styleDone || typeof document === 'undefined') return; styleDone = true;
    var css = '.adg{position:relative;display:flex;flex-direction:column;border:1px solid #d8e3e2;border-radius:10px;background:#fff;overflow:hidden;min-height:260px;height:100%}' +
      '.adg.adg-full{position:fixed;inset:0;z-index:10050;border-radius:0;height:100vh!important;max-height:none!important}' +
      '.adg-bar{display:flex;flex-wrap:wrap;align-items:center;gap:4px;padding:6px;border-bottom:1px solid #e5eceb;background:#f7faf9}' +
      '.adg-bar .adg-sep{width:1px;height:22px;background:#d8e3e2;margin:0 3px}' +
      '.adg-btn{display:inline-flex;align-items:center;gap:5px;height:32px;min-width:32px;padding:0 8px;border:1px solid #d3dfdd;border-radius:8px;background:#fff;color:#0B4F52;font:500 12.5px ' + FONT + ';cursor:pointer;white-space:nowrap}' +
      '.adg-btn:hover{background:#eef6f5}.adg-btn.on{background:#0E8C86;border-color:#0E8C86;color:#fff}.adg-btn:disabled{opacity:.4;cursor:default}' +
      '.adg-btn svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;flex:none}' +
      '.adg-btn.icon span{display:none}.adg-zoom{font:600 12px ' + FONT + ';color:#55666b;min-width:42px;text-align:center}' +
      '.adg-stage{position:relative;flex:1;min-height:200px;overflow:hidden;touch-action:none;cursor:grab;background-color:#fff;background-image:radial-gradient(#dfe8e7 1px,transparent 1px)}' +
      '.adg-stage.adg-grab{cursor:grabbing}.adg-stage.adg-conn{cursor:crosshair}.adg .adg-stage>svg{position:absolute;inset:0;width:100%;height:100%;max-width:none;user-select:none;-webkit-user-select:none}' +
      '.adg-hint{position:absolute;left:8px;bottom:6px;right:8px;font:12px ' + FONT + ';color:#6b7c80;pointer-events:none;text-shadow:0 0 3px #fff}' +
      '.adg-menu{position:fixed;z-index:10060;background:#fff;border:1px solid #d3dfdd;border-radius:10px;box-shadow:0 10px 30px rgba(11,42,44,.18);padding:4px;min-width:190px;max-height:70vh;overflow:auto}' +
      '.adg-menu button{display:flex;width:100%;align-items:center;gap:8px;padding:9px 10px;border:0;background:none;border-radius:7px;font:13px ' + FONT + ';color:#0B2A2C;cursor:pointer;text-align:left}.adg-menu button:hover{background:#eef6f5}' +
      '.adg-n{cursor:move}.adg-n.sel .adg-shape{stroke:#B8842F!important;stroke-width:3px!important}.adg-e{cursor:pointer}.adg-e.sel .adg-line{stroke:#B8842F!important;stroke-width:3px!important}' +
      '@media (max-width:640px){.adg-bar{flex-wrap:nowrap;overflow-x:auto;-webkit-overflow-scrolling:touch;scrollbar-width:thin}.adg-btn{flex:none}.adg-btn span{display:none}.adg-btn{padding:0 7px}.adg-hint{display:none}}';
    var el = document.createElement('style'); el.textContent = css; document.head.appendChild(el);
  }
  function esc(s) { return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var mctx = null;
  function textW(s, size, weight) {
    try { if (!mctx && typeof document !== 'undefined') mctx = document.createElement('canvas').getContext('2d'); if (mctx) { mctx.font = (weight || 400) + ' ' + size + 'px ' + FONT; return mctx.measureText(String(s)).width; } } catch (e) { /* ignore */ }
    return String(s).length * size * 0.56;
  }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function wrapLabel(label, size, maxW) { // up to 3 lines
    var words = String(label || '').split(/\s+/), lines = [], cur = '';
    words.forEach(function (w) { var t = cur ? cur + ' ' + w : w; if (textW(t, size) > maxW && cur) { lines.push(cur); cur = w; } else cur = t; });
    if (cur) lines.push(cur);
    if (lines.length > 3) { lines = lines.slice(0, 3); lines[2] += '...'; }
    return lines.length ? lines : [''];
  }
  // geometry of a node (size computed from its label unless given)
  function geom(n, fs) {
    fs = fs || 1; var size = (n.fontSize || 13) * fs, shape = n.shape || 'round';
    if (shape === 'circle') { var r = n.r || 18; return { shape: shape, w: 2 * r, h: 2 * r, r: r, size: size, lines: n.labelPos === 'center' ? wrapLabel(n.label, size, 2 * r - 6) : wrapLabel(n.label, size, 170) }; }
    var maxW = n.maxW || 200, lines = wrapLabel(n.label, size, maxW), tw = Math.max.apply(null, lines.map(function (l) { return textW(l, size, n.bold ? 600 : 500); }));
    var pad = shape === 'ellipse' ? 34 : shape === 'hex' ? 30 : 20, w = n.w || Math.max(shape === 'ellipse' ? 86 : 64, tw + pad), h = n.h || Math.max(shape === 'ellipse' ? 50 : 36, lines.length * size * 1.25 + (n.sub ? size : 0) + (shape === 'ellipse' ? 22 : 14));
    return { shape: shape, w: w, h: h, size: size, lines: lines };
  }
  // point on the boundary of node n (centre cx, cy) in the direction of (tx, ty)
  function boundary(n, g, tx, ty) {
    var dx = tx - n.x, dy = ty - n.y, len = Math.sqrt(dx * dx + dy * dy) || 1, ux = dx / len, uy = dy / len;
    if (g.shape === 'circle') return { x: n.x + ux * g.r, y: n.y + uy * g.r };
    if (g.shape === 'ellipse') { var a = g.w / 2, b = g.h / 2, t = 1 / Math.sqrt((ux * ux) / (a * a) + (uy * uy) / (b * b)); return { x: n.x + ux * t, y: n.y + uy * t }; }
    var hw = g.w / 2, hh = g.h / 2, k = Math.min(hw / Math.abs(ux || 1e-9), hh / Math.abs(uy || 1e-9)); return { x: n.x + ux * k, y: n.y + uy * k };
  }
  function shapeMarkup(n, g, fill, stroke, sw) {
    var hw = g.w / 2, hh = g.h / 2, a = ' class="adg-shape" fill="' + fill + '" stroke="' + stroke + '" stroke-width="' + sw + '"' + (n.dash ? ' stroke-dasharray="5 3"' : '');
    if (g.shape === 'circle') return '<circle r="' + g.r + '"' + a + '/>';
    if (g.shape === 'ellipse') return '<ellipse rx="' + hw + '" ry="' + hh + '"' + a + '/>' + (n.double ? '<ellipse rx="' + (hw - 4) + '" ry="' + (hh - 4) + '" fill="none" stroke="' + stroke + '" stroke-width="1"/>' : '');
    if (g.shape === 'hex') { var c = Math.min(16, hh); return '<path d="M' + (-hw + c) + ' ' + (-hh) + 'H' + (hw - c) + 'L' + hw + ' 0L' + (hw - c) + ' ' + hh + 'H' + (-hw + c) + 'L' + (-hw) + ' 0Z"' + a + '/>'; }
    var rx = g.shape === 'pill' ? hh : g.shape === 'rect' ? 2 : 7;
    return '<rect x="' + (-hw) + '" y="' + (-hh) + '" width="' + g.w + '" height="' + g.h + '" rx="' + rx + '"' + a + '/>';
  }
  // full diagram markup (inner <g> content) and bounding box
  function markup(model, o) {
    o = o || {}; var fs = o.fontScale || 1, byId = {}, G = {}, parts = [], sel = o.selected || {}, selE = o.selectedEdge, minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    function grow(x1, y1, x2, y2) { minX = Math.min(minX, x1); minY = Math.min(minY, y1); maxX = Math.max(maxX, x2); maxY = Math.max(maxY, y2); }
    model.nodes.forEach(function (n) { byId[n.id] = n; G[n.id] = geom(n, fs); });
    var pairCount = {};
    model.edges.forEach(function (e) { var k = [e.from, e.to].sort().join('\u0001'); pairCount[k] = (pairCount[k] || 0) + 1; });
    var pairSeen = {};
    model.edges.forEach(function (e, i) {
      var a = byId[e.from], b = byId[e.to]; if (!a || !b) return;
      var ga = G[a.id], gb = G[b.id], col = e.color || '#4b5d61', w = e.width || 1.6, k = [e.from, e.to].sort().join('\u0001'), curve = e.curve || 0;
      if (!curve && pairCount[k] > 1) { pairSeen[k] = (pairSeen[k] || 0) + 1; curve = (pairSeen[k] % 2 ? 1 : -1) * 0.22 * Math.ceil(pairSeen[k] / 2) * (e.from < e.to ? 1 : -1); }
      var path, lx, ly;
      if (a === b) { // self loop above the node
        var top = a.y - ga.h / 2; path = 'M' + (a.x - 12) + ' ' + top + 'C' + (a.x - 34) + ' ' + (top - 46) + ' ' + (a.x + 34) + ' ' + (top - 46) + ' ' + (a.x + 12) + ' ' + top; lx = a.x; ly = top - 38;
      } else {
        var mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, dx = b.x - a.x, dy = b.y - a.y, len = Math.sqrt(dx * dx + dy * dy) || 1;
        var cx = mx - dy / len * curve * len, cy = my + dx / len * curve * len;
        var pa = boundary(a, ga, curve ? cx : b.x, curve ? cy : b.y), pb = boundary(b, gb, curve ? cx : a.x, curve ? cy : a.y);
        var gap = 3, ux = pb.x - (curve ? cx : pa.x), uy = pb.y - (curve ? cy : pa.y), ul = Math.sqrt(ux * ux + uy * uy) || 1;
        pb = { x: pb.x - ux / ul * gap, y: pb.y - uy / ul * gap };
        if (e.dir === '<->') { var vx = pa.x - (curve ? cx : pb.x), vy = pa.y - (curve ? cy : pb.y), vl = Math.sqrt(vx * vx + vy * vy) || 1; pa = { x: pa.x - vx / vl * gap, y: pa.y - vy / vl * gap }; }
        path = curve ? 'M' + pa.x.toFixed(1) + ' ' + pa.y.toFixed(1) + 'Q' + cx.toFixed(1) + ' ' + cy.toFixed(1) + ' ' + pb.x.toFixed(1) + ' ' + pb.y.toFixed(1) : 'M' + pa.x.toFixed(1) + ' ' + pa.y.toFixed(1) + 'L' + pb.x.toFixed(1) + ' ' + pb.y.toFixed(1);
        lx = curve ? 0.25 * pa.x + 0.5 * cx + 0.25 * pb.x : (pa.x + pb.x) / 2; ly = curve ? 0.25 * pa.y + 0.5 * cy + 0.25 * pb.y : (pa.y + pb.y) / 2;
        if (curve) grow(Math.min(cx, pa.x, pb.x), Math.min(cy, pa.y, pb.y), Math.max(cx, pa.x, pb.x), Math.max(cy, pa.y, pb.y));
      }
      var mk = e.dir === '--' ? '' : ' marker-end="url(#' + o.uid + 'a)"' + (e.dir === '<->' ? ' marker-start="url(#' + o.uid + 's)"' : '');
      parts.push('<g class="adg-e' + (selE === i ? ' sel' : '') + '" data-e="' + i + '">' + (o.interactive ? '<path d="' + path + '" stroke="transparent" stroke-width="14" fill="none"/>' : '') +
        '<path class="adg-line" d="' + path + '" fill="none" stroke="' + col + '" stroke-width="' + w + '"' + (e.dash ? ' stroke-dasharray="6 4"' : '') + mk + (e.opacity ? ' stroke-opacity="' + e.opacity + '"' : '') + '/>' + (e.title ? '<title>' + esc(e.title) + '</title>' : '') + '</g>');
      if (e.label !== undefined && e.label !== null && e.label !== '') {
        var ls = 11.5 * fs, lw = textW(e.label, ls, 600) + 8;
        parts.push('<g class="adg-el" data-e="' + i + '"><rect x="' + (lx - lw / 2).toFixed(1) + '" y="' + (ly - ls * 0.75 - 2).toFixed(1) + '" width="' + lw.toFixed(1) + '" height="' + (ls * 1.5).toFixed(1) + '" rx="3" fill="#fff" fill-opacity=".92"/>' +
          '<text x="' + lx.toFixed(1) + '" y="' + (ly + ls * 0.35).toFixed(1) + '" text-anchor="middle" font-size="' + ls + '" font-weight="600" fill="' + (e.labelColor || '#24363a') + '">' + esc(e.label) + '</text></g>');
        grow(lx - lw / 2, ly - ls, lx + lw / 2, ly + ls);
      }
    });
    model.nodes.forEach(function (n) {
      var g = G[n.id], col = n.color || '#0E8C86', fill = n.fill || '#fff', tcol = n.text || '#0B2A2C', p = [];
      p.push(shapeMarkup(n, g, fill, col, n.strokeWidth || 1.8));
      var size = g.size, below = g.shape === 'circle' && n.labelPos !== 'center', lh = size * 1.22;
      var y0 = below ? g.r + size + 2 : -((g.lines.length - 1) * lh) / 2 + size * 0.35 - (n.sub ? size * 0.45 : 0);
      g.lines.forEach(function (l, k) { p.push('<text x="0" y="' + (y0 + k * lh).toFixed(1) + '" text-anchor="middle" font-size="' + size + '" font-weight="' + (n.bold ? 600 : 500) + '" fill="' + tcol + '"' + (below ? ' paint-order="stroke" stroke="#fff" stroke-width="3"' : '') + '>' + esc(l) + '</text>'); });
      if (n.sub) p.push('<text x="0" y="' + (y0 + g.lines.length * lh - size * 0.1).toFixed(1) + '" text-anchor="middle" font-size="' + (size * 0.8) + '" fill="#55666b">' + esc(n.sub) + '</text>');
      var bx1 = n.x - g.w / 2, by1 = n.y - g.h / 2, bx2 = n.x + g.w / 2, by2 = n.y + g.h / 2 + (below ? g.lines.length * lh + 6 : 0);
      if (below) { var lwMax = Math.max.apply(null, g.lines.map(function (l) { return textW(l, size); })); bx1 = Math.min(bx1, n.x - lwMax / 2); bx2 = Math.max(bx2, n.x + lwMax / 2); }
      if (n.badge) { // small attached circle (e.g. error term) with an arrow into the node
        var side = n.badge.side || 'top', off = { top: [0, -1], bottom: [0, 1], left: [-1, 0], right: [1, 0] }[side] || [0, -1], br = 12;
        var bxc = off[0] * (g.w / 2 + 30), byc = off[1] * (g.h / 2 + 30);
        var ex = off[0] * (g.w / 2 + 3), ey = off[1] * (g.h / 2 + 3);
        p.push('<line x1="' + (bxc - off[0] * br) + '" y1="' + (byc - off[1] * br) + '" x2="' + ex + '" y2="' + ey + '" stroke="#6b7c80" stroke-width="1.2" marker-end="url(#' + o.uid + 'a)"/>');
        p.push('<circle cx="' + bxc + '" cy="' + byc + '" r="' + br + '" fill="#fff" stroke="#6b7c80" stroke-width="1.2"/><text x="' + bxc + '" y="' + (byc + 4) + '" text-anchor="middle" font-size="' + (10 * fs) + '" fill="#36454f">ε</text>');
        if (n.badge.label) p.push('<text x="' + (bxc + off[1] * 0 + (off[0] ? off[0] * 0 : 16)) + '" y="' + (byc + (off[0] ? -16 : 4)) + '" text-anchor="' + (off[0] ? 'middle' : 'start') + '" font-size="' + (10 * fs) + '" fill="#55666b">' + esc(n.badge.label) + '</text>');
        bx1 = Math.min(bx1, n.x + bxc - br - 4); bx2 = Math.max(bx2, n.x + bxc + br + 40); by1 = Math.min(by1, n.y + byc - br - 18); by2 = Math.max(by2, n.y + byc + br + 4);
      }
      grow(bx1, by1, bx2, by2);
      parts.push('<g class="adg-n' + (sel[n.id] ? ' sel' : '') + '" data-n="' + esc(n.id) + '" transform="translate(' + n.x.toFixed(1) + ',' + n.y.toFixed(1) + ')">' + p.join('') + (n.title ? '<title>' + esc(n.title) + '</title>' : '') + '</g>');
    });
    if (!isFinite(minX)) { minX = 0; minY = 0; maxX = 400; maxY = 300; }
    var defs = '<defs><marker id="' + o.uid + 'a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" markerUnits="userSpaceOnUse" orient="auto" style="overflow:visible"><path d="M0,0.5L10,5L0,9.5z" fill="#4b5d61" transform="scale(1.25) translate(-1,-1)"/></marker>' +
      '<marker id="' + o.uid + 's" viewBox="0 0 10 10" refX="1" refY="5" markerWidth="7" markerHeight="7" markerUnits="userSpaceOnUse" orient="auto" style="overflow:visible"><path d="M10,0.5L0,5L10,9.5z" fill="#4b5d61" transform="scale(1.25) translate(-1,-1)"/></marker></defs>';
    return { body: defs + parts.join(''), box: { x: minX, y: minY, w: maxX - minX, h: maxY - minY } };
  }
  var uidN = 0;
  function staticSvg(model, opts) {
    opts = opts || {}; var m = markup(model, { fontScale: opts.fontScale, uid: 'adgs' + (++uidN) + '_' }), pad = opts.pad === undefined ? 24 : opts.pad, top = opts.title ? 34 : 0;
    var x = m.box.x - pad, y = m.box.y - pad - top, w = Math.max(opts.minWidth || 0, m.box.w + 2 * pad), h = m.box.h + 2 * pad + top;
    if (opts.minWidth && w > m.box.w + 2 * pad) x -= (w - m.box.w - 2 * pad) / 2;
    var title = opts.title ? '<text x="' + (x + w / 2) + '" y="' + (y + 24) + '" text-anchor="middle" font-size="15" font-weight="600" fill="#1f2d33">' + esc(opts.title) + '</text>' : '';
    // origin at 0 0 (some exporters read the size from the viewBox); content shifted with a group transform
    w = Math.ceil(w); h = Math.ceil(h);
    return '<svg xmlns="http://www.w3.org/2000/svg" class="' + (opts.cls || 'adg-static') + '" viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '" font-family="' + FONT.replace(/"/g, '').replace(/'/g, '') + '" role="img"' + (opts.title ? ' aria-label="' + esc(opts.title) + '"' : '') + '>' +
      '<rect x="0" y="0" width="' + w + '" height="' + h + '" fill="#fff"/><g transform="translate(' + (-x).toFixed(1) + ',' + (-y).toFixed(1) + ')">' + title + m.body + '</g></svg>';
  }

  // ------------------------------------------------------------------ layouts (deterministic)
  function layout(model, kind, o) {
    o = o || {}; var nodes = model.nodes, n = nodes.length, idx = {}; if (!n) return model;
    nodes.forEach(function (d, i) { idx[d.id] = i; });
    var cx = o.cx || 0, cy = o.cy || 0, gap = o.gap || 140;
    if (kind === 'circle') { var R = Math.max(120, n * gap / (2 * Math.PI)); nodes.forEach(function (d, i) { var a = -Math.PI / 2 + 2 * Math.PI * i / n; d.x = cx + R * Math.cos(a); d.y = cy + R * Math.sin(a); }); }
    else if (kind === 'grid') { var cols = Math.ceil(Math.sqrt(n * 1.6)); nodes.forEach(function (d, i) { d.x = cx + (i % cols) * gap * 1.3; d.y = cy + Math.floor(i / cols) * gap * 0.75; }); }
    else if (kind === 'tree' || kind === 'radial') {
      var indeg = new Array(n).fill(0), out = nodes.map(function () { return []; }), und = nodes.map(function () { return []; });
      model.edges.forEach(function (e) { var a = idx[e.from], b = idx[e.to]; if (a === undefined || b === undefined || a === b) return; und[a].push(b); und[b].push(a); if (e.dir !== '--' && e.dir !== '<->') { out[a].push(b); indeg[b]++; } });
      var level = new Array(n).fill(-1), order = [], q = [];
      var roots = []; for (var i = 0; i < n; i++) if (!indeg[i] && (out[i].length || !und[i].length)) roots.push(i);
      if (!roots.length) roots = [0];
      roots.forEach(function (r) { if (level[r] < 0) { level[r] = 0; q.push(r); } });
      while (q.length) { var u = q.shift(); order.push(u); (out[u].length ? out[u] : und[u]).forEach(function (v) { if (level[v] < 0) { level[v] = level[u] + 1; q.push(v); } }); }
      for (i = 0; i < n; i++) if (level[i] < 0) { level[i] = 0; order.push(i); }
      // longest-path refinement for directed edges
      for (var it = 0; it < n; it++) { var ch = false; model.edges.forEach(function (e) { var a = idx[e.from], b = idx[e.to]; if (a === undefined || b === undefined || a === b || e.dir === '--' || e.dir === '<->') return; if (level[b] < level[a] + 1 && level[a] + 1 < n) { level[b] = level[a] + 1; ch = true; } }); if (!ch) break; }
      var byL = {}; order.forEach(function (i2) { (byL[level[i2]] = byL[level[i2]] || []).push(i2); });
      var Ls = Object.keys(byL).map(Number).sort(function (a, b) { return a - b; });
      if (kind === 'radial') {
        Ls.forEach(function (L) { var arr = byL[L]; arr.forEach(function (i2, k) { if (L === 0 && arr.length === 1) { nodes[i2].x = cx; nodes[i2].y = cy; return; } var a = -Math.PI / 2 + 2 * Math.PI * (k + 0.5) / arr.length, R2 = (L + (Ls[0] === 0 && byL[0].length === 1 ? 0 : 1)) * gap * 1.1; nodes[i2].x = cx + R2 * 1.25 * Math.cos(a); nodes[i2].y = cy + R2 * Math.sin(a); }); });
      } else {
        // barycentre ordering to reduce crossings
        for (var pass = 0; pass < 4; pass++) Ls.forEach(function (L, li) { if (!li) return; var pos = {}; byL[Ls[li - 1]].forEach(function (i2, k) { pos[i2] = k; }); byL[L].sort(function (a, b) { function bc(x) { var s = 0, c = 0; und[x].forEach(function (v) { if (pos[v] !== undefined) { s += pos[v]; c++; } }); return c ? s / c : 0; } return bc(a) - bc(b); }); });
        var horiz = o.direction !== 'down';
        Ls.forEach(function (L) { var arr = byL[L]; arr.forEach(function (i2, k) { var along = (k - (arr.length - 1) / 2) * (horiz ? gap * 0.62 : gap * 1.25); if (horiz) { nodes[i2].x = cx + L * gap * 1.6; nodes[i2].y = cy + along; } else { nodes[i2].x = cx + along; nodes[i2].y = cy + L * gap * 0.8; } }); });
      }
    } else { // force (Fruchterman-Reingold from a circle start)
      var W = Math.max(400, Math.sqrt(n) * gap * 1.7), H = W * 0.7, k2 = Math.sqrt(W * H / n) * 0.8;
      nodes.forEach(function (d, i) { var a = 2 * Math.PI * i / n; d.x = W / 2 + W / 3 * Math.cos(a); d.y = H / 2 + H / 3 * Math.sin(a); });
      var maxW = Math.max.apply(null, model.edges.map(function (e) { return e.weight || 1; }).concat([1]));
      for (var t = 0; t < 300; t++) {
        var temp = W / 10 * (1 - t / 300), disp = nodes.map(function () { return [0, 0]; });
        for (var a2 = 0; a2 < n; a2++) for (var b2 = a2 + 1; b2 < n; b2++) { var dx = nodes[a2].x - nodes[b2].x, dy = nodes[a2].y - nodes[b2].y, d2 = Math.sqrt(dx * dx + dy * dy) || 0.01, f = k2 * k2 / d2; disp[a2][0] += dx / d2 * f; disp[a2][1] += dy / d2 * f; disp[b2][0] -= dx / d2 * f; disp[b2][1] -= dy / d2 * f; }
        model.edges.forEach(function (e) { var a3 = idx[e.from], b3 = idx[e.to]; if (a3 === undefined || b3 === undefined || a3 === b3) return; var dx2 = nodes[a3].x - nodes[b3].x, dy2 = nodes[a3].y - nodes[b3].y, dd = Math.sqrt(dx2 * dx2 + dy2 * dy2) || 0.01, ff = dd * dd / k2 * (0.4 + 0.6 * (e.weight || 1) / maxW); disp[a3][0] -= dx2 / dd * ff; disp[a3][1] -= dy2 / dd * ff; disp[b3][0] += dx2 / dd * ff; disp[b3][1] += dy2 / dd * ff; });
        nodes.forEach(function (d, i2) { var dl = Math.sqrt(disp[i2][0] * disp[i2][0] + disp[i2][1] * disp[i2][1]) || 0.01; d.x += disp[i2][0] / dl * Math.min(dl, temp); d.y += disp[i2][1] / dl * Math.min(dl, temp); });
      }
      // remove overlaps
      for (var r2 = 0; r2 < 60; r2++) { var moved = false; for (a2 = 0; a2 < n; a2++) for (b2 = a2 + 1; b2 < n; b2++) { var ga = geom(nodes[a2]), gb = geom(nodes[b2]), ox = (ga.w + gb.w) / 2 + 14 - Math.abs(nodes[a2].x - nodes[b2].x), oy = (ga.h + gb.h) / 2 + 14 - Math.abs(nodes[a2].y - nodes[b2].y); if (ox > 0 && oy > 0) { moved = true; if (ox < oy) { var s = nodes[a2].x < nodes[b2].x ? -1 : 1; nodes[a2].x += s * ox / 2; nodes[b2].x -= s * ox / 2; } else { var s2 = nodes[a2].y < nodes[b2].y ? -1 : 1; nodes[a2].y += s2 * oy / 2; nodes[b2].y -= s2 * oy / 2; } } } if (!moved) break; }
    }
    nodes.forEach(function (d) { d.x = Math.round(d.x); d.y = Math.round(d.y); });
    return model;
  }

  // ------------------------------------------------------------------ interactive editor
  function create(host, opts) {
    injectStyle(); opts = opts || {};
    var lang = opts.lang === 'en' ? 'en' : 'id', L = TXT[lang], uid = 'adg' + (++uidN) + '_';
    var model = clone(opts.model || { nodes: [], edges: [] }), view = { x: 0, y: 0, k: 1 }, sel = {}, selE = null, mode = 'select', snap = opts.snap !== false, grid = opts.grid || 10, fontScale = opts.fontScale || 1;
    var hist = [], fut = [], editable = !!opts.editable, destroyed = false;
    var wrap = document.createElement('div'); wrap.className = 'adg' + (opts.className ? ' ' + opts.className : '');
    if (opts.height) wrap.style.height = typeof opts.height === 'number' ? opts.height + 'px' : opts.height;
    var bar = document.createElement('div'); bar.className = 'adg-bar';
    var stage = document.createElement('div'); stage.className = 'adg-stage';
    var svg = document.createElementNS(NS, 'svg'); svg.setAttribute('font-family', FONT.replace(/"/g, ''));
    var vp = document.createElementNS(NS, 'g'), overlay = document.createElementNS(NS, 'g'); svg.appendChild(vp); svg.appendChild(overlay); stage.appendChild(svg);
    var hint = document.createElement('div'); hint.className = 'adg-hint'; hint.textContent = opts.hint || L.hint; if (opts.showHint !== false) stage.appendChild(hint);
    wrap.appendChild(bar); wrap.appendChild(stage); host.appendChild(wrap);
    function btn(key, label, icon, fn, cls) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'adg-btn' + (cls ? ' ' + cls : ''); b.title = label; b.setAttribute('aria-label', label);
      b.innerHTML = (icon ? '<svg viewBox="0 0 24 24">' + (ICON[icon] || icon) + '</svg>' : '') + '<span>' + esc(label) + '</span>';
      b.addEventListener('click', function (e) { e.preventDefault(); fn(e, b); }); b.dataset.key = key; return b;
    }
    function sep() { var s = document.createElement('span'); s.className = 'adg-sep'; return s; }
    var menuEl = null;
    function closeMenu() { if (menuEl) { menuEl.remove(); menuEl = null; document.removeEventListener('pointerdown', outMenu, true); } }
    function outMenu(e) { if (menuEl && !menuEl.contains(e.target)) closeMenu(); }
    function menu(anchor, items) {
      closeMenu(); menuEl = document.createElement('div'); menuEl.className = 'adg-menu';
      items.forEach(function (it) { if (!it) return; var b = document.createElement('button'); b.type = 'button'; b.textContent = it.label; b.disabled = !!it.disabled; b.addEventListener('click', function () { closeMenu(); it.fn(); }); menuEl.appendChild(b); });
      (wrap.classList.contains('adg-full') ? wrap : document.body).appendChild(menuEl);
      var r = anchor.getBoundingClientRect(), mw = menuEl.offsetWidth, mh = menuEl.offsetHeight;
      menuEl.style.left = Math.max(6, Math.min(r.left, window.innerWidth - mw - 6)) + 'px';
      menuEl.style.top = (r.bottom + 4 + mh > window.innerHeight ? Math.max(6, r.top - mh - 4) : r.bottom + 4) + 'px';
      setTimeout(function () { document.addEventListener('pointerdown', outMenu, true); }, 0);
    }
    var bMode = {}, zoomLbl = document.createElement('span'); zoomLbl.className = 'adg-zoom';
    function setMode(m) { mode = m; Object.keys(bMode).forEach(function (k) { bMode[k].classList.toggle('on', k === m); }); stage.classList.toggle('adg-conn', m === 'connect'); }
    function buildBar() {
      bar.innerHTML = '';
      bMode.select = btn('select', L.select, 'select', function () { setMode('select'); }); bar.appendChild(bMode.select);
      bMode.box = btn('box', L.box, 'box', function () { setMode('box'); }); bar.appendChild(bMode.box);
      if (editable && opts.onConnect && opts.connectButton !== false) { bMode.connect = btn('connect', opts.connectLabel || L.connect, 'connect', function () { setMode('connect'); }); bar.appendChild(bMode.connect); }
      (opts.tools || []).forEach(function (t) { bar.appendChild(btn(t.key || t.label, t.label, t.icon, function (e, b) { t.onclick(api, b, e); }, t.cls)); });
      bar.appendChild(sep());
      bar.appendChild(btn('zoomOut', L.zoomOut, 'zoomOut', function () { zoomAt(1 / 1.25); }, 'icon'));
      bar.appendChild(zoomLbl);
      bar.appendChild(btn('zoomIn', L.zoomIn, 'zoomIn', function () { zoomAt(1.25); }, 'icon'));
      bar.appendChild(btn('fit', L.fit, 'fit', function () { fit(); }));
      bar.appendChild(btn('layout', L.layout, 'layout', function (e, b) {
        menu(b, [opts.autoLayout ? { label: L.auto, fn: function () { push(); opts.autoLayout(model); changed('layout'); fit(); } } : null,
          { label: L.tree, fn: function () { applyLayout('tree'); } }, { label: L.force, fn: function () { applyLayout('force'); } }, { label: L.circle, fn: function () { applyLayout('circle'); } },
          { label: L.radial, fn: function () { applyLayout('radial'); } }, { label: L.grid, fn: function () { applyLayout('grid'); } }]);
      }));
      bar.appendChild(btn('align', L.align, 'align', function (e, b) {
        var n = Object.keys(sel).length;
        menu(b, [{ label: L.aLeft, fn: function () { align('l'); }, disabled: n < 2 }, { label: L.aCenter, fn: function () { align('c'); }, disabled: n < 2 }, { label: L.aRight, fn: function () { align('r'); }, disabled: n < 2 },
          { label: L.aTop, fn: function () { align('t'); }, disabled: n < 2 }, { label: L.aMiddle, fn: function () { align('m'); }, disabled: n < 2 }, { label: L.aBottom, fn: function () { align('b'); }, disabled: n < 2 },
          { label: L.dH, fn: function () { align('dh'); }, disabled: n < 3 }, { label: L.dV, fn: function () { align('dv'); }, disabled: n < 3 }, { label: L.selAll, fn: function () { selectAll(); } }]);
      }));
      var bSnap = btn('snap', L.snap, 'snap', function () { snap = !snap; bSnap.classList.toggle('on', snap); }, 'icon'); bSnap.classList.toggle('on', snap); bar.appendChild(bSnap);
      bar.appendChild(btn('text', L.labels, 'text', function (e, b) { menu(b, [{ label: L.bigger, fn: function () { fontScale = Math.min(2, fontScale + 0.1); changed('font'); } }, { label: L.smaller, fn: function () { fontScale = Math.max(0.6, fontScale - 0.1); changed('font'); } }]); }, 'icon'));
      bar.appendChild(sep());
      bar.appendChild(btn('undo', L.undo, 'undo', undo, 'icon')); bar.appendChild(btn('redo', L.redo, 'redo', redo, 'icon'));
      if (editable) bar.appendChild(btn('del', L.del, 'del', removeSelected, 'icon'));
      var bFull = btn('full', L.full, 'full', function () { var on = !wrap.classList.contains('adg-full'); wrap.classList.toggle('adg-full', on); bFull.title = on ? L.exitFull : L.full; bFull.innerHTML = '<svg viewBox="0 0 24 24">' + ICON[on ? 'exitFull' : 'full'] + '</svg><span>' + esc(on ? L.exitFull : L.full) + '</span>'; document.documentElement.style.overflow = on ? 'hidden' : ''; setTimeout(fit, 30); }, 'icon');
      bar.appendChild(bFull);
      bar.appendChild(btn('export', L.png, 'png', function (e, b) { menu(b, [{ label: L.png, fn: function () { exportPng(); } }, { label: L.svgx, fn: function () { download((opts.fileName || 'diagram') + '.svg', new Blob([toSVG()], { type: 'image/svg+xml' })); } }]); }, 'icon'));
      setMode(mode);
    }
    function download(name, blob) { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
    function exportPng() {
      var s = toSVG(), img = new Image(), url = URL.createObjectURL(new Blob([s], { type: 'image/svg+xml' }));
      img.onload = function () { var c = document.createElement('canvas'), sc = 2; c.width = img.width * sc; c.height = img.height * sc; var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.scale(sc, sc); x.drawImage(img, 0, 0); URL.revokeObjectURL(url); c.toBlob(function (b) { download((opts.fileName || 'diagram') + '.png', b); }); };
      img.src = url;
    }
    // ----- drawing
    var raf = 0;
    function draw() { if (raf) return; raf = (root.requestAnimationFrame || setTimeout)(function () { raf = 0; drawNow(); }); }
    function drawNow() {
      if (destroyed) return;
      var m = markup(model, { selected: sel, selectedEdge: selE, interactive: true, uid: uid, fontScale: fontScale });
      vp.innerHTML = m.body; vp.setAttribute('transform', 'translate(' + view.x + ',' + view.y + ') scale(' + view.k + ')');
      overlay.setAttribute('transform', vp.getAttribute('transform'));
      zoomLbl.textContent = Math.round(view.k * 100) + '%';
      stage.style.backgroundSize = (20 * view.k) + 'px ' + (20 * view.k) + 'px'; stage.style.backgroundPosition = view.x + 'px ' + view.y + 'px';
      if (opts.onDraw) opts.onDraw(api);
    }
    function bbox() { return markup(model, { uid: uid, fontScale: fontScale }).box; }
    function fit(maxK) {
      var r = stage.getBoundingClientRect(), b = bbox(); if (!r.width || !r.height) { setTimeout(function () { if (!destroyed && stage.getBoundingClientRect().width) fit(maxK); }, 60); return; }
      var pad = 30, k = Math.min((r.width - 2 * pad) / Math.max(1, b.w), (r.height - 2 * pad) / Math.max(1, b.h), maxK || opts.maxFitZoom || 1.4);
      k = Math.max(r.width < 640 ? (opts.minFitZoomMobile || 0.4) : 0.15, k); view.k = k; view.x = (r.width - b.w * k) / 2 - b.x * k; view.y = (r.height - b.h * k) / 2 - b.y * k; drawNow();
    }
    function zoomAt(f, sx, sy) { var r = stage.getBoundingClientRect(); if (sx === undefined) { sx = r.width / 2; sy = r.height / 2; } var k2 = Math.max(0.1, Math.min(5, view.k * f)); f = k2 / view.k; view.x = sx - (sx - view.x) * f; view.y = sy - (sy - view.y) * f; view.k = k2; drawNow(); }
    function toWorld(cx, cy) { var r = stage.getBoundingClientRect(); return { x: (cx - r.left - view.x) / view.k, y: (cy - r.top - view.y) / view.k }; }
    // ----- history and change notification
    function push() { if (opts.onBeforeChange) opts.onBeforeChange(model); hist.push(JSON.stringify(model)); if (hist.length > 60) hist.shift(); fut = []; }
    function undo() { if (!hist.length) return; fut.push(JSON.stringify(model)); model = JSON.parse(hist.pop()); sel = {}; selE = null; changed('undo'); }
    function redo() { if (!fut.length) return; hist.push(JSON.stringify(model)); model = JSON.parse(fut.pop()); sel = {}; selE = null; changed('redo'); }
    function changed(why) { drawNow(); if (opts.onChange) opts.onChange(model, why, api); }
    function applyLayout(kind) { push(); var c = centre(); layout(model, kind, { cx: c.x, cy: c.y, gap: opts.gap }); changed('layout'); fit(); }
    function centre() { var b = bbox(); return { x: b.x + b.w / 2, y: b.y + b.h / 2 }; }
    function selectAll() { sel = {}; model.nodes.forEach(function (n) { sel[n.id] = 1; }); selE = null; drawNow(); }
    function align(kind) {
      var ns = model.nodes.filter(function (n) { return sel[n.id]; }); if (ns.length < 2) return; push();
      var G = {}; ns.forEach(function (n) { G[n.id] = geom(n, fontScale); });
      var minL = Math.min.apply(null, ns.map(function (n) { return n.x - G[n.id].w / 2; })), maxR = Math.max.apply(null, ns.map(function (n) { return n.x + G[n.id].w / 2; })), minT = Math.min.apply(null, ns.map(function (n) { return n.y - G[n.id].h / 2; })), maxB = Math.max.apply(null, ns.map(function (n) { return n.y + G[n.id].h / 2; }));
      var mx = ns.reduce(function (a, n) { return a + n.x; }, 0) / ns.length, my = ns.reduce(function (a, n) { return a + n.y; }, 0) / ns.length;
      ns.forEach(function (n) { var g = G[n.id]; if (kind === 'l') n.x = minL + g.w / 2; if (kind === 'r') n.x = maxR - g.w / 2; if (kind === 'c') n.x = mx; if (kind === 't') n.y = minT + g.h / 2; if (kind === 'b') n.y = maxB - g.h / 2; if (kind === 'm') n.y = my; });
      if (kind === 'dh' || kind === 'dv') { var key = kind === 'dh' ? 'x' : 'y', srt = ns.slice().sort(function (a, b) { return a[key] - b[key]; }), lo = srt[0][key], hi = srt[srt.length - 1][key]; srt.forEach(function (n, i) { n[key] = lo + (hi - lo) * i / (srt.length - 1); }); }
      changed('align');
    }
    function removeSelected() {
      if (!editable) return;
      var ids = Object.keys(sel); if (!ids.length && selE === null) return;
      if (opts.canDelete && !opts.canDelete(ids, selE, api)) return;
      push();
      if (ids.length) { model.nodes = model.nodes.filter(function (n) { return !sel[n.id]; }); model.edges = model.edges.filter(function (e) { return !sel[e.from] && !sel[e.to]; }); }
      else if (selE !== null) model.edges.splice(selE, 1);
      sel = {}; selE = null; changed('delete');
    }
    // ----- pointer interaction
    var pts = {}, drag = null, pinch = null, lastTap = { t: 0, id: null };
    function nodeAt(target) { while (target && target !== svg) { if (target.getAttribute && target.getAttribute('data-n') !== null) return target.getAttribute('data-n'); target = target.parentNode; } return null; }
    function edgeAt(target) { while (target && target !== svg) { if (target.getAttribute && target.getAttribute('data-e') !== null) return +target.getAttribute('data-e'); target = target.parentNode; } return null; }
    function byId(id) { for (var i = 0; i < model.nodes.length; i++) if (model.nodes[i].id === id) return model.nodes[i]; return null; }
    stage.addEventListener('pointerdown', function (e) {
      closeMenu(); if (e.pointerType === 'mouse') e.preventDefault(); try { stage.focus({ preventScroll: true }); } catch (er) { /* ignore */ }
      pts[e.pointerId] = { x: e.clientX, y: e.clientY };
      try { stage.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ }
      var ids = Object.keys(pts);
      if (ids.length === 2) { var a = pts[ids[0]], b = pts[ids[1]]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), k: view.k, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, vx: view.x, vy: view.y }; drag = null; overlay.innerHTML = ''; return; }
      var nid = nodeAt(e.target), eid = nid === null ? edgeAt(e.target) : null, w = toWorld(e.clientX, e.clientY);
      if (nid !== null && mode === 'connect') { drag = { kind: 'link', from: nid, sx: w.x, sy: w.y }; return; }
      if (nid !== null && mode !== 'pan') {
        if (e.shiftKey || e.ctrlKey || e.metaKey) { if (sel[nid]) delete sel[nid]; else sel[nid] = 1; }
        else if (!sel[nid]) { sel = {}; sel[nid] = 1; }
        selE = null;
        var start = {}; model.nodes.forEach(function (n) { if (sel[n.id]) start[n.id] = { x: n.x, y: n.y }; });
        drag = { kind: 'move', sx: w.x, sy: w.y, start: start, moved: false, id: nid }; drawNow(); if (opts.onSelect) opts.onSelect(Object.keys(sel), null, api); return;
      }
      if (eid !== null && mode !== 'pan') { sel = {}; selE = eid; drawNow(); if (opts.onSelect) opts.onSelect([], eid, api); drag = { kind: 'edge', id: eid }; return; }
      if ((mode === 'box' || (e.shiftKey && e.pointerType === 'mouse')) && mode !== 'pan') { drag = { kind: 'box', sx: w.x, sy: w.y, add: e.shiftKey }; return; }
      sel = {}; selE = null; drawNow(); if (opts.onSelect) opts.onSelect([], null, api);
      drag = { kind: 'pan', sx: e.clientX, sy: e.clientY, vx: view.x, vy: view.y }; stage.classList.add('adg-grab');
    });
    stage.addEventListener('pointermove', function (e) {
      if (!pts[e.pointerId]) return; pts[e.pointerId] = { x: e.clientX, y: e.clientY };
      if (pinch) { var ids = Object.keys(pts); if (ids.length < 2) return; var a = pts[ids[0]], b = pts[ids[1]], d = Math.hypot(a.x - b.x, a.y - b.y), k2 = Math.max(0.1, Math.min(5, pinch.k * d / pinch.d)), r = stage.getBoundingClientRect(), cx = (a.x + b.x) / 2 - r.left, cy = (a.y + b.y) / 2 - r.top, pcx = pinch.cx - r.left, pcy = pinch.cy - r.top; view.k = k2; view.x = cx - (pcx - pinch.vx) * k2 / pinch.k; view.y = cy - (pcy - pinch.vy) * k2 / pinch.k; draw(); return; }
      if (!drag) return;
      var w = toWorld(e.clientX, e.clientY);
      if (drag.kind === 'pan') { view.x = drag.vx + e.clientX - drag.sx; view.y = drag.vy + e.clientY - drag.sy; draw(); }
      else if (drag.kind === 'move') {
        var dx = w.x - drag.sx, dy = w.y - drag.sy; if (!drag.moved && Math.abs(dx) + Math.abs(dy) < 3 / view.k) return;
        if (!drag.moved) { push(); drag.moved = true; }
        model.nodes.forEach(function (n) { var s = drag.start[n.id]; if (!s) return; n.x = s.x + dx; n.y = s.y + dy; if (snap) { n.x = Math.round(n.x / grid) * grid; n.y = Math.round(n.y / grid) * grid; } });
        draw();
      } else if (drag.kind === 'box') {
        var x1 = Math.min(drag.sx, w.x), y1 = Math.min(drag.sy, w.y); overlay.innerHTML = '<rect x="' + x1 + '" y="' + y1 + '" width="' + Math.abs(w.x - drag.sx) + '" height="' + Math.abs(w.y - drag.sy) + '" fill="rgba(14,140,134,.08)" stroke="#0E8C86" stroke-dasharray="4 3" stroke-width="' + (1 / view.k) + '"/>'; drag.ex = w.x; drag.ey = w.y;
      } else if (drag.kind === 'link') { var f = byId(drag.from); if (f) overlay.innerHTML = '<line x1="' + f.x + '" y1="' + f.y + '" x2="' + w.x + '" y2="' + w.y + '" stroke="#B8842F" stroke-width="' + (2 / view.k) + '" stroke-dasharray="6 4"/>'; }
    });
    function endPointer(e) {
      delete pts[e.pointerId]; stage.classList.remove('adg-grab');
      if (pinch) { if (Object.keys(pts).length < 2) pinch = null; return; }
      if (!drag) return;
      var d = drag; drag = null; overlay.innerHTML = '';
      if (d.kind === 'move') {
        if (d.moved) changed('move');
        else { var now = Date.now(); if (lastTap.id === d.id && now - lastTap.t < 350) { lastTap = { t: 0, id: null }; if (opts.onDblNode) opts.onDblNode(byId(d.id), api); } else lastTap = { t: now, id: d.id }; }
      } else if (d.kind === 'edge') { var now2 = Date.now(); if (lastTap.id === 'e' + d.id && now2 - lastTap.t < 350) { lastTap = { t: 0, id: null }; if (opts.onDblEdge) opts.onDblEdge(model.edges[d.id], d.id, api); } else lastTap = { t: now2, id: 'e' + d.id }; }
      else if (d.kind === 'box' && d.ex !== undefined) {
        var x1 = Math.min(d.sx, d.ex), x2 = Math.max(d.sx, d.ex), y1 = Math.min(d.sy, d.ey), y2 = Math.max(d.sy, d.ey); if (!d.add) sel = {};
        model.nodes.forEach(function (n) { if (n.x >= x1 && n.x <= x2 && n.y >= y1 && n.y <= y2) sel[n.id] = 1; }); drawNow(); if (opts.onSelect) opts.onSelect(Object.keys(sel), null, api);
      } else if (d.kind === 'link') {
        var tgt = nodeAt(document.elementFromPoint(e.clientX, e.clientY));
        if (tgt !== null && opts.onConnect) { var res = opts.onConnect(d.from, tgt, api); if (res) { push(); (Array.isArray(res) ? res : [res]).forEach(function (r) { model.edges.push(r); }); changed('connect'); } }
      }
    }
    stage.addEventListener('pointerup', endPointer); stage.addEventListener('pointercancel', endPointer);
    stage.addEventListener('dblclick', function (e) { var nid = nodeAt(e.target); if (nid !== null) { lastTap = { t: 0, id: null }; if (opts.onDblNode) opts.onDblNode(byId(nid), api); return; } var eid = edgeAt(e.target); if (eid !== null) { if (opts.onDblEdge) opts.onDblEdge(model.edges[eid], eid, api); return; } if (opts.onDblCanvas) opts.onDblCanvas(toWorld(e.clientX, e.clientY), api); });
    stage.addEventListener('wheel', function (e) { e.preventDefault(); var r = stage.getBoundingClientRect(); if (e.ctrlKey || Math.abs(e.deltaY) >= Math.abs(e.deltaX)) zoomAt(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0018)), e.clientX - r.left, e.clientY - r.top); else { view.x -= e.deltaX; draw(); } }, { passive: false });
    stage.tabIndex = 0;
    stage.addEventListener('keydown', function (e) {
      var k = e.key, mod = e.ctrlKey || e.metaKey;
      if (mod && (k === 'z' || k === 'Z')) { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
      if (mod && (k === 'y' || k === 'Y')) { e.preventDefault(); redo(); return; }
      if (mod && (k === 'a' || k === 'A')) { e.preventDefault(); selectAll(); return; }
      if ((k === 'Delete' || k === 'Backspace') && editable) { e.preventDefault(); removeSelected(); return; }
      if (k === 'Escape') { if (wrap.classList.contains('adg-full')) { wrap.classList.remove('adg-full'); document.documentElement.style.overflow = ''; setTimeout(fit, 30); } sel = {}; selE = null; setMode('select'); drawNow(); return; }
      var arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
      if (arrows[k] && Object.keys(sel).length) { e.preventDefault(); push(); var st = e.shiftKey ? 20 : grid; model.nodes.forEach(function (n) { if (sel[n.id]) { n.x += arrows[k][0] * st; n.y += arrows[k][1] * st; } }); changed('move'); }
      if (k === '+' || k === '=') zoomAt(1.2); if (k === '-') zoomAt(1 / 1.2); if (k === '0') fit();
    });
    var ro = null; try { ro = new ResizeObserver(function () { draw(); }); ro.observe(stage); } catch (er) { /* old browsers */ }
    function toSVG(o2) { return staticSvg(model, { title: (o2 && o2.title) || opts.exportTitle, fontScale: fontScale }); }
    var api = {
      el: wrap, stage: stage, svgEl: svg,
      getModel: function () { return model; }, setModel: function (m, keepView) { model = clone(m); sel = {}; selE = null; if (keepView) drawNow(); else fit(); },
      update: function (fn, why) { push(); fn(model); changed(why || 'edit'); }, redraw: drawNow, fit: fit, zoom: zoomAt, layout: applyLayout, selected: function () { return Object.keys(sel); }, selectedEdge: function () { return selE; },
      select: function (ids) { sel = {}; (ids || []).forEach(function (i) { sel[i] = 1; }); selE = null; drawNow(); },
      addNode: function (n) { push(); model.nodes.push(n); sel = {}; sel[n.id] = 1; changed('add'); return n; }, addEdge: function (e) { push(); model.edges.push(e); changed('connect'); },
      removeSelected: removeSelected, undo: undo, redo: redo, toSVG: toSVG, exportPng: exportPng, centre: centre, setMode: setMode, mode: function () { return mode; }, fontScale: function () { return fontScale; },
      worldCentre: function () { var r = stage.getBoundingClientRect(); return toWorld(r.left + r.width / 2, r.top + r.height / 2); }, menu: menu,
      destroy: function () { destroyed = true; closeMenu(); if (ro) ro.disconnect(); if (wrap.classList.contains('adg-full')) document.documentElement.style.overflow = ''; wrap.remove(); }
    };
    buildBar(); drawNow(); setTimeout(function () { if (opts.view) { view = opts.view; drawNow(); } else fit(); }, 0);
    return api;
  }


  // ------------------------------------------------------------------ free-form editor for any SVG chart
  // Every top-level element (text, shape, group) can be dragged, re-worded (double-click a text) or hidden (Delete);
  // the canvas can be enlarged so nothing is cut off and all text can be scaled. Edits are a small JSON object:
  //   { moves: { index: [dx, dy] }, texts: { index: 'new text' }, hidden: { index: 1 }, pad: n, fs: scale, sig: n }
  function svgUnits(svgEl) {
    var out = [], kids = svgEl.children, first = true;
    for (var i = 0; i < kids.length; i++) {
      var el = kids[i], tag = el.tagName.toLowerCase();
      if (tag === 'defs' || tag === 'title' || tag === 'style' || tag === 'metadata' || tag === 'clippath') continue;
      if (first && tag === 'rect') { first = false; var w = el.getAttribute('width'); if (w === '100%' || (+el.getAttribute('x') || 0) <= 0 && (+el.getAttribute('y') || 0) <= 0 && el.getAttribute('fill') && /^(#fff|#ffffff|white)$/i.test(el.getAttribute('fill'))) continue; }
      first = false; out.push(el);
    }
    return out;
  }
  function signature(svgStr) { var h = 0, s2 = String(svgStr); for (var i = 0; i < s2.length; i += 7) h = (h * 31 + s2.charCodeAt(i)) | 0; return h; }
  function applyToDom(svgEl, ed) {
    var units = svgUnits(svgEl);
    units.forEach(function (el, i) {
      el.setAttribute('data-ei', i);
      if (!el.hasAttribute('data-t0')) el.setAttribute('data-t0', el.getAttribute('transform') || '');
      var mv = ed.moves && ed.moves[i], t0 = el.getAttribute('data-t0');
      if (mv) el.setAttribute('transform', 'translate(' + mv[0] + ',' + mv[1] + ')' + (t0 ? ' ' + t0 : '')); else if (t0) el.setAttribute('transform', t0); else el.removeAttribute('transform');
      if (ed.texts && ed.texts[i] !== undefined && el.tagName.toLowerCase() === 'text') el.textContent = ed.texts[i];
      el.style.display = ed.hidden && ed.hidden[i] ? 'none' : '';
    });
    var fs = ed.fs || 1;
    Array.prototype.forEach.call(svgEl.querySelectorAll('text'), function (t) { if (!t.hasAttribute('data-fs0')) t.setAttribute('data-fs0', t.getAttribute('font-size') || ''); var f0 = parseFloat(t.getAttribute('data-fs0')); if (f0) t.setAttribute('font-size', (f0 * fs).toFixed(2)); });
    if (!svgEl.hasAttribute('data-vb0')) svgEl.setAttribute('data-vb0', svgEl.getAttribute('viewBox') || ('0 0 ' + (svgEl.getAttribute('width') || 600) + ' ' + (svgEl.getAttribute('height') || 400)));
    var vb = svgEl.getAttribute('data-vb0').split(/[\s,]+/).map(Number), pad = ed.pad || 0;
    svgEl.setAttribute('viewBox', [vb[0] - pad, vb[1] - pad, vb[2] + 2 * pad, vb[3] + 2 * pad].join(' '));
    svgEl.setAttribute('width', vb[2] + 2 * pad); svgEl.setAttribute('height', vb[3] + 2 * pad);
    var bg = svgEl.querySelector('rect'); if (bg && pad) { if (!bg.hasAttribute('data-bg0')) bg.setAttribute('data-bg0', [bg.getAttribute('x') || 0, bg.getAttribute('y') || 0, bg.getAttribute('width'), bg.getAttribute('height')].join('|')); var b0 = bg.getAttribute('data-bg0').split('|'); if (b0[2] !== '100%') { bg.setAttribute('x', +b0[0] - pad); bg.setAttribute('y', +b0[1] - pad); bg.setAttribute('width', +b0[2] + 2 * pad); bg.setAttribute('height', +b0[3] + 2 * pad); } }
    return units;
  }
  function cleanSvg(svgEl) {
    var c = svgEl.cloneNode(true);
    Array.prototype.forEach.call(c.querySelectorAll('[data-ei],[data-t0],[data-fs0],[data-bg0]'), function (el) { ['data-ei', 'data-t0', 'data-fs0', 'data-bg0'].forEach(function (a) { el.removeAttribute(a); }); if (el.style && el.style.outline) el.style.outline = ''; if (el.getAttribute('style') === '') el.removeAttribute('style'); });
    c.removeAttribute('data-vb0'); c.removeAttribute('style'); c.removeAttribute('class');
    var vb = (c.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number);
    if (vb.length === 4 && (vb[0] || vb[1])) { // normalise the origin to 0 0 so exporters that read the viewBox size keep working
      var g = c.ownerDocument.createElementNS(NS, 'g'); g.setAttribute('transform', 'translate(' + (-vb[0]) + ',' + (-vb[1]) + ')');
      var kids = Array.prototype.slice.call(c.childNodes).filter(function (n) { return !(n.nodeType === 1 && /^(defs|style|title)$/i.test(n.tagName)); });
      kids.forEach(function (n) { g.appendChild(n); }); c.appendChild(g); c.setAttribute('viewBox', '0 0 ' + vb[2] + ' ' + vb[3]);
    }
    if (!c.getAttribute('xmlns')) c.setAttribute('xmlns', NS);
    return new XMLSerializer().serializeToString(c);
  }
  function applyEdits(svgStr, ed) {
    if (!ed || typeof DOMParser === 'undefined' || (ed.sig && ed.sig !== signature(svgStr))) return svgStr;
    if (!(ed.moves && Object.keys(ed.moves).length) && !(ed.texts && Object.keys(ed.texts).length) && !(ed.hidden && Object.keys(ed.hidden).length) && !ed.pad && (!ed.fs || ed.fs === 1)) return svgStr;
    try { var doc = new DOMParser().parseFromString(svgStr, 'image/svg+xml'), el = doc.documentElement; if (el.tagName.toLowerCase() !== 'svg') return svgStr; applyToDom(el, ed); return cleanSvg(el); } catch (e) { return svgStr; }
  }
  function svgEditor(host, svgStr, edits, opts) {
    injectStyle(); opts = opts || {};
    var L = TXT[opts.lang === 'en' ? 'en' : 'id'], ed = clone(edits && (!edits.sig || edits.sig === signature(svgStr)) ? edits : {}); ed.sig = signature(svgStr);
    ed.moves = ed.moves || {}; ed.texts = ed.texts || {}; ed.hidden = ed.hidden || {};
    var hist = [], fut = [], sel = {}, view = { x: 0, y: 0, k: 1 };
    var wrap = document.createElement('div'); wrap.className = 'adg'; if (opts.height) wrap.style.height = typeof opts.height === 'number' ? opts.height + 'px' : opts.height;
    var bar = document.createElement('div'); bar.className = 'adg-bar'; var stage = document.createElement('div'); stage.className = 'adg-stage';
    var holder = document.createElement('div'); holder.style.cssText = 'position:absolute;left:0;top:0;transform-origin:0 0;user-select:none;-webkit-user-select:none;'; holder.innerHTML = svgStr; stage.appendChild(holder);
    var svgEl = holder.querySelector('svg'); svgEl.style.display = 'block'; svgEl.style.background = '#fff'; svgEl.style.boxShadow = '0 1px 6px rgba(0,0,0,.12)';
    var hint = document.createElement('div'); hint.className = 'adg-hint'; hint.textContent = opts.hint || (opts.lang === 'en' ? 'Drag any text or shape to move it. Double-click a text to edit it. Delete hides the selected element. Scroll or pinch to zoom.' : 'Seret teks atau bentuk apa saja untuk memindahkannya. Klik dua kali teks untuk mengubahnya. Delete menyembunyikan elemen terpilih. Gulir atau cubit untuk zoom.'); stage.appendChild(hint);
    wrap.appendChild(bar); wrap.appendChild(stage); host.appendChild(wrap);
    var zoomLbl = document.createElement('span'); zoomLbl.className = 'adg-zoom';
    function btn(label, icon, fn, cls) { var b = document.createElement('button'); b.type = 'button'; b.className = 'adg-btn' + (cls ? ' ' + cls : ''); b.title = label; b.innerHTML = (icon ? '<svg viewBox="0 0 24 24">' + (ICON[icon] || icon) + '</svg>' : '') + '<span>' + esc(label) + '</span>'; b.addEventListener('click', function (e) { e.preventDefault(); fn(b); }); bar.appendChild(b); return b; }
    var units = [];
    function render() { units = applyToDom(svgEl, ed); units.forEach(function (u, i) { u.style.outline = sel[i] ? '2px dashed #B8842F' : ''; u.style.cursor = 'move'; }); holder.style.transform = 'translate(' + view.x + 'px,' + view.y + 'px) scale(' + view.k + ')'; zoomLbl.textContent = Math.round(view.k * 100) + '%'; if (opts.onChange) opts.onChange(ed); }
    function push() { hist.push(JSON.stringify(ed)); if (hist.length > 60) hist.shift(); fut = []; }
    function fit() { var r = stage.getBoundingClientRect(), w = +svgEl.getAttribute('width'), h = +svgEl.getAttribute('height'); if (!r.width) { setTimeout(fit, 60); return; } var k = Math.min((r.width - 30) / w, (r.height - 30) / h, 2); view.k = Math.max(0.1, k); view.x = (r.width - w * view.k) / 2; view.y = (r.height - h * view.k) / 2; render(); }
    function zoomAt(f, sx, sy) { var r = stage.getBoundingClientRect(); if (sx === undefined) { sx = r.width / 2; sy = r.height / 2; } var k2 = Math.max(0.1, Math.min(6, view.k * f)); f = k2 / view.k; view.x = sx - (sx - view.x) * f; view.y = sy - (sy - view.y) * f; view.k = k2; render(); }
    btn(L.zoomOut, 'zoomOut', function () { zoomAt(1 / 1.25); }, 'icon'); bar.appendChild(zoomLbl); btn(L.zoomIn, 'zoomIn', function () { zoomAt(1.25); }, 'icon'); btn(L.fit, 'fit', fit);
    btn(opts.lang === 'en' ? 'Larger canvas' : 'Perbesar kanvas', '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5M9 12h6M12 9v6"/>', function () { push(); ed.pad = (ed.pad || 0) + 30; render(); fit(); });
    btn(opts.lang === 'en' ? 'Smaller canvas' : 'Perkecil kanvas', '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5M9 12h6"/>', function () { push(); ed.pad = Math.max(0, (ed.pad || 0) - 30); render(); fit(); });
    btn(L.bigger, 'text', function () { push(); ed.fs = Math.min(2.5, (ed.fs || 1) + 0.1); render(); }, 'icon'); btn(L.smaller, '<path d="M7 8h10M12 8v10M9 18h6M18 15h4"/>', function () { push(); ed.fs = Math.max(0.5, (ed.fs || 1) - 0.1); render(); }, 'icon');
    btn(L.undo, 'undo', undo, 'icon'); btn(L.redo, 'redo', redo, 'icon');
    btn(opts.lang === 'en' ? 'Reset' : 'Kembalikan semula', '<path d="M4 12a8 8 0 1 0 3-6.2M4 4v4h4"/>', function () { push(); ed = { sig: ed.sig, moves: {}, texts: {}, hidden: {} }; sel = {}; render(); fit(); });
    var bFull = btn(L.full, 'full', function () { var on = !wrap.classList.contains('adg-full'); wrap.classList.toggle('adg-full', on); document.documentElement.style.overflow = on ? 'hidden' : ''; setTimeout(fit, 30); }, 'icon');
    function undo() { if (!hist.length) return; fut.push(JSON.stringify(ed)); ed = JSON.parse(hist.pop()); render(); }
    function redo() { if (!fut.length) return; hist.push(JSON.stringify(ed)); ed = JSON.parse(fut.pop()); render(); }
    function unitOf(t) { while (t && t !== svgEl && t !== stage) { if (t.getAttribute && t.getAttribute('data-ei') !== null && t.parentNode === svgEl) return +t.getAttribute('data-ei'); t = t.parentNode; } return null; }
    var drag = null, pts = {}, pinch = null, lastTap = { t: 0, i: null };
    function svgScale() { var vb = svgEl.viewBox.baseVal; return (vb && vb.width ? vb.width / svgEl.getBoundingClientRect().width : 1); }
    stage.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse') e.preventDefault(); try { stage.focus({ preventScroll: true }); var gs = window.getSelection && window.getSelection(); if (gs) gs.removeAllRanges(); } catch (er) { /* ignore */ }
      pts[e.pointerId] = { x: e.clientX, y: e.clientY }; try { stage.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ }
      var ids = Object.keys(pts); if (ids.length === 2) { var a = pts[ids[0]], b = pts[ids[1]]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), k: view.k, vx: view.x, vy: view.y, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 }; drag = null; return; }
      var u = unitOf(e.target);
      if (u !== null) {
        if (e.shiftKey || e.ctrlKey || e.metaKey) { if (sel[u]) delete sel[u]; else sel[u] = 1; } else if (!sel[u]) { sel = {}; sel[u] = 1; }
        var st = {}; Object.keys(sel).forEach(function (k) { st[k] = (ed.moves[k] || [0, 0]).slice(); });
        drag = { kind: 'move', sx: e.clientX, sy: e.clientY, st: st, moved: false, u: u, sc: svgScale() }; render(); return;
      }
      sel = {}; render(); drag = { kind: 'pan', sx: e.clientX, sy: e.clientY, vx: view.x, vy: view.y }; stage.classList.add('adg-grab');
    });
    stage.addEventListener('pointermove', function (e) {
      if (!pts[e.pointerId]) return; pts[e.pointerId] = { x: e.clientX, y: e.clientY };
      if (pinch) { var ids = Object.keys(pts); if (ids.length < 2) return; var a = pts[ids[0]], b = pts[ids[1]], d = Math.hypot(a.x - b.x, a.y - b.y), k2 = Math.max(0.1, Math.min(6, pinch.k * d / pinch.d)), r = stage.getBoundingClientRect(), pcx = pinch.cx - r.left, pcy = pinch.cy - r.top; view.k = k2; view.x = pcx - (pcx - pinch.vx) * k2 / pinch.k; view.y = pcy - (pcy - pinch.vy) * k2 / pinch.k; render(); return; }
      if (!drag) return;
      if (drag.kind === 'pan') { view.x = drag.vx + e.clientX - drag.sx; view.y = drag.vy + e.clientY - drag.sy; holder.style.transform = 'translate(' + view.x + 'px,' + view.y + 'px) scale(' + view.k + ')'; return; }
      var dx = (e.clientX - drag.sx) * drag.sc, dy = (e.clientY - drag.sy) * drag.sc; if (!drag.moved && Math.abs(dx) + Math.abs(dy) < 2) return;
      if (!drag.moved) { push(); drag.moved = true; }
      Object.keys(drag.st).forEach(function (k) { ed.moves[k] = [Math.round(drag.st[k][0] + dx), Math.round(drag.st[k][1] + dy)]; }); render();
    });
    function end(e) {
      delete pts[e.pointerId]; stage.classList.remove('adg-grab'); if (pinch) { if (Object.keys(pts).length < 2) pinch = null; return; }
      var d = drag; drag = null; if (!d || d.kind !== 'move' || d.moved) return;
      var now = Date.now(); if (lastTap.i === d.u && now - lastTap.t < 350) { lastTap = { t: 0, i: null }; editText(d.u); } else lastTap = { t: now, i: d.u };
    }
    stage.addEventListener('pointerup', end); stage.addEventListener('pointercancel', end);
    stage.addEventListener('dblclick', function (e) { var u = unitOf(e.target); if (u !== null) editText(u); });
    stage.addEventListener('wheel', function (e) { e.preventDefault(); var r = stage.getBoundingClientRect(); zoomAt(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0018)), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
    stage.tabIndex = 0;
    stage.addEventListener('keydown', function (e) {
      var k = e.key, mod = e.ctrlKey || e.metaKey;
      if (mod && (k === 'z' || k === 'Z')) { e.preventDefault(); undo(); return; } if (mod && (k === 'y' || k === 'Y')) { e.preventDefault(); redo(); return; }
      if ((k === 'Delete' || k === 'Backspace') && Object.keys(sel).length) { e.preventDefault(); push(); Object.keys(sel).forEach(function (i) { ed.hidden[i] = 1; }); sel = {}; render(); return; }
      var arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
      if (arrows[k] && Object.keys(sel).length) { e.preventDefault(); push(); var st = e.shiftKey ? 10 : 1; Object.keys(sel).forEach(function (i) { var m = ed.moves[i] || [0, 0]; ed.moves[i] = [m[0] + arrows[k][0] * st, m[1] + arrows[k][1] * st]; }); render(); }
      if (k === 'Escape' && wrap.classList.contains('adg-full')) { wrap.classList.remove('adg-full'); document.documentElement.style.overflow = ''; setTimeout(fit, 30); }
    });
    function editText(i) {
      var el = units[i]; if (!el) return; var tEl = el.tagName.toLowerCase() === 'text' ? el : null; if (!tEl) return;
      var full = el.querySelector && el.querySelector('title') ? el.querySelector('title').textContent : null;
      var pop = document.createElement('div'); pop.className = 'adg-menu'; pop.style.padding = '10px'; pop.style.minWidth = '260px';
      pop.innerHTML = '<div style="font:600 13px ' + FONT + ';margin-bottom:6px">' + esc(opts.lang === 'en' ? 'Edit text' : 'Ubah teks') + '</div>';
      var inp = document.createElement('input'); inp.type = 'text'; inp.value = ed.texts[i] !== undefined ? ed.texts[i] : (full || tEl.textContent); inp.style.cssText = 'width:100%;padding:7px;border:1px solid #c9d6d4;border-radius:7px;font:14px ' + FONT;
      var ok = document.createElement('button'); ok.type = 'button'; ok.className = 'adg-btn on'; ok.style.marginTop = '8px'; ok.textContent = 'OK';
      pop.appendChild(inp); pop.appendChild(ok); (wrap.classList.contains('adg-full') ? wrap : document.body).appendChild(pop);
      var r = el.getBoundingClientRect(); pop.style.left = Math.max(6, Math.min(r.left, window.innerWidth - 280)) + 'px'; pop.style.top = Math.min(window.innerHeight - 120, r.bottom + 6) + 'px';
      function done(save) { if (save) { push(); ed.texts[i] = inp.value; render(); } pop.remove(); document.removeEventListener('pointerdown', out, true); }
      function out(ev) { if (!pop.contains(ev.target)) done(false); }
      ok.addEventListener('click', function () { done(true); }); inp.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') done(true); if (ev.key === 'Escape') done(false); });
      setTimeout(function () { inp.focus(); inp.select(); document.addEventListener('pointerdown', out, true); }, 20);
    }
    render(); setTimeout(fit, 0);
    return { el: wrap, getEdits: function () { return clone(ed); }, getSvg: function () { return cleanSvg(svgEl); }, fit: fit, destroy: function () { if (wrap.classList.contains('adg-full')) document.documentElement.style.overflow = ''; wrap.remove(); } };
  }

  function freeSpot(model, cx, cy, w, h) {
    w = w || 110; h = h || 56;
    for (var ring = 0; ring < 30; ring++) for (var k = 0; k < Math.max(1, ring * 8); k++) {
      var a = ring ? 2 * Math.PI * k / (ring * 8) : 0, x = Math.round((cx + ring * w * Math.cos(a)) / 10) * 10, y = Math.round((cy + ring * h * Math.sin(a)) / 10) * 10;
      if (!model.nodes.some(function (n) { return Math.abs(n.x - x) < w && Math.abs(n.y - y) < h; })) return { x: x, y: y };
    }
    return { x: cx, y: cy };
  }
  root.ArsDiagram = { freeSpot: freeSpot, create: create, svg: staticSvg, layout: layout, markup: markup, geom: geom, textW: textW, esc: esc, svgEditor: svgEditor, applyEdits: applyEdits, signature: signature };
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this);
