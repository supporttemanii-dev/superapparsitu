/*
 * ARsitu Meta: screening (title/abstract and full text). Blind voting, keyboard shortcuts, highlights, local relevance
 * ranking, optional AI suggestions, conflict resolution by the lead reviewer, and full-text files.
 */
const MetaScreen = (() => {
  const M = () => Meta;
  let st = null; // { stage, filter, sort, q, cur, rank, ai: {id: suggestion} }

  function queue() {
    const S = M().S, stage = st.stage, q = st.q.toLowerCase();
    let list = M().refList().filter(r => {
      const v = r.votes[stage] || {};
      if (st.filter === 'mine') return r.tahap === stage && !v.mine && !v.conflict && v.n < v.need;
      if (st.filter === 'conflict') return r.tahap === stage && v.conflict;
      if (st.filter === 'waiting') return r.tahap === stage && v.mine && !v.conflict;
      if (st.filter === 'done') return !!v.mine;
      return stage === 'ta' ? r.tahap !== 'duplicate' : ['ft', 'included', 'excluded_ft'].indexOf(r.tahap) >= 0;
    });
    if (q) list = list.filter(r => (r.judul + ' ' + r.abstrak + ' ' + r.penulis + ' ' + r.tahun).toLowerCase().indexOf(q) >= 0);
    if (st.sort === 'rank' && st.rank) list.sort((a, b) => (st.rank.scores[b.id] || 0) - (st.rank.scores[a.id] || 0));
    void S;
    return list;
  }
  function computeRank() {
    const stage = st.stage, sc = M().cfg('screening'), pr = M().cfg('protocol');
    const pool = M().refList().filter(r => stage === 'ta' ? r.tahap !== 'duplicate' : ['ft', 'included', 'excluded_ft'].indexOf(r.tahap) >= 0);
    const labels = {};
    pool.forEach(r => {
      const v = r.votes[stage] || {}, mine = v.mine && v.mine.decision, fin = stage === 'ta' ? r.keputusan_ta : r.keputusan_ft;
      const d = fin || mine; if (d === 'include' || d === 'maybe') labels[r.id] = 1; else if (d === 'exclude') labels[r.id] = 0;
    });
    st.rank = MetaAI.rank(pool, labels, { criteria: [pr.question, pr.p, pr.i, pr.c, pr.o, pr.include].join(' '), include: sc.include, exclude: sc.exclude });
    st.rankAt = Object.keys(labels).length;
  }
  function hl(text) {
    const sc = M().cfg('screening'); let s = esc(text || '');
    const mark = (words, cls) => words.filter(w => w && w.length > 1).forEach(w => { const re = new RegExp('(' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'gi'); s = s.replace(re, (m0) => `<mark class="${cls}">${m0}</mark>`); });
    mark(sc.include, 'hin'); mark(sc.exclude, 'hex');
    return s;
  }

  async function render(body, stage) {
    const S = M().S, lead = M().can('lead');
    if (!st || st.stage !== stage) st = { stage, filter: 'mine', sort: 'import', q: '', cur: null, rank: null, ai: {} };
    if (S.ui.preset) { st.filter = S.ui.preset === 'konflik' ? 'conflict' : 'mine'; S.ui.preset = null; }
    if (!M().can('vote') && st.filter === 'mine') st.filter = 'all';
    const c = M().counts(), sc = M().cfg('screening'), pr = M().cfg('protocol');
    const nMine = stage === 'ta' ? c.taMine : c.ftMine, nConf = stage === 'ta' ? c.taConflict : c.ftConflict;
    const filters = [['mine', L('Perlu suara saya', 'Need my vote'), nMine], ['waiting', L('Menunggu reviewer lain', 'Awaiting others'), null], ['done', L('Sudah saya nilai', 'I voted'), null], ['all', L('Semua', 'All'), null]];
    if (lead) filters.splice(1, 0, ['conflict', L('Konflik', 'Conflicts'), nConf]);
    body.innerHTML = `<div class="scr-head card"><div class="row wrap" style="justify-content:space-between;gap:10px">
        <div><b>${esc(stage === 'ta' ? L('Skrining judul dan abstrak', 'Title and abstract screening') : L('Skrining full-text', 'Full-text screening'))}</b><div class="small muted">${esc((stage === 'ta' ? sc.reviewersTA : sc.reviewersFT) + L(' reviewer per referensi, blind', ' reviewers per record, blind'))}</div></div>
        <div class="row wrap" style="gap:6px"><select class="inp sm" id="scSort" style="width:auto"><option value="import">${esc(L('Urutan impor', 'Import order'))}</option><option value="rank" ${st.sort === 'rank' ? 'selected' : ''}>${esc(L('Paling relevan dulu (AI lokal)', 'Most relevant first (local AI)'))}</option></select>
          <button class="btn sm line" id="scCrit">${I('doc')} ${esc(L('Kriteria', 'Criteria'))}</button></div></div>
      <div class="chips mt">${filters.map(f => `<button class="fchip ${st.filter === f[0] ? 'on' : ''}" data-f="${f[0]}">${esc(f[1])}${f[2] !== null ? ` <b>${fmt.n(f[2])}</b>` : ''}</button>`).join('')}</div>
      <input class="inp mt" id="scQ" placeholder="${esc(L('Cari di judul atau abstrak', 'Search titles or abstracts'))}" value="${esc(st.q)}"></div>
      <div class="scr-grid mt"><aside class="scr-list" id="scList"></aside><section id="scCard"></section></div>`;
    $$('[data-f]', body).forEach(b => b.onclick = () => { st.filter = b.dataset.f; st.cur = null; render(body, stage); });
    $('#scSort', body).onchange = (e) => { st.sort = e.target.value; if (st.sort === 'rank') computeRank(); st.cur = null; draw(); };
    $('#scQ', body).oninput = (e) => { st.q = e.target.value; draw(); };
    $('#scCrit', body).onclick = () => UI.sheet(`${pr.question ? `<p><b>${esc(pr.question)}</b></p>` : ''}<div class="pico small">${[['P', pr.p], ['I', pr.i], ['C', pr.c], ['O', pr.o]].filter(x => x[1]).map(x => `<div><b>${x[0]}</b> ${esc(x[1])}</div>`).join('')}</div>
      <h4 class="mt">${esc(L('Inklusi', 'Inclusion'))}</h4><p class="small pre">${esc(pr.include || '-')}</p><h4>${esc(L('Eksklusi', 'Exclusion'))}</h4><p class="small pre">${esc(pr.exclude || '-')}</p>`, { title: L('Kriteria kelayakan', 'Eligibility criteria') });
    if (st.sort === 'rank' && !st.rank) computeRank();
    const draw = () => {
      const list = queue();
      if (!st.cur || !list.some(r => r.id === st.cur)) st.cur = list.length ? list[0].id : null;
      $('#scList', body).innerHTML = `<div class="small muted" style="padding:8px 10px">${fmt.n(list.length)} ${esc(L('referensi', 'records'))}</div>` + list.slice(0, 300).map(r => `<button class="sl ${r.id === st.cur ? 'on' : ''}" data-id="${esc(r.id)}"><span class="sl-t">${esc(r.judul || '-')}</span><span class="sl-m">${esc(r.tahun || '')}${st.sort === 'rank' && st.rank ? ' · ' + Math.round(100 * (st.rank.scores[r.id] || 0)) + '%' : ''}${r.votes[stage] && r.votes[stage].mine ? ' · ' + esc(M().decLabel(r.votes[stage].mine.decision)) : ''}</span></button>`).join('') + (list.length > 300 ? `<div class="small muted" style="padding:8px">${esc(L('menampilkan 300 pertama', 'showing the first 300'))}</div>` : '');
      $$('.sl', body).forEach(b => b.onclick = () => { st.cur = b.dataset.id; draw(); if (window.innerWidth < 900) $('#scCard', body).scrollIntoView({ behavior: 'smooth' }); });
      card($('#scCard', body), list, draw);
    };
    draw();
    M().S.ui.onSync = () => draw();
    if (st.keys) document.removeEventListener('keydown', st.keys);
    st.keys = (e) => {
      if (!document.body.contains(body) || /INPUT|TEXTAREA|SELECT/.test((e.target || {}).tagName) || e.ctrlKey || e.metaKey || e.altKey || $('.overlay')) return;
      const k = e.key.toLowerCase(), map = { y: 'include', i: 'include', m: 'maybe', n: 'exclude', e: 'exclude' };
      if (map[k]) { const b = $(`[data-vote="${map[k]}"]`, body); if (b && !b.disabled) { e.preventDefault(); b.click(); } }
      if (k === 'arrowright' || k === 'j') { const b = $('#scNext', body); if (b) b.click(); }
      if (k === 'arrowleft' || k === 'k') { const b = $('#scPrev', body); if (b) b.click(); }
    };
    document.addEventListener('keydown', st.keys);
  }

  function card(el, list, redraw) {
    const S = M().S, stage = st.stage, r = st.cur ? S.refs.get(st.cur) : null, lead = M().can('lead'), canVote = M().can('vote');
    if (!r) { el.innerHTML = `<div class="card">${UI.empty(st.filter === 'mine' ? L('Tidak ada referensi yang menunggu suara Anda. Kerja bagus!', 'Nothing is waiting for your vote. Well done!') : L('Tidak ada referensi pada filter ini.', 'No records in this filter.'), 'check')}</div>`; return; }
    const v = r.votes[stage] || {}, idx = list.findIndex(x => x.id === r.id), sc = M().cfg('screening');
    const open = r.tahap === stage, conflictView = lead && v.conflict && open;
    const ai = st.ai[r.id], aiOn = MetaAI.configured();
    const voteBtns = stage === 'ta' ? [['include', L('Sertakan', 'Include'), 'ok', 'Y'], ['maybe', L('Mungkin', 'Maybe'), 'warn', 'M'], ['exclude', L('Keluarkan', 'Exclude'), 'bad', 'N']] : [['include', L('Sertakan', 'Include'), 'ok', 'Y'], ['exclude', L('Keluarkan', 'Exclude'), 'bad', 'N']];
    el.innerHTML = `<div class="card scr-card">
      <div class="row wrap small muted" style="justify-content:space-between"><span>${idx + 1} / ${list.length} · ${esc(r.label || MetaRefs.label(r))}</span><span class="chip ${M().STAGE_CHIP[r.tahap]}">${esc(M().STAGE()[r.tahap])}</span></div>
      <h2 class="scr-title">${hl(r.judul)}</h2>
      <div class="small">${esc(M().shortAuthors(r.penulis))}</div>
      <div class="small muted">${esc([r.jurnal, r.tahun, r.volume && ('vol ' + r.volume), r.halaman].filter(Boolean).join(' · '))}</div>
      <div class="row wrap mt" style="gap:6px">${r.doi ? `<a class="btn sm line" target="_blank" rel="noopener" href="https://doi.org/${esc(r.doi)}">DOI</a>` : ''}${r.pmid ? `<a class="btn sm line" target="_blank" rel="noopener" href="https://pubmed.ncbi.nlm.nih.gov/${esc(r.pmid)}/">PubMed</a>` : ''}
        <a class="btn sm line" target="_blank" rel="noopener" href="https://scholar.google.com/scholar?q=${encodeURIComponent(r.judul || '')}">Scholar</a>
        ${st.sort === 'rank' && st.rank ? `<span class="chip info" title="${esc(st.rank.trained ? L('model dilatih dari keputusan Anda', 'model trained on your decisions') : L('kemiripan dengan kriteria', 'similarity to the criteria'))}">${esc(L('Relevansi ', 'Relevance ')) + Math.round(100 * (st.rank.scores[r.id] || 0))}%</span>` : ''}
        ${aiOn && canVote ? `<button class="btn sm line" id="scAI">${I('rocket')} ${esc(L('Saran AI', 'AI suggestion'))}</button>` : ''}</div>
      ${ai ? `<div class="ai-box"><b>${esc(L('Saran AI: ', 'AI suggests: ')) + esc(M().decLabel(ai.decision))}</b> <span class="muted">(${Math.round(ai.confidence * 100)}%)</span><div class="small">${esc(ai.reason)}</div></div>` : ''}
      <div class="abstract">${hl(r.abstrak) || `<span class="muted">${esc(L('(tidak ada abstrak)', '(no abstract)'))}</span>`}</div>
      ${r.kata_kunci ? `<div class="small muted">${esc(L('Kata kunci: ', 'Keywords: '))}${hl(r.kata_kunci)}</div>` : ''}
      ${stage === 'ft' ? `<div class="ft-box mt" id="ftBox"></div>` : ''}
      ${v.all && (conflictView || !open) ? `<div class="votes mt">${v.all.map(x => `<div class="small">${esc(x.email)}: <span class="chip ${x.decision === 'include' ? 'ok' : x.decision === 'exclude' ? 'bad' : 'warn'}">${esc(M().decLabel(x.decision))}</span> ${esc(x.reason || '')} <span class="muted">${esc(x.note || '')}</span></div>`).join('')}</div>` : ''}
      ${!open ? `<div class="conn-ok mt">${esc(L('Keputusan: ', 'Decision: ') + M().STAGE()[r.tahap])}${r.alasan ? ' (' + esc(r.alasan) + ')' : ''}</div>` : ''}
      ${open && conflictView ? `<div class="resolve mt"><b>${esc(L('Putuskan konflik', 'Resolve the conflict'))}</b>
          ${stage === 'ft' ? `<select class="inp mt" id="rsReason"><option value="">${esc(L('Alasan eksklusi', 'Exclusion reason'))}</option>${sc.reasons.map(x => `<option>${esc(x)}</option>`).join('')}</select>` : ''}
          <div class="row mt" style="gap:8px"><button class="btn grow" data-resolve="include">${I('check')} ${esc(L('Sertakan', 'Include'))}</button><button class="btn danger grow" data-resolve="exclude">${I('x')} ${esc(L('Keluarkan', 'Exclude'))}</button></div></div>` : ''}
      ${open && canVote && !conflictView ? `<div class="vote-box mt">
          ${v.mine ? `<div class="small mb">${esc(L('Suara Anda: ', 'Your vote: '))}<b>${esc(M().decLabel(v.mine.decision))}</b>${v.mine.reason ? ' · ' + esc(v.mine.reason) : ''} <span class="muted">${esc(L('(boleh diubah sampai keputusan final)', '(can change until final)'))}</span></div>` : ''}
          ${stage === 'ft' ? `<select class="inp" id="vReason"><option value="">${esc(L('Alasan eksklusi (wajib bila keluarkan)', 'Exclusion reason (required to exclude)'))}</option>${sc.reasons.map(x => `<option ${v.mine && v.mine.reason === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>` : ''}
          <input class="inp mt" id="vNote" placeholder="${esc(L('Catatan (opsional)', 'Note (optional)'))}" value="${esc(v.mine ? v.mine.note : '')}">
          <div class="vote-row mt">${voteBtns.map(b => `<button class="btn vbtn ${b[2]} ${v.mine && v.mine.decision === b[0] ? 'chosen' : ''}" data-vote="${b[0]}">${esc(b[1])}<kbd>${b[3]}</kbd></button>`).join('')}</div>
          <div class="small muted mt">${esc(v.n + '/' + v.need + L(' suara masuk', ' votes in'))}</div></div>` : ''}
      <div class="row mt" style="justify-content:space-between"><button class="btn sm line" id="scPrev" ${idx > 0 ? '' : 'disabled'}>${I('back')} ${esc(L('Sebelumnya', 'Previous'))}</button>
        ${aiOn && canVote && st.filter === 'mine' ? `<button class="btn sm line" id="scAIall">${I('rocket')} ${esc(L('Saran AI 10 berikutnya', 'AI for the next 10'))}</button>` : ''}
        <button class="btn sm line" id="scNext" ${idx < list.length - 1 ? '' : 'disabled'}>${esc(L('Berikutnya', 'Next'))} ${I('chev')}</button></div></div>`;
    const moveTo = (d) => { const i = list.findIndex(x => x.id === st.cur) + d; if (list[i]) { st.cur = list[i].id; redraw(); } };
    const pv = $('#scPrev', el), nx = $('#scNext', el); if (pv) pv.onclick = () => moveTo(-1); if (nx) nx.onclick = () => moveTo(1);
    $$('[data-vote]', el).forEach(b => b.onclick = async () => {
      const decision = b.dataset.vote, reason = stage === 'ft' ? $('#vReason', el).value : '', note = $('#vNote', el).value;
      if (stage === 'ft' && decision === 'exclude' && !reason) { UI.toast(L('Pilih alasan eksklusi', 'Choose an exclusion reason'), 'bad'); $('#vReason', el).focus(); return; }
      $$('[data-vote]', el).forEach(x => { x.disabled = true; });
      try {
        const j = await S.be.call('vote', { id: r.id, stage, decision, reason, note });
        S.refs.set(r.id, j.ref);
        const nextList = queue(), at = list.findIndex(x => x.id === r.id);
        const next = st.filter === 'mine' ? (nextList.find((x, i) => i >= at && x.id !== r.id) || nextList[0]) : null;
        if (next) st.cur = next.id;
        if (st.sort === 'rank' && st.rank && (++st.votes || (st.votes = 1)) % 10 === 0) computeRank();
        if (j.decided) UI.toast(L('Keputusan final: ', 'Final decision: ') + M().STAGE()[j.ref.tahap], 'ok');
        ARSITU.log('screen', stage, 'meta');
        redraw();
      } catch (e) { $$('[data-vote]', el).forEach(x => { x.disabled = false; }); UI.toast(ARSITU.errText(e), 'bad'); }
    });
    $$('[data-resolve]', el).forEach(b => b.onclick = async () => {
      const decision = b.dataset.resolve, reason = stage === 'ft' ? $('#rsReason', el).value : '';
      if (stage === 'ft' && decision === 'exclude' && !reason) { UI.toast(L('Pilih alasan eksklusi', 'Choose an exclusion reason'), 'bad'); return; }
      try { const j = await S.be.call('resolve', { id: r.id, stage, decision, reason }); S.refs.set(r.id, j.ref); UI.toast(L('Konflik diputuskan', 'Conflict resolved'), 'ok'); redraw(); } catch (e) { UI.toast(ARSITU.errText(e), 'bad'); }
    });
    const ab = $('#scAI', el); if (ab) ab.onclick = async () => { ab.disabled = true; try { st.ai[r.id] = await MetaAI.suggest(r, critText(), stage, ARSITU.lang()); ARSITU.log('ai', 'screen', 'meta'); redraw(); } catch (e) { ab.disabled = false; UI.toast(ARSITU.errText(e), 'bad'); } };
    const aa = $('#scAIall', el); if (aa) aa.onclick = async () => {
      aa.disabled = true; const todo = list.slice(idx, idx + 10).filter(x => !st.ai[x.id]); let n = 0;
      for (const x of todo) { try { st.ai[x.id] = await MetaAI.suggest(x, critText(), stage, ARSITU.lang()); n++; aa.textContent = n + '/' + todo.length; } catch (e) { UI.toast(ARSITU.errText(e), 'bad'); break; } }
      redraw();
    };
    if (stage === 'ft') fullText($('#ftBox', el), r, redraw);
  }
  function critText() { const p = M().cfg('protocol'); return [p.question && 'Question: ' + p.question, p.p && 'Population: ' + p.p, p.i && 'Intervention/exposure: ' + p.i, p.c && 'Comparator: ' + p.c, p.o && 'Outcomes: ' + p.o, p.include && 'Include: ' + p.include, p.exclude && 'Exclude: ' + p.exclude].filter(Boolean).join('\n'); }

  function fullText(el, r, redraw) {
    const S = M().S, canUp = M().can('vote');
    el.innerHTML = `<div class="row wrap" style="gap:8px;align-items:center"><b class="grow">${I('clip')} ${esc(L('Berkas full-text', 'Full-text file'))}</b>
      ${r.berkas_id ? `<span class="small">${esc(r.berkas_nama)}</span><button class="btn sm line" id="ftView">${I('eye')} ${esc(L('Tampilkan', 'Show'))}</button>` : `<span class="small muted">${esc(L('belum ada', 'none yet'))}</span>`}
      ${canUp ? `<button class="btn sm line" id="ftUp">${I('upl')} ${esc(r.berkas_id ? L('Ganti', 'Replace') : L('Unggah PDF', 'Upload PDF'))}</button>` : ''}</div><div id="ftFrame"></div>`;
    const up = $('#ftUp', el);
    if (up) up.onclick = () => M().pickFile('.pdf,.doc,.docx,.html,.txt', async (f) => {
      if (f.size > 25e6) { UI.toast(L('Berkas maksimal 25 MB', 'Files up to 25 MB'), 'bad'); return; }
      up.disabled = true; up.textContent = L('mengunggah', 'uploading');
      try {
        const data = await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(',')[1]); fr.onerror = rej; fr.readAsDataURL(f); });
        await S.be.call('fileUpload', { id: r.id, name: f.name, mime: f.type || 'application/pdf', data });
        await M().loadRefs(false); UI.toast(L('Full-text diunggah', 'Full text uploaded'), 'ok'); redraw();
      } catch (e) { up.disabled = false; UI.toast(ARSITU.errText(e), 'bad'); }
    });
    const vw = $('#ftView', el);
    if (vw) vw.onclick = async () => {
      vw.disabled = true; const fr = $('#ftFrame', el); fr.innerHTML = UI.loader();
      try {
        const j = await S.be.call('fileGet', { id: r.id }), bin = atob(j.data), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
        const url = URL.createObjectURL(new Blob([u8], { type: j.mime || 'application/pdf' }));
        fr.innerHTML = `<div class="row mt" style="gap:8px"><a class="btn sm" href="${url}" target="_blank" rel="noopener">${esc(L('Buka di tab baru', 'Open in a new tab'))}</a><a class="btn sm line" href="${url}" download="${esc(j.name)}">${I('dl')} ${esc(L('Unduh', 'Download'))}</a></div>${/pdf/.test(j.mime) ? `<iframe class="pdf" src="${url}" title="PDF"></iframe>` : ''}`;
      } catch (e) { vw.disabled = false; fr.innerHTML = `<div class="err">${esc(ARSITU.errText(e))}</div>`; }
    };
  }
  return { render };
})();
