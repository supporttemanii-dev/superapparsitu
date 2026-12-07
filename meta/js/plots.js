/*
 * ARsitu Meta: publication-ready SVG figures (forest, funnel, Baujat, bubble, risk-of-bias traffic light and summary,
 * PRISMA 2020 flow diagram, network graph, SROC). Every function returns an SVG string with viewBox="0 0 W H" so the
 * same figure can be shown on screen, downloaded as SVG/PNG and placed in the Word report.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MetaPlots = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var INK = '#1B2B2D', MUTED = '#6B7F80', TEAL = '#0E8C86', DEEP = '#0B4F52', GOLD = '#B8842F', LINE = '#C9D6D5', RED = '#C8413A';
  var FONT = 'font-family="Inter, Arial, sans-serif"';
  function esc(s) { return String(s === undefined || s === null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function tw(s, size) { return String(s).length * (size || 12) * 0.56; }
  function fmtN(x, d, dec) { if (x === undefined || x === null || !isFinite(x)) return '-'; var s = Number(x).toFixed(d === undefined ? 2 : d); return dec === ',' ? s.replace('.', ',') : s; }
  function svg(w, h, body, title) { return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + Math.round(w) + ' ' + Math.round(h) + '" width="' + Math.round(w) + '" height="' + Math.round(h) + '" ' + FONT + ' font-size="12">' + (title ? '<title>' + esc(title) + '</title>' : '') + '<rect width="100%" height="100%" fill="#fff"/>' + body + '</svg>'; }
  function text(x, y, s, o) { o = o || {}; return '<text x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '"' + (o.anchor ? ' text-anchor="' + o.anchor + '"' : '') + (o.size ? ' font-size="' + o.size + '"' : '') + (o.weight ? ' font-weight="' + o.weight + '"' : '') + (o.fill ? ' fill="' + o.fill + '"' : ' fill="' + INK + '"') + (o.italic ? ' font-style="italic"' : '') + '>' + esc(s) + '</text>'; }
  function line(x1, y1, x2, y2, o) { o = o || {}; return '<line x1="' + x1.toFixed(1) + '" y1="' + y1.toFixed(1) + '" x2="' + x2.toFixed(1) + '" y2="' + y2.toFixed(1) + '" stroke="' + (o.stroke || INK) + '" stroke-width="' + (o.width || 1) + '"' + (o.dash ? ' stroke-dasharray="' + o.dash + '"' : '') + '/>'; }
  // nice ticks on a linear or log axis
  function ticks(lo, hi, log) {
    if (log) {
      var cands = [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100], out = cands.filter(function (t) { var l = Math.log(t); return l >= lo - 1e-9 && l <= hi + 1e-9; });
      while (out.length > 7) out = out.filter(function (_, i) { return i % 2 === 0 || out[i] === 1; });
      if (out.length < 2) out = [Math.exp(lo), 1, Math.exp(hi)].filter(function (v, i, a) { return a.indexOf(v) === i; }).sort(function (a, b) { return a - b; });
      return out.map(function (t) { return { v: Math.log(t), label: t }; });
    }
    var span = hi - lo || 1, step = Math.pow(10, Math.floor(Math.log10(span / 5))), m = span / step;
    step *= m > 7.5 ? 2 : m > 3.5 ? 1 : m > 1.5 ? 0.5 : 0.25;
    var out2 = []; for (var t = Math.ceil(lo / step) * step; t <= hi + 1e-9; t += step) out2.push({ v: t, label: Math.abs(t) < 1e-12 ? 0 : +t.toFixed(6) });
    return out2;
  }

  // ---------------------------------------------------------------- forest plot
  // rows: [{ label, est, lo, hi, w (percent), cols: [text...], kind: 'study'|'pooled'|'pi'|'header'|'blank', pi: [lo, hi] }]
  // opts: { ratio, colHeads, xLabel: [left, right], title, dec, digits, nullValue, fixedRange }
  function forest(rows, opts) {
    opts = opts || {}; var ratio = !!opts.ratio, dec = opts.dec || '.', dg = opts.digits === undefined ? 2 : opts.digits;
    var tr = function (x) { return ratio ? Math.exp(x) : x; };
    var hasNull = ratio || isFinite(opts.nullValue === undefined ? 0 : opts.nullValue);
    var vals = []; rows.forEach(function (r) { if (r.kind !== 'header' && r.kind !== 'blank') { [r.lo, r.hi].forEach(function (v) { if (isFinite(v)) vals.push(v); }); if (r.pi) r.pi.forEach(function (v) { if (isFinite(v)) vals.push(v); }); } });
    var nul = ratio ? 0 : (opts.nullValue === undefined ? 0 : opts.nullValue), lo = Math.min.apply(null, vals.concat(hasNull ? [nul] : [])), hi = Math.max.apply(null, vals.concat(hasNull ? [nul] : []));
    if (opts.fixedRange) { lo = opts.fixedRange[0]; hi = opts.fixedRange[1]; }
    var pad = (hi - lo) * 0.06 || 0.5; lo -= pad; hi += pad;
    var cols = opts.colHeads || [], labelW = Math.max(140, Math.max.apply(null, rows.map(function (r) { return tw(r.label || '', r.kind === 'pooled' ? 12.5 : 12); }).concat([120])) + 16);
    var colW = cols.map(function (h, j) { return Math.max(tw(h, 11.5), Math.max.apply(null, rows.map(function (r) { return tw((r.cols || [])[j] || '', 12); }).concat([30]))) + 18; });
    var plotW = 300, estW = 150, wW = opts.noWeights ? 0 : 60, left = 12 + labelW + colW.reduce(function (a, b) { return a + b; }, 0), x0 = left + 10, x1 = x0 + plotW;
    var rowH = 22, top = 46, H = top + rows.length * rowH + 64, W = x1 + 16 + estW + wW + 12;
    var X = function (v) { return x0 + (v - lo) / (hi - lo) * plotW; };
    var b = [];
    // headers
    b.push(text(12, 30, opts.studyHead || 'Study', { weight: 700 }));
    var cx = 12 + labelW; cols.forEach(function (h, j) { b.push(text(cx + colW[j] - 10, 30, h, { anchor: 'end', weight: 700, size: 11.5 })); cx += colW[j]; });
    b.push(text(x1 + 16 + estW - 4, 30, opts.estHead || (ratio ? 'Ratio [95% CI]' : 'Estimate [95% CI]'), { anchor: 'end', weight: 700, size: 11.5 }));
    if (wW) b.push(text(W - 12, 30, opts.weightHead || 'Weight', { anchor: 'end', weight: 700, size: 11.5 }));
    b.push(line(12, 38, W - 12, 38, { stroke: LINE }));
    var maxW = Math.max.apply(null, rows.map(function (r) { return r.kind === 'study' && isFinite(r.w) ? r.w : 0; }).concat([1]));
    rows.forEach(function (r, i) {
      var y = top + i * rowH + rowH / 2 + 4;
      if (r.kind === 'header') { b.push(text(12, y, r.label, { weight: 700, fill: DEEP })); return; }
      if (r.kind === 'blank') return;
      b.push(text(12, y, r.label || '', { weight: r.kind === 'pooled' ? 700 : 400, italic: r.kind === 'pi' }));
      var c2 = 12 + labelW; (r.cols || []).forEach(function (c, j) { b.push(text(c2 + colW[j] - 10, y, c, { anchor: 'end' })); c2 += colW[j]; });
      var yc = y - 4;
      if (r.kind === 'study' && isFinite(r.est)) {
        var l = Math.max(lo, r.lo), h = Math.min(hi, r.hi);
        b.push(line(X(l), yc, X(h), yc, { stroke: INK }));
        if (r.lo < lo) b.push('<path d="M' + X(lo).toFixed(1) + ' ' + yc + ' l6 -4 v8z" fill="' + INK + '"/>');
        if (r.hi > hi) b.push('<path d="M' + X(hi).toFixed(1) + ' ' + yc + ' l-6 -4 v8z" fill="' + INK + '"/>');
        var s = isFinite(r.w) ? 4 + 9 * Math.sqrt(r.w / maxW) : 5;
        if (r.est >= lo && r.est <= hi) b.push('<rect x="' + (X(r.est) - s / 2).toFixed(1) + '" y="' + (yc - s / 2).toFixed(1) + '" width="' + s.toFixed(1) + '" height="' + s.toFixed(1) + '" fill="' + (r.color || TEAL) + '"/>');
      } else if (r.kind === 'pooled' && isFinite(r.est)) {
        b.push('<path d="M' + X(r.lo).toFixed(1) + ' ' + yc + ' L' + X(r.est).toFixed(1) + ' ' + (yc - 7) + ' L' + X(r.hi).toFixed(1) + ' ' + yc + ' L' + X(r.est).toFixed(1) + ' ' + (yc + 7) + 'Z" fill="' + (r.color || DEEP) + '"/>');
      } else if (r.kind === 'pi' && r.pi) {
        b.push(line(X(Math.max(lo, r.pi[0])), yc, X(Math.min(hi, r.pi[1])), yc, { stroke: GOLD, width: 2.5 }));
      }
      var et = r.kind === 'pi' && r.pi ? '[' + fmtN(tr(r.pi[0]), dg, dec) + '; ' + fmtN(tr(r.pi[1]), dg, dec) + ']' : (isFinite(r.est) ? fmtN(tr(r.est), dg, dec) + ' [' + fmtN(tr(r.lo), dg, dec) + '; ' + fmtN(tr(r.hi), dg, dec) + ']' : '');
      b.push(text(x1 + 16 + estW - 4, y, et, { anchor: 'end', weight: r.kind === 'pooled' ? 700 : 400 }));
      if (wW && r.kind !== 'pi') b.push(text(W - 12, y, isFinite(r.w) ? fmtN(r.w, 1, dec) + '%' : '', { anchor: 'end', fill: MUTED }));
    });
    var yb = top + rows.length * rowH + 6;
    if (hasNull) b.push(line(X(nul), top - 4, X(nul), yb, { stroke: MUTED, dash: '3 3' }));
    b.push(line(x0, yb, x1, yb));
    ticks(lo, hi, ratio).forEach(function (t) { if (t.v < lo - 1e-9 || t.v > hi + 1e-9) return; var xx = X(t.v); b.push(line(xx, yb, xx, yb + 5)); b.push(text(xx, yb + 18, fmtN(t.label, ratio && t.label < 1 ? 2 : (Math.abs(t.label) < 10 && t.label % 1 ? 2 : 0), dec), { anchor: 'middle', size: 11 })); });
    if (opts.xLabel && hasNull) { b.push(text(X(nul) - 8, yb + 36, opts.xLabel[0], { anchor: 'end', size: 11, fill: MUTED })); b.push(text(X(nul) + 8, yb + 36, opts.xLabel[1], { size: 11, fill: MUTED })); }
    if (opts.footnote) b.push(text(12, H - 8, opts.footnote, { size: 11, fill: MUTED }));
    return svg(W, H, b.join(''), opts.title);
  }

  // ---------------------------------------------------------------- funnel plot (contour-enhanced)
  // pts: [{ y, se, label, filled }]; opts: { est, ratio, contours, dec, xTitle, yTitle }
  function funnel(pts, opts) {
    opts = opts || {}; var W = 560, H = 420, L = 64, R = 20, T = 20, B = 52, pw = W - L - R, ph = H - T - B, est = opts.est || 0;
    var seMax = Math.max.apply(null, pts.map(function (p) { return p.se; })) * 1.08 || 1;
    var span = Math.max.apply(null, pts.map(function (p) { return Math.abs(p.y - est); }).concat([1.96 * seMax])) * 1.1;
    var lo = est - span, hi = est + span;
    if (opts.contours) { lo = Math.min(lo, -1.2 * seMax); hi = Math.max(hi, 1.2 * seMax); }
    var X = function (v) { return L + (v - lo) / (hi - lo) * pw; }, Y = function (s) { return T + s / seMax * ph; };
    var b = ['<defs><clipPath id="fclip"><rect x="' + L + '" y="' + T + '" width="' + pw + '" height="' + ph + '"/></clipPath></defs><g clip-path="url(#fclip)">'];
    if (opts.contours) {
      var bands = [[1.645, '#C9DCDA'], [1.96, '#DCE8E7'], [2.576, '#EDF3F2']];
      // regions of significance around zero (or 0 on the log scale): p < .10, < .05, < .01
      bands.slice().reverse().forEach(function (bd) { var z = bd[0]; b.push('<path d="M' + X(0) + ' ' + Y(0) + ' L' + X(-z * seMax) + ' ' + Y(seMax) + ' L' + X(z * seMax) + ' ' + Y(seMax) + 'Z" fill="' + bd[1] + '"/>'); });
      b.push('<path d="M' + X(0) + ' ' + Y(0) + ' L' + X(-1.645 * seMax) + ' ' + Y(seMax) + ' L' + X(1.645 * seMax) + ' ' + Y(seMax) + 'Z" fill="#fff"/>');
    }
    b.push('<path d="M' + X(est) + ' ' + Y(0) + ' L' + X(est - 1.96 * seMax) + ' ' + Y(seMax) + ' M' + X(est) + ' ' + Y(0) + ' L' + X(est + 1.96 * seMax) + ' ' + Y(seMax) + '" stroke="' + MUTED + '" stroke-dasharray="4 3" fill="none"/>');
    b.push(line(X(est), Y(0), X(est), Y(seMax), { stroke: DEEP }));
    b.push('</g><rect x="' + L + '" y="' + T + '" width="' + pw + '" height="' + ph + '" fill="none" stroke="' + LINE + '"/>');
    pts.forEach(function (p) { b.push('<circle cx="' + X(p.y).toFixed(1) + '" cy="' + Y(p.se).toFixed(1) + '" r="4.5" fill="' + (p.filled ? '#fff' : TEAL) + '" stroke="' + (p.filled ? RED : DEEP) + '" stroke-width="1.2"><title>' + esc(p.label || '') + '</title></circle>'); });
    ticks(lo, hi, !!opts.ratio).forEach(function (t) { var xx = X(t.v); if (xx < L || xx > L + pw) return; b.push(line(xx, T + ph, xx, T + ph + 5)); b.push(text(xx, T + ph + 18, fmtN(t.label, opts.ratio && t.label >= 1 ? 0 : 2, opts.dec), { anchor: 'middle', size: 11 })); });
    ticks(0, seMax, false).forEach(function (t) { var yy = Y(t.v); b.push(line(L - 5, yy, L, yy)); b.push(text(L - 8, yy + 4, fmtN(t.label, 2, opts.dec), { anchor: 'end', size: 11 })); });
    b.push(text(L + pw / 2, H - 10, opts.xTitle || (opts.ratio ? 'Ratio (log scale)' : 'Effect'), { anchor: 'middle', size: 11.5, fill: MUTED }));
    b.push('<text transform="translate(16 ' + (T + ph / 2) + ') rotate(-90)" text-anchor="middle" font-size="11.5" fill="' + MUTED + '">' + esc(opts.yTitle || 'Standard error') + '</text>');
    return svg(W, H, b.join(''), 'Funnel plot');
  }

  // ---------------------------------------------------------------- scatter (Baujat, bubble for meta-regression)
  // pts: [{ x, y, r?, label }], opts: { xTitle, yTitle, fit: [[x, y], ...], labels: true, dec }
  function scatter(pts, opts) {
    opts = opts || {}; var W = 560, H = 420, L = 64, R = 20, T = 20, B = 52, pw = W - L - R, ph = H - T - B;
    var xs = pts.map(function (p) { return p.x; }), ys = pts.map(function (p) { return p.y; }).concat((opts.fit || []).map(function (f) { return f[1]; }));
    var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
    if (opts.zeroY) y0 = Math.min(0, y0); if (opts.zeroX) x0 = Math.min(0, x0);
    var px = (x1 - x0) * 0.08 || 1, py = (y1 - y0) * 0.08 || 1; x0 -= px; x1 += px; y0 -= py; y1 += py;
    var X = function (v) { return L + (v - x0) / (x1 - x0) * pw; }, Y = function (v) { return T + ph - (v - y0) / (y1 - y0) * ph; };
    var b = ['<rect x="' + L + '" y="' + T + '" width="' + pw + '" height="' + ph + '" fill="none" stroke="' + LINE + '"/>'];
    if (opts.fit && opts.fit.length) b.push('<path d="' + opts.fit.map(function (f, i) { return (i ? 'L' : 'M') + X(f[0]).toFixed(1) + ' ' + Y(f[1]).toFixed(1); }).join(' ') + '" stroke="' + GOLD + '" stroke-width="2" fill="none"/>');
    var rmax = Math.max.apply(null, pts.map(function (p) { return p.r || 1; }));
    pts.forEach(function (p) {
      var r = p.r ? 3 + 12 * Math.sqrt(p.r / rmax) : 4.5;
      b.push('<circle cx="' + X(p.x).toFixed(1) + '" cy="' + Y(p.y).toFixed(1) + '" r="' + r.toFixed(1) + '" fill="' + TEAL + '" fill-opacity="0.55" stroke="' + DEEP + '"><title>' + esc(p.label || '') + '</title></circle>');
      if (opts.labels && p.label) b.push(text(X(p.x) + r + 3, Y(p.y) + 4, p.label, { size: 10.5, fill: MUTED }));
    });
    ticks(x0, x1, false).forEach(function (t) { var xx = X(t.v); b.push(line(xx, T + ph, xx, T + ph + 5)); b.push(text(xx, T + ph + 18, fmtN(t.label, Math.abs(t.label) >= 10 ? 0 : 2, opts.dec), { anchor: 'middle', size: 11 })); });
    ticks(y0, y1, false).forEach(function (t) { var yy = Y(t.v); b.push(line(L - 5, yy, L, yy)); b.push(text(L - 8, yy + 4, fmtN(t.label, Math.abs(t.label) >= 10 ? 0 : 2, opts.dec), { anchor: 'end', size: 11 })); });
    b.push(text(L + pw / 2, H - 10, opts.xTitle || '', { anchor: 'middle', size: 11.5, fill: MUTED }));
    b.push('<text transform="translate(16 ' + (T + ph / 2) + ') rotate(-90)" text-anchor="middle" font-size="11.5" fill="' + MUTED + '">' + esc(opts.yTitle || '') + '</text>');
    return svg(W, H, b.join(''), opts.title);
  }

  // ---------------------------------------------------------------- risk of bias: traffic light and summary
  // studies: [{ label, j: { domainId: value }, overall }], domains: [{ id, short }], judge: MetaTools.JUDGE, lang
  function robTraffic(studies, domains, judge, lang, overallLabel) {
    var en = lang === 'en', labelW = Math.max(120, Math.max.apply(null, studies.map(function (s) { return tw(s.label, 12); })) + 20), cw = 38, top = 70, rh = 30;
    var cols = domains.concat([{ id: '_overall', short: overallLabel || (en ? 'Overall' : 'Keseluruhan') }]);
    var W = labelW + cols.length * cw + 20, H = top + studies.length * rh + 90, b = [];
    cols.forEach(function (d, j) { var x = labelW + j * cw + cw / 2; b.push('<text transform="translate(' + (x + 4) + ' ' + (top - 8) + ') rotate(-45)" font-size="11" fill="' + INK + '">' + esc(d.short) + '</text>'); });
    studies.forEach(function (s, i) {
      var y = top + i * rh + rh / 2;
      b.push(text(12, y + 4, s.label));
      cols.forEach(function (d, j) {
        var v = d.id === '_overall' ? s.overall : s.j[d.id], c = judge[v], x = labelW + j * cw + cw / 2;
        if (!c) { b.push('<circle cx="' + x + '" cy="' + y + '" r="11" fill="#fff" stroke="' + LINE + '"/>'); return; }
        b.push('<circle cx="' + x + '" cy="' + y + '" r="11" fill="' + c[0] + '"' + (d.id === '_overall' ? ' stroke="' + INK + '" stroke-width="1.4"' : '') + '><title>' + esc(en ? c[2] : c[1]) + '</title></circle>');
        b.push(text(x, y + 4.5, c[3], { anchor: 'middle', fill: '#fff', weight: 700, size: 12 }));
      });
    });
    var legend = []; studies.forEach(function (s) { cols.forEach(function (d) { var v = d.id === '_overall' ? s.overall : s.j[d.id]; if (v && legend.indexOf(v) < 0) legend.push(v); }); });
    var lx = 12, ly = top + studies.length * rh + 30;
    legend.forEach(function (v) { var c = judge[v]; if (!c) return; var lab = en ? c[2] : c[1]; if (lx + tw(lab, 11) + 40 > W) { lx = 12; ly += 20; } b.push('<circle cx="' + (lx + 8) + '" cy="' + (ly - 4) + '" r="7" fill="' + c[0] + '"/>'); b.push(text(lx + 20, ly, lab, { size: 11 })); lx += tw(lab, 11) + 44; });
    domains.forEach(function (d, j) { if (d.full) b.push(text(12, ly + 22 + j * 15, d.short + ': ' + d.full, { size: 10.5, fill: MUTED })); });
    H = ly + 30 + domains.filter(function (d) { return d.full; }).length * 15;
    return svg(W, H, b.join(''), 'Risk of bias');
  }
  function robSummary(studies, domains, judge, lang, order) {
    var en = lang === 'en', labelW = Math.max(160, Math.max.apply(null, domains.map(function (d) { return tw(d.full || d.short, 12); })) + 20), bw = 360, rh = 28, top = 20;
    var rows = domains.concat([{ id: '_overall', full: en ? 'Overall risk of bias' : 'Risiko bias keseluruhan' }]), W = labelW + bw + 30, H = top + rows.length * rh + 70, b = [];
    rows.forEach(function (d, i) {
      var y = top + i * rh, counts = {}, n = 0;
      studies.forEach(function (s) { var v = d.id === '_overall' ? s.overall : s.j[d.id]; if (v) { counts[v] = (counts[v] || 0) + 1; n++; } });
      b.push(text(labelW - 10, y + rh / 2 + 4, d.full || d.short, { anchor: 'end', weight: d.id === '_overall' ? 700 : 400 }));
      var x = labelW;
      (order || Object.keys(counts)).forEach(function (v) { if (!counts[v]) return; var w = bw * counts[v] / n, c = judge[v]; b.push('<rect x="' + x.toFixed(1) + '" y="' + (y + 4) + '" width="' + w.toFixed(1) + '" height="' + (rh - 8) + '" fill="' + (c ? c[0] : LINE) + '"><title>' + esc((c ? (en ? c[2] : c[1]) : v) + ': ' + counts[v]) + '</title></rect>'); if (w > 26) b.push(text(x + w / 2, y + rh / 2 + 4, Math.round(100 * counts[v] / n) + '%', { anchor: 'middle', fill: '#fff', size: 11, weight: 700 })); x += w; });
    });
    var lx = labelW, ly = top + rows.length * rh + 26;
    (order || []).forEach(function (v) { var c = judge[v]; if (!c) return; var lab = en ? c[2] : c[1]; b.push('<rect x="' + lx + '" y="' + (ly - 10) + '" width="12" height="12" fill="' + c[0] + '"/>'); b.push(text(lx + 17, ly, lab, { size: 11 })); lx += tw(lab, 11) + 36; });
    return svg(W, H, b.join(''), 'Risk of bias summary');
  }

  // ---------------------------------------------------------------- PRISMA 2020 flow diagram
  // c: counts object (see app); t: labels in the chosen language
  function prisma(c, t, opts) {
    opts = opts || {}; var other = !!opts.other, W = other ? 1000 : 700, b = [], boxW = 280, gap = 40, x1 = 56, x2 = x1 + boxW + gap, x3 = x2 + boxW + 60;
    function box(x, y, w, h, lines, o) {
      o = o || {};
      b.push('<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="4" fill="' + (o.fill || '#fff') + '" stroke="' + (o.stroke || DEEP) + '" stroke-width="1.2"/>');
      var yy = y + 18; lines.forEach(function (ln) { var bold = ln.charAt(0) === '*'; if (bold) ln = ln.slice(1); wrap(ln, w - 16, 11.5).forEach(function (part) { b.push(text(x + 8, yy, part, { size: 11.5, weight: bold ? 700 : 400 })); yy += 15; }); });
    }
    function wrap(s, w, size) { var words = String(s).split(' '), out = [], cur = ''; words.forEach(function (wd) { if (tw(cur + ' ' + wd, size) > w && cur) { out.push(cur); cur = wd; } else cur = cur ? cur + ' ' + wd : wd; }); if (cur) out.push(cur); return out; }
    function hgt(lines, w) { return 12 + lines.reduce(function (s, ln) { return s + wrap(ln.replace(/^\*/, ''), w - 16, 11.5).length * 15; }, 0); }
    function arrow(xa, ya, xb, yb) { b.push('<path d="M' + xa + ' ' + ya + ' L' + xb + ' ' + yb + '" stroke="' + INK + '" stroke-width="1.2" marker-end="url(#ah)"/>'); }
    b.push('<defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="' + INK + '"/></marker></defs>');
    var y = 20;
    b.push('<rect x="' + x1 + '" y="' + 4 + '" width="' + (boxW * 2 + gap) + '" height="26" rx="4" fill="' + GOLD + '"/>'); b.push(text(x1 + boxW + gap / 2, 22, t.head, { anchor: 'middle', fill: '#fff', weight: 700, size: 12 }));
    if (other) { b.push('<rect x="' + x3 + '" y="4" width="' + (W - x3 - 10) + '" height="26" rx="4" fill="#9AA5AE"/>'); b.push(text(x3 + (W - x3 - 10) / 2, 22, t.headOther, { anchor: 'middle', fill: '#fff', weight: 700, size: 12 })); }
    y = 44;
    var idL = [t.identified].concat(c.sources.map(function (s) { return s.name + ' (n = ' + s.n + ')'; })), idR = [t.removed, t.dups + ' (n = ' + c.duplicates + ')', t.automation + ' (n = ' + c.automation + ')', t.otherReasons + ' (n = ' + c.removedOther + ')'];
    var h1 = Math.max(hgt(idL, boxW), hgt(idR, boxW));
    box(x1, y, boxW, h1, idL); box(x2, y, boxW, h1, idR); arrow(x1 + boxW, y + h1 / 2, x2, y + h1 / 2);
    var stages = [
      [[t.screened + ' (n = ' + c.screened + ')'], [t.excludedTA + ' (n = ' + c.excludedTA + ')']],
      [[t.sought + ' (n = ' + c.sought + ')'], [t.notRetrieved + ' (n = ' + c.notRetrieved + ')']],
      [[t.assessed + ' (n = ' + c.assessed + ')'], [t.excludedFT].concat(c.reasons.map(function (r) { return r[0] + ' (n = ' + r[1] + ')'; }))],
      [['*' + t.included + ' (n = ' + c.included + ')'].concat(c.reports !== undefined ? [t.reports + ' (n = ' + c.reports + ')'] : [], c.pending ? [t.pending + ' (n = ' + c.pending + ')'] : []), null]
    ];
    var yPrev = y + h1;
    stages.forEach(function (st, i) {
      var yy = yPrev + 34, hh = Math.max(hgt(st[0], boxW), st[1] ? hgt(st[1], boxW) : 0, 40);
      arrow(x1 + boxW / 2, yPrev, x1 + boxW / 2, yy);
      box(x1, yy, boxW, hh, st[0], i === 3 ? { fill: '#E6F3F2' } : {});
      if (st[1]) { box(x2, yy, boxW, hh, st[1]); arrow(x1 + boxW, yy + hh / 2, x2, yy + hh / 2); }
      yPrev = yy + hh;
    });
    var H = yPrev + 20;
    // side labels
    var sec = [[44, 44 + h1, t.sIdent], [44 + h1 + 34, H - 20 - 0, t.sScreen]];
    b.push('<rect x="10" y="44" width="28" height="' + h1 + '" rx="4" fill="#CFE3E1"/>'); b.push('<text transform="translate(29 ' + (44 + h1 / 2) + ') rotate(-90)" text-anchor="middle" font-size="12" font-weight="700" fill="' + DEEP + '">' + esc(t.sIdent) + '</text>');
    var ys = 44 + h1 + 34, ye = H - 20; b.push('<rect x="10" y="' + ys + '" width="28" height="' + (ye - ys - 60) + '" rx="4" fill="#CFE3E1"/>'); b.push('<text transform="translate(29 ' + (ys + (ye - ys - 60) / 2) + ') rotate(-90)" text-anchor="middle" font-size="12" font-weight="700" fill="' + DEEP + '">' + esc(t.sScreen) + '</text>');
    b.push('<rect x="10" y="' + (ye - 52) + '" width="28" height="52" rx="4" fill="#CFE3E1"/>'); b.push('<text transform="translate(29 ' + (ye - 26) + ') rotate(-90)" text-anchor="middle" font-size="11" font-weight="700" fill="' + DEEP + '">' + esc(t.sIncl) + '</text>');
    if (other) {
      var oy = 44, oh = hgt([t.identifiedOther].concat(c.otherSources.map(function (s) { return s.name + ' (n = ' + s.n + ')'; })), W - x3 - 10);
      box(x3, oy, W - x3 - 10, oh, [t.identifiedOther].concat(c.otherSources.map(function (s) { return s.name + ' (n = ' + s.n + ')'; })), { stroke: '#7A8790' });
    }
    void sec;
    return svg(W, H, b.join(''), 'PRISMA 2020');
  }

  // ---------------------------------------------------------------- network graph
  function network(nma, opts) {
    opts = opts || {}; var n = nma.treatments.length, W = 520, H = 460, cx = W / 2, cy = H / 2 + 6, R = 170, b = [];
    var pos = nma.treatments.map(function (_, i) { var a = -Math.PI / 2 + 2 * Math.PI * i / n; return [cx + R * Math.cos(a), cy + R * Math.sin(a)]; });
    var kmax = Math.max.apply(null, nma.edges.map(function (e) { return e.k; }).concat([1]));
    nma.edges.forEach(function (e) {
      var a = pos[nma.treatments.indexOf(e.t1)], c = pos[nma.treatments.indexOf(e.t2)];
      b.push('<line x1="' + a[0].toFixed(1) + '" y1="' + a[1].toFixed(1) + '" x2="' + c[0].toFixed(1) + '" y2="' + c[1].toFixed(1) + '" stroke="' + TEAL + '" stroke-opacity="0.7" stroke-width="' + (1.5 + 7 * e.k / kmax).toFixed(1) + '"><title>' + esc(e.t1 + ' vs ' + e.t2 + ': ' + e.k) + '</title></line>');
      b.push(text((a[0] + c[0]) / 2, (a[1] + c[1]) / 2 - 4, String(e.k), { anchor: 'middle', size: 11, fill: DEEP, weight: 700 }));
    });
    nma.treatments.forEach(function (t, i) {
      var p = pos[i], size = opts.sizes ? 10 + 14 * Math.sqrt(opts.sizes[i] / Math.max.apply(null, opts.sizes)) : 14;
      b.push('<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="' + size.toFixed(1) + '" fill="' + DEEP + '"/>');
      var lx = p[0] + (p[0] >= cx ? 1 : -1) * (size + 6), anchor = Math.abs(p[0] - cx) < 5 ? 'middle' : (p[0] > cx ? 'start' : 'end'), ly = Math.abs(p[0] - cx) < 5 ? p[1] + (p[1] < cy ? -size - 8 : size + 18) : p[1] + 4;
      b.push(text(anchor === 'middle' ? p[0] : lx, ly, t, { anchor: anchor, weight: 700 }));
    });
    return svg(W, H, b.join(''), 'Network');
  }

  // ---------------------------------------------------------------- SROC plot (diagnostic accuracy)
  function sroc(d, opts) {
    opts = opts || {}; var W = 480, H = 460, L = 60, R = 20, T = 20, B = 54, pw = W - L - R, ph = H - T - B;
    var X = function (v) { return L + v * pw; }, Y = function (v) { return T + ph - v * ph; }, b = [];
    b.push('<rect x="' + L + '" y="' + T + '" width="' + pw + '" height="' + ph + '" fill="none" stroke="' + LINE + '"/>');
    for (var i = 0; i <= 10; i += 2) { var v = i / 10; b.push(line(X(v), T + ph, X(v), T + ph + 5)); b.push(text(X(v), T + ph + 18, fmtN(v, 1, opts.dec), { anchor: 'middle', size: 11 })); b.push(line(L - 5, Y(v), L, Y(v))); b.push(text(L - 8, Y(v) + 4, fmtN(v, 1, opts.dec), { anchor: 'end', size: 11 })); }
    var path = function (pts, col, dash, fill) { return '<path d="' + pts.map(function (p, k) { return (k ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1); }).join(' ') + (fill ? 'Z' : '') + '" fill="' + (fill || 'none') + '" stroke="' + col + '" stroke-width="1.5"' + (dash ? ' stroke-dasharray="' + dash + '"' : '') + '/>'; };
    b.push(path(d.predRegion, GOLD, '4 3')); b.push(path(d.confRegion, DEEP, '', 'rgba(14,140,134,0.12)'));
    b.push(path(d.sroc.curve, TEAL));
    var nmax = Math.max.apply(null, d.studies.map(function (s) { return s.raw.tp + s.raw.fp + s.raw.fn + s.raw.tn; }));
    d.studies.forEach(function (s) { var n = s.raw.tp + s.raw.fp + s.raw.fn + s.raw.tn, r = 3 + 7 * Math.sqrt(n / nmax); b.push('<circle cx="' + X(1 - s.spec).toFixed(1) + '" cy="' + Y(s.sens).toFixed(1) + '" r="' + r.toFixed(1) + '" fill="none" stroke="' + INK + '" stroke-opacity="0.7"><title>' + esc(s.label || '') + '</title></circle>'); });
    b.push('<circle cx="' + X(1 - d.spec.est).toFixed(1) + '" cy="' + Y(d.sens.est).toFixed(1) + '" r="5.5" fill="' + RED + '"/>');
    b.push(text(L + pw / 2, H - 12, opts.xTitle || '1 - specificity', { anchor: 'middle', size: 11.5, fill: MUTED }));
    b.push('<text transform="translate(16 ' + (T + ph / 2) + ') rotate(-90)" text-anchor="middle" font-size="11.5" fill="' + MUTED + '">' + esc(opts.yTitle || 'Sensitivity') + '</text>');
    var lg = opts.legend || ['SROC', 'Summary point', '95% confidence region', '95% prediction region'], ly = Y(0.3);
    [[TEAL, ''], [RED, 'dot'], [DEEP, ''], [GOLD, '4 3']].forEach(function (s, k) { var yy = ly + k * 16; if (s[1] === 'dot') b.push('<circle cx="' + (X(0.62) + 10) + '" cy="' + (yy - 4) + '" r="4" fill="' + RED + '"/>'); else b.push(line(X(0.62), yy - 4, X(0.62) + 20, yy - 4, { stroke: s[0], width: 1.6, dash: s[1] })); b.push(text(X(0.62) + 26, yy, lg[k], { size: 10.5 })); });
    return svg(W, H, b.join(''), 'SROC');
  }

  return { forest: forest, funnel: funnel, scatter: scatter, robTraffic: robTraffic, robSummary: robSummary, prisma: prisma, network: network, sroc: sroc, fmtN: fmtN, ticks: ticks };
});
