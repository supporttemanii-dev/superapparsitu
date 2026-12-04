/*
 * ARsitu Collect — data access.
 *   central(): the ARsitu server (projects, members, access) through the shared ARsitu session.
 *   conn():    the project's Konektor Data in the owner's Google Drive (forms, answers, tasks). ARsitu's server never sees these.
 *   Offline:   forms are cached in IndexedDB; answers are queued on the device and sent when the connection returns.
 */
const API = (() => {
  const listeners = [];
  const emit = () => listeners.forEach(fn => { try { fn(); } catch (e) { /* ignore */ } });
  const token = () => { const s = ARSITU.session(); return s ? s.token : ''; };

  function central(a, body) { return ARSITU.post(Object.assign({ a, session: true }, body || {})); }

  async function conn(project, a, body, opts) {
    if (!project || !project.connector) throw new Error('NOT_BOUND');
    const payload = Object.assign({ a, project: project.id }, body || {});
    if (!(opts && opts.anonymous)) payload.session = token();
    let r;
    try { r = await fetch(project.connector, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(payload), redirect: 'follow' }); }
    catch (e) { throw new Error('NETWORK'); }
    let j; try { j = await r.json(); } catch (e) { throw new Error(L('Konektor tidak menjawab dengan benar. Pastikan akses deployment "Siapa saja" dan URL berakhiran /exec.', 'The connector did not answer correctly. Check the deployment access is "Anyone" and the URL ends in /exec.')); }
    if (!j || j.ok === false) throw new Error((j && j.error) || 'CONNECTOR');
    return j;
  }

  // ---------------------------------------------------------------- cached reads (work offline)
  async function cached(key, fetcher) {
    try { const v = await fetcher(); Store.put('cache', { t: Date.now(), v }, key).catch(() => {}); return v; }
    catch (e) {
      if (e.message === 'NETWORK') { const c = await Store.get('cache', key).catch(() => null); if (c) { const v = c.v; v._offline = c.t; return v; } }
      throw e;
    }
  }
  const projects = () => cached('projects_' + ARSITU.email(), () => central('projects'));
  const forms = (p) => cached('forms_' + p.id + '_' + ARSITU.email(), () => conn(p, 'forms'));

  // ---------------------------------------------------------------- answers queue
  let flushing = null;
  async function queueAll() { try { return await Store.all('queue'); } catch (e) { return []; } }
  async function submit(project, item, anonymous) {
    const rec = { uuid: item.uuid, project: { id: project.id, connector: project.connector, name: project.name }, anonymous: !!anonymous, item, added: Date.now(), tries: 0, error: '', email: anonymous ? '' : ARSITU.email() };
    await Store.put('queue', rec);
    emit();
    await flush();
    const left = await Store.get('queue', item.uuid).catch(() => null);
    if (left && left.error && left.error !== 'NETWORK') throw new Error(left.error);
    return { queued: !!left };
  }
  async function flush() {
    if (flushing) return flushing;
    flushing = (async () => {
      const all = await queueAll();
      if (!all.length || !navigator.onLine) return 0;
      const groups = {};
      all.forEach(r => {
        if (!r.anonymous && r.email && r.email !== ARSITU.email()) return; // another account's answers wait for that account
        const k = r.project.id + '|' + (r.anonymous ? 'a' : 's');
        (groups[k] = groups[k] || []).push(r);
      });
      let sent = 0;
      for (const k of Object.keys(groups)) {
        const list = groups[k];
        for (let i = 0; i < list.length; i += 20) {
          const chunk = list.slice(i, i + 20);
          try {
            const j = await conn(chunk[0].project, 'submit', { items: chunk.map(r => r.item) }, { anonymous: chunk[0].anonymous });
            for (const res of j.results || []) {
              const r = chunk.find(x => x.uuid === res.uuid); if (!r) continue;
              if (res.ok) { await Store.del('queue', r.uuid); sent++; } else { r.tries++; r.error = res.error || 'ERROR'; await Store.put('queue', r); }
            }
          } catch (e) {
            for (const r of chunk) { r.tries++; r.error = e.message; await Store.put('queue', r); }
            if (e.message === 'NETWORK') break;
          }
        }
      }
      emit();
      return sent;
    })();
    try { return await flushing; } finally { flushing = null; }
  }
  window.addEventListener('online', () => { UI.netbar(); flush().then(n => { if (n) UI.toast(L(n + ' jawaban terkirim dari antrean', n + ' queued answers sent'), 'ok'); }); });
  window.addEventListener('offline', () => UI.netbar());
  setInterval(() => { if (navigator.onLine) flush().catch(() => {}); }, 60000);

  return {
    central, conn, projects, forms, submit, flush, queueAll, onChange: fn => listeners.push(fn),
    removeQueued: async (uuid) => { await Store.del('queue', uuid); emit(); },
    queueCount: async () => (await queueAll()).length
  };
})();
