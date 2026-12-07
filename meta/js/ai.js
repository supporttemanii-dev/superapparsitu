/*
 * ARsitu Meta: screening assistance.
 *   Local relevance ranking (nothing leaves the browser): TF-IDF of title, abstract and keywords, a logistic model trained
 *   on the decisions made so far (active learning in the style of ASReview); before enough decisions exist, records are
 *   ranked by similarity to the eligibility criteria and by the highlight keywords.
 *   Optional AI suggestions with the user's own API key (same settings as ARsitu Q): one suggestion per record, never a vote.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MetaAI = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var STOP = ('a an and are as at be by for from has have in into is it its of on or that the their this to was were with which who whom whose will not no than then there these they ' +
    'we our study studies patient patients result results conclusion conclusions method methods background objective aim aims using used use among between after before during ' +
    'dan yang di ke dari untuk pada dengan dalam ini itu adalah sebagai atau oleh juga karena tidak akan telah serta antara bagi hasil metode penelitian studi pasien').split(' ');
  var stop = {}; STOP.forEach(function (w) { stop[w] = 1; });
  function stem(w) { return w.length > 5 ? w.replace(/(ations?|ments?|ingly|ings?|ies|es|s|ed|ly|nya|kan|an)$/, '') : w; }
  function tokens(s) {
    return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9\s-]/g, ' ').split(/[\s-]+/)
      .filter(function (w) { return w.length > 2 && !stop[w] && !/^\d+$/.test(w); }).map(stem);
  }
  function textOf(r) { return (r.judul || '') + ' ' + (r.judul || '') + ' ' + (r.abstrak || '') + ' ' + (r.kata_kunci || ''); }

  function vectorize(docs) {
    var df = {}, N = docs.length, toks = docs.map(function (d) { var t = tokens(d), seen = {}; t.forEach(function (w) { if (!seen[w]) { seen[w] = 1; df[w] = (df[w] || 0) + 1; } }); return t; });
    var vocab = {}, nv = 0; Object.keys(df).forEach(function (w) { if (df[w] >= 2 && (N < 10 || df[w] < 0.6 * N)) vocab[w] = nv++; });
    var vecs = toks.map(function (t) {
      var tf = {}; t.forEach(function (w) { if (vocab[w] !== undefined) tf[w] = (tf[w] || 0) + 1; });
      var v = {}, norm = 0; Object.keys(tf).forEach(function (w) { var x = (1 + Math.log(tf[w])) * Math.log((N + 1) / (df[w] + 1)); v[vocab[w]] = x; norm += x * x; });
      norm = Math.sqrt(norm) || 1; Object.keys(v).forEach(function (k) { v[k] /= norm; }); return v;
    });
    return { vecs: vecs, nv: nv, vocab: vocab, df: df, N: N };
  }
  function dot(a, w) { var s = 0; for (var k in a) s += a[k] * (w[k] || 0); return s; }
  function cosine(a, b) { var s = 0; for (var k in a) if (b[k]) s += a[k] * b[k]; return s; }

  // refs: [{ id, judul, abstrak, kata_kunci }], labels: { id: 1 (include) | 0 (exclude) }, opts: { criteria, include: [words], exclude: [words] }
  function rank(refs, labels, opts) {
    opts = opts || {};
    var docs = refs.map(textOf), crit = String(opts.criteria || '');
    var V = vectorize(docs.concat(crit ? [crit] : []));
    var cv = crit ? V.vecs[V.vecs.length - 1] : null, vecs = V.vecs.slice(0, refs.length);
    var inc = (opts.include || []).map(function (w) { return String(w).toLowerCase().trim(); }).filter(Boolean);
    var exc = (opts.exclude || []).map(function (w) { return String(w).toLowerCase().trim(); }).filter(Boolean);
    function kw(r) { var t = textOf(r).toLowerCase(), s = 0; inc.forEach(function (w) { if (t.indexOf(w) >= 0) s += 1; }); exc.forEach(function (w) { if (t.indexOf(w) >= 0) s -= 1; }); return s; }
    var X = [], Y = [];
    refs.forEach(function (r, i) { if (labels[r.id] === 0 || labels[r.id] === 1) { X.push(vecs[i]); Y.push(labels[r.id]); } });
    var pos = Y.filter(function (y) { return y === 1; }).length, neg = Y.length - pos, model = null;
    if (pos >= 3 && neg >= 3) {
      // logistic regression, L2, class-balanced, stochastic gradient descent
      var w = {}, b = 0, lr = 0.5, lam = 1e-3, cw1 = Y.length / (2 * pos), cw0 = Y.length / (2 * neg);
      for (var ep = 0; ep < 60; ep++) {
        for (var i = 0; i < X.length; i++) {
          var j = (i * 7919 + ep * 104729) % X.length, z = dot(X[j], w) + b, p = 1 / (1 + Math.exp(-z)), g = (p - Y[j]) * (Y[j] ? cw1 : cw0);
          for (var k in X[j]) w[k] = (w[k] || 0) * (1 - lr * lam) - lr * g * X[j][k];
          b -= lr * g;
        }
        lr *= 0.95;
      }
      model = { w: w, b: b };
    }
    var out = {};
    refs.forEach(function (r, i) {
      var s;
      if (model) s = 1 / (1 + Math.exp(-(dot(vecs[i], model.w) + model.b)));
      else s = 0.5 + 0.5 * Math.tanh((cv ? 3 * cosine(vecs[i], cv) : 0) + 0.4 * kw(r));
      out[r.id] = s;
    });
    return { scores: out, trained: !!model, pos: pos, neg: neg };
  }

  // ---------------------------------------------------------------- optional AI suggestions (user's own API key)
  var KEY = 'pjq.ai';
  var PROVIDERS = {
    anthropic: { name: 'Anthropic (Claude)', model: 'claude-sonnet-5-5', url: 'https://api.anthropic.com/v1/messages' },
    openai: { name: 'OpenAI', model: 'gpt-4.1-mini', url: 'https://api.openai.com/v1/chat/completions' },
    gemini: { name: 'Google Gemini', model: 'gemini-2.5-flash', url: 'https://generativelanguage.googleapis.com/v1beta/models/' },
    compatible: { name: 'OpenAI-compatible', model: '', url: '' }
  };
  function load() { var s = null; try { s = JSON.parse(localStorage.getItem(KEY) || sessionStorage.getItem(KEY) || 'null'); } catch (e) { /* ignore */ } return s || { provider: 'anthropic', model: '', key: '', url: '', remember: true, agreed: false }; }
  function save(c) { try { localStorage.removeItem(KEY); sessionStorage.removeItem(KEY); (c.remember ? localStorage : sessionStorage).setItem(KEY, JSON.stringify(c)); } catch (e) { /* ignore */ } }
  function configured() { var c = load(); return !!(c.key && c.agreed && (c.provider !== 'compatible' || c.url)); }
  function chat(system, user, f) {
    var c = load(), prov = PROVIDERS[c.provider] || PROVIDERS.anthropic, model = c.model || prov.model; f = f || fetch;
    if (!c.key) return Promise.reject(new Error('AI_NO_KEY'));
    function json(r) { return r.text().then(function (t) { var j = {}; try { j = t ? JSON.parse(t) : {}; } catch (e) { j = { raw: t }; } if (!r.ok) throw new Error((j.error && (j.error.message || j.error)) || ('HTTP ' + r.status)); return j; }); }
    if (c.provider === 'anthropic') return f(prov.url, { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': c.key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' }, body: JSON.stringify({ model: model, max_tokens: 400, system: system, messages: [{ role: 'user', content: user }] }) }).then(json).then(function (j) { return (j.content || []).map(function (b) { return b.text || ''; }).join(''); });
    if (c.provider === 'gemini') return f(prov.url + encodeURIComponent(model) + ':generateContent?key=' + encodeURIComponent(c.key), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts: [{ text: user }] }], generationConfig: { maxOutputTokens: 400 } }) }).then(json).then(function (j) { return ((((j.candidates || [])[0] || {}).content || {}).parts || []).map(function (x) { return x.text || ''; }).join(''); });
    var url = c.provider === 'compatible' ? String(c.url).replace(/\/+$/, '') + (/\/chat\/completions$/.test(c.url) ? '' : '/chat/completions') : prov.url;
    return f(url, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + c.key }, body: JSON.stringify({ model: model, max_tokens: 400, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] }) }).then(json).then(function (j) { return ((((j.choices || [])[0] || {}).message) || {}).content || ''; });
  }
  function suggest(ref, criteria, stage, lang, f) {
    var sys = 'You help researchers screen studies for a systematic review. Judge only against the eligibility criteria given. ' +
      'Answer with one JSON object and nothing else: {"decision":"include"|"exclude"|"maybe","confidence":0-1,"reason":"one short sentence in ' + (lang === 'en' ? 'English' : 'Indonesian') + '"}. ' +
      'Use "maybe" when the title and abstract do not give enough information.';
    var user = 'Eligibility criteria:\n' + String(criteria || '(not given)').slice(0, 4000) + '\n\nStage: ' + (stage === 'ft' ? 'full text' : 'title and abstract') + '\n\nTitle: ' + (ref.judul || '') + '\nYear: ' + (ref.tahun || '') + '\nAbstract: ' + String(ref.abstrak || '(no abstract)').slice(0, 6000);
    return chat(sys, user, f).then(function (t) {
      var m = /\{[\s\S]*\}/.exec(t); if (!m) throw new Error('AI_FORMAT');
      var j = JSON.parse(m[0]); var d = String(j.decision || '').toLowerCase();
      if (['include', 'exclude', 'maybe'].indexOf(d) < 0) d = 'maybe';
      return { decision: d, confidence: Math.max(0, Math.min(1, Number(j.confidence) || 0)), reason: String(j.reason || '').slice(0, 300) };
    });
  }
  return { tokens: tokens, rank: rank, PROVIDERS: PROVIDERS, load: load, save: save, configured: configured, chat: chat, suggest: suggest };
});
