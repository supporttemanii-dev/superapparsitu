/* ARsitu Collect — interactive dashboard for one form: KPIs, daily progress, enumerators, per-question charts and a map */
const Dashboard = (() => {
  const PAL = ['#0E8C86', '#B8842F', '#0B4F52', '#5FB3AE', '#D9B571', '#2C6E70', '#8CCBC7', '#7A5A22', '#0B2A2C', '#A9D9D5'];
  let charts = [], map = null;
  function destroy() { charts.forEach(c => { try { c.destroy(); } catch (e) { /* ignore */ } }); charts = []; if (map) { try { map.remove(); } catch (e) { /* ignore */ } map = null; } }
  const day = s => String(s || '').slice(0, 10);
  function stats(nums) {
    const a = nums.filter(x => x !== '' && x !== null && !isNaN(x)).map(Number).sort((x, y) => x - y), n = a.length;
    if (!n) return null;
    const mean = a.reduce((s, x) => s + x, 0) / n, sd = n > 1 ? Math.sqrt(a.reduce((s, x) => s + (x - mean) * (x - mean), 0) / (n - 1)) : 0;
    const q = p => { const i = (n - 1) * p, lo = Math.floor(i), hi = Math.ceil(i); return a[lo] + (a[hi] - a[lo]) * (i - lo); };
    return { n, mean, sd, min: a[0], max: a[n - 1], med: q(.5), q1: q(.25), q3: q(.75), a };
  }
  let haveChart = true;
  // Chart.js when available; otherwise (offline, CDN blocked) simple HTML bars with the same numbers
  function chart(canvas, cfg) {
    if (haveChart && window.Chart) { const c = new Chart(canvas, cfg); charts.push(c); return c; }
    const box = canvas.parentNode, d = cfg.data, sets = d.datasets.filter(x => x.type !== 'line');
    box.style.height = 'auto';
    box.innerHTML = sets.map(ds => `${sets.length > 1 ? `<div class="small" style="font-weight:700;margin-top:6px">${esc(ds.label || '')}</div>` : ''}<div class="hbars">${d.labels.map((l, i) => { const v = ds.data[i] || 0, mx = Math.max.apply(null, ds.data.concat([1])); return `<div class="hb"><span class="hb-l" title="${esc(l)}">${esc(String(l).slice(0, 34))}</span><span class="hb-b"><i style="width:${Math.round(v / mx * 100)}%"></i></span><span class="hb-v">${fmt.n(v)}</span></div>`; }).join('')}</div>`).join('');
    return null;
  }
  const baseOpts = (extra) => Object.assign({ responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { grid: { display: false } }, y: { beginAtZero: true, ticks: { precision: 0 } } } }, extra || {});

  async function render(el, form, allRows, opts) {
    destroy();
    opts = opts || {};
    const st = opts.state || (opts.state = { from: '', to: '', enum: '' });
    const enums = Array.from(new Set(allRows.map(r => r._enumerator).filter(Boolean))).sort();
    const rows = allRows.filter(r => (!st.from || day(r._dikirim) >= st.from) && (!st.to || day(r._dikirim) <= st.to) && (!st.enum || r._enumerator === st.enum));
    const today = fmt.today(), wk = new Date(Date.now() - 6 * 864e5).toISOString().slice(0, 10);
    const notOk = rows.filter(r => r._status === 'tidak_memenuhi').length;
    const cols = Data.columns(form).filter(c => !c.q.pii);
    el.innerHTML = `
      <div class="filters card">
        <div class="field"><label>${esc(L('Dari tanggal', 'From'))}</label><input class="inp" type="date" id="dF" value="${esc(st.from)}"></div>
        <div class="field"><label>${esc(L('Sampai', 'To'))}</label><input class="inp" type="date" id="dT" value="${esc(st.to)}"></div>
        <div class="field"><label>Enumerator</label><select class="inp" id="dE"><option value="">${esc(L('Semua', 'All'))}</option>${enums.map(e => `<option ${e === st.enum ? 'selected' : ''}>${esc(e)}</option>`).join('')}</select></div>
        <button class="btn line sm" id="dR">${I('refresh')} ${esc(L('Muat ulang', 'Reload'))}</button>
      </div>
      <div class="kpis mt">
        <div class="kpi"><div class="k-lbl">${esc(L('Total respons', 'Total responses'))}</div><div class="k-val">${fmt.n(rows.length)}</div><div class="k-sub">${allRows.length !== rows.length ? esc(L('dari ', 'of ')) + fmt.n(allRows.length) : esc(L('semua data', 'all data'))}</div></div>
        <div class="kpi"><div class="k-lbl">${esc(L('Hari ini', 'Today'))}</div><div class="k-val">${fmt.n(rows.filter(r => day(r._dikirim) === today).length)}</div><div class="k-sub">${esc(L('7 hari: ', '7 days: '))}${fmt.n(rows.filter(r => day(r._dikirim) >= wk).length)}</div></div>
        <div class="kpi"><div class="k-lbl">${esc(L('Enumerator aktif', 'Active enumerators'))}</div><div class="k-val">${fmt.n(new Set(rows.map(r => r._enumerator).filter(Boolean)).size)}</div><div class="k-sub">${esc(L('publik: ', 'public: '))}${fmt.n(rows.filter(r => !r._enumerator).length)}</div></div>
        <div class="kpi"><div class="k-lbl">${esc(L('Respons terakhir', 'Latest response'))}</div><div class="k-val" style="font-size:17px">${rows.length ? esc(fmt.dt(rows.map(r => r._dikirim).sort().pop())) : '-'}</div><div class="k-sub">${notOk ? esc(L('tidak memenuhi kriteria: ', 'not eligible: ')) + fmt.n(notOk) : '&nbsp;'}</div></div>
      </div>
      ${rows.length ? `<div class="dash-grid mt">
        <div class="card"><h3>${esc(L('Progres harian', 'Daily progress'))}</h3><div class="chart-box"><canvas id="cDay"></canvas></div></div>
        <div class="card"><h3>${esc(L('Per enumerator', 'By enumerator'))}</h3><div class="chart-box"><canvas id="cEnum"></canvas></div></div>
      </div>
      <div id="dMap"></div>
      <h3 class="sec-title mt2">${esc(L('Ringkasan per pertanyaan', 'Summary per question'))}</h3>
      <div class="dash-grid" id="dQ"></div>` : UI.empty(L('Belum ada respons untuk filter ini.', 'No responses for this filter yet.'), 'chart')}`;
    $('#dF', el).onchange = e => { st.from = e.target.value; render(el, form, allRows, opts); };
    $('#dT', el).onchange = e => { st.to = e.target.value; render(el, form, allRows, opts); };
    $('#dE', el).onchange = e => { st.enum = e.target.value; render(el, form, allRows, opts); };
    $('#dR', el).onclick = () => opts.onReload && opts.onReload();
    if (!rows.length) return;
    try { await Lib.chart(); haveChart = true; Chart.defaults.font.family = "Inter, 'Segoe UI', sans-serif"; Chart.defaults.color = '#557072'; } catch (e) { haveChart = false; }
    // daily
    const days = {}; rows.forEach(r => { const d = day(r._dikirim); days[d] = (days[d] || 0) + 1; });
    const dk = Object.keys(days).sort(), cum = []; dk.reduce((s, d) => { s += days[d]; cum.push(s); return s; }, 0);
    chart($('#cDay', el), { type: 'bar', data: { labels: dk, datasets: [{ type: 'bar', label: L('per hari', 'per day'), data: dk.map(d => days[d]), backgroundColor: '#0E8C86', borderRadius: 4, yAxisID: 'y' }, { type: 'line', label: L('kumulatif', 'cumulative'), data: cum, borderColor: '#B8842F', backgroundColor: '#B8842F', tension: .25, pointRadius: 0, yAxisID: 'y2' }] },
      options: baseOpts({ plugins: { legend: { display: true, position: 'bottom' } }, scales: { x: { grid: { display: false } }, y: { beginAtZero: true, ticks: { precision: 0 } }, y2: { beginAtZero: true, position: 'right', grid: { display: false }, ticks: { precision: 0 } } } }) });
    const en = {}; rows.forEach(r => { const k = r._enumerator || L('(publik)', '(public)'); en[k] = (en[k] || 0) + 1; });
    const ek = Object.keys(en).sort((a, b) => en[b] - en[a]).slice(0, 15);
    chart($('#cEnum', el), { type: 'bar', data: { labels: ek.map(e => e.split('@')[0]), datasets: [{ data: ek.map(k => en[k]), backgroundColor: '#0B4F52', borderRadius: 4 }] }, options: baseOpts({ indexAxis: 'y', scales: { x: { beginAtZero: true, ticks: { precision: 0 } }, y: { grid: { display: false } } } }) });
    // map of GPS answers
    const geoCols = cols.filter(c => c.q.tipe === 'lokasi');
    const pts = []; rows.forEach(r => geoCols.forEach(c => { const m = /(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/.exec(String(r[c.key] || '')); if (m) pts.push([+m[1], +m[2], r]); }));
    if (pts.length) {
      $('#dMap', el).innerHTML = `<div class="card mt"><h3>${esc(L('Peta lokasi', 'Location map'))} <span class="chip">${pts.length}</span></h3><div id="lmap" class="map-box"></div></div>`;
      try {
        await Lib.leaflet();
        map = window.L.map($('#lmap', el)); window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(map);
        const grp = window.L.featureGroup(pts.map(p => window.L.circleMarker([p[0], p[1]], { radius: 6, color: '#0B4F52', weight: 1, fillColor: '#0E8C86', fillOpacity: .85 }).bindPopup(esc(fmt.dt(p[2]._dikirim)) + '<br>' + esc(p[2]._enumerator || L('(publik)', '(public)'))))).addTo(map);
        map.fitBounds(grp.getBounds().pad(0.2), { maxZoom: 15 });
      } catch (e) { $('#lmap', el).innerHTML = `<p class="err">${esc(e.message)}</p>`; }
    }
    // per question
    const host = $('#dQ', el);
    const seen = {};
    cols.forEach((c, i) => {
      const q = c.q;
      if (q.tipe === 'matriks') { if (seen[q.id]) return; seen[q.id] = 1; }
      const card = document.createElement('div'); card.className = 'card';
      const vals = rows.map(r => r[c.key]).filter(v => v !== '' && v !== null && v !== undefined);
      const head = `<h3 class="qh">${esc(q.tipe === 'matriks' ? q.label : c.label)}</h3><div class="small muted">${esc(q.id)} · n = ${fmt.n(q.tipe === 'matriks' ? rows.length : vals.length)}</div>`;
      if (['pilihan', 'dropdown', 'ya_tidak', 'kotakcentang'].includes(q.tipe)) {
        const ops = Data.options(q), cnt = ops.map(o => vals.filter(v => q.tipe === 'kotakcentang' ? String(v).split(/\s+/).includes(String(o.v)) : String(v) === String(o.v)).length);
        const base = q.tipe === 'kotakcentang' ? rows.length : vals.length;
        card.innerHTML = head + `<div class="chart-box" style="height:${Math.max(160, ops.length * 34 + 40)}px"><canvas></canvas></div>` + (q.tipe === 'kotakcentang' ? `<div class="help">${esc(L('Persen dari semua responden (bisa memilih lebih dari satu).', 'Percent of all respondents (several choices allowed).'))}</div>` : '');
        host.appendChild(card);
        chart($('canvas', card), { type: 'bar', data: { labels: ops.map(o => o.l), datasets: [{ data: cnt, backgroundColor: ops.map((o, k) => PAL[k % PAL.length]), borderRadius: 4 }] },
          options: baseOpts({ indexAxis: 'y', scales: { x: { beginAtZero: true, ticks: { precision: 0 } }, y: { grid: { display: false } } }, plugins: { legend: { display: false }, tooltip: { callbacks: { label: t => t.raw + ' (' + fmt.pct(t.raw, base) + ')' } } } }) });
      } else if (q.tipe === 'matriks') {
        const ops = q.opsi || [], rws = q.baris || [];
        card.innerHTML = head + `<div class="chart-box" style="height:${Math.max(180, rws.length * 38 + 60)}px"><canvas></canvas></div>`; host.appendChild(card);
        chart($('canvas', card), { type: 'bar', data: { labels: rws.map(b => b.l), datasets: ops.map((o, k) => ({ label: o.l, data: rws.map(b => rows.filter(r => String(r[q.id + '__' + b.v]) === String(o.v)).length), backgroundColor: PAL[k % PAL.length] })) },
          options: baseOpts({ indexAxis: 'y', plugins: { legend: { display: true, position: 'bottom' } }, scales: { x: { stacked: true, beginAtZero: true, ticks: { precision: 0 } }, y: { stacked: true, grid: { display: false } } } }) });
      } else if (Data.isNumeric(q)) {
        const s = stats(vals);
        if (!s) { card.innerHTML = head + `<p class="muted small">${esc(L('Belum ada nilai.', 'No values yet.'))}</p>`; host.appendChild(card); return; }
        const discrete = ['rating', 'skala_linear'].includes(q.tipe) || (s.max - s.min <= 12 && s.a.every(x => Math.round(x) === x));
        let labels, data;
        if (discrete) { labels = []; for (let v = Math.floor(s.min); v <= Math.ceil(s.max); v++) labels.push(v); data = labels.map(v => s.a.filter(x => x === v).length); }
        else { const k = Math.min(12, Math.max(5, Math.ceil(Math.sqrt(s.n)))), w = (s.max - s.min) / k || 1; labels = []; data = []; for (let b = 0; b < k; b++) { const lo = s.min + b * w, hi = lo + w; labels.push(fmt.n(lo, 1) + '–' + fmt.n(hi, 1)); data.push(s.a.filter(x => x >= lo && (b === k - 1 ? x <= hi : x < hi)).length); } }
        card.innerHTML = head + `<div class="num-stats"><span><b>${fmt.n(s.mean, 2)}</b>${esc(L('rerata', 'mean'))}</span><span><b>${fmt.n(s.sd, 2)}</b>SD</span><span><b>${fmt.n(s.med, 2)}</b>median</span><span><b>${fmt.n(s.min, 2)}–${fmt.n(s.max, 2)}</b>${esc(L('rentang', 'range'))}</span></div><div class="chart-box" style="height:180px"><canvas></canvas></div>`;
        host.appendChild(card);
        chart($('canvas', card), { type: 'bar', data: { labels, datasets: [{ data, backgroundColor: '#5FB3AE', borderRadius: 3 }] }, options: baseOpts() });
      } else if (q.tipe === 'teks' || q.tipe === 'paragraf') {
        const last = rows.filter(r => r[c.key]).slice(-5).reverse();
        card.innerHTML = head + (last.length ? `<div class="quotes">${last.map(r => `<blockquote>${esc(String(r[c.key]).slice(0, 280))}<cite>${esc(fmt.dt(r._dikirim))}</cite></blockquote>`).join('')}</div>` : `<p class="muted small">${esc(L('Belum ada jawaban.', 'No answers yet.'))}</p>`);
        host.appendChild(card);
      } else if (q.tipe === 'foto' || q.tipe === 'tandatangan') {
        card.innerHTML = head + `<p class="small">${fmt.n(vals.length)} ${esc(L('berkas tersimpan di folder Drive proyek.', 'files saved in the project Drive folder.'))}</p>`; host.appendChild(card);
      } else if (['tanggal', 'tanggalwaktu'].includes(q.tipe)) {
        const sv = vals.map(String).sort();
        card.innerHTML = head + `<p class="small">${esc(L('Paling awal', 'Earliest'))}: <b>${esc(sv[0] || '-')}</b> · ${esc(L('paling akhir', 'latest'))}: <b>${esc(sv[sv.length - 1] || '-')}</b></p>`; host.appendChild(card);
      }
    });
  }
  return { render, destroy };
})();
