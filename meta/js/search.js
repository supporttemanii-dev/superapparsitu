/*
 * ARsitu Meta: literature search from the browser.
 *   PubMed through NCBI E-utilities (esearch + efetch in MEDLINE format, parsed by MetaRefs.parseMedline)
 *   Europe PMC through its REST API (JSON, cursor paging)
 * Requests go straight from the user's browser to NCBI or EMBL-EBI; the ARsitu server is not involved.
 */
const MetaSearch = (() => {
  const EU = 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils/';
  const EPMC = 'https://www.ebi.ac.uk/europepmc/webservices/rest/search';
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  async function get(url, type) {
    let r; try { r = await fetch(url); } catch (e) { throw new Error('NETWORK'); }
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return type === 'json' ? r.json() : r.text();
  }
  async function pubmedCount(term) {
    const j = await get(EU + 'esearch.fcgi?db=pubmed&retmode=json&retmax=0&usehistory=y&term=' + encodeURIComponent(term), 'json');
    const es = j.esearchresult || {};
    if (es.ERROR) throw new Error(es.ERROR);
    return { count: Number(es.count) || 0, webenv: es.webenv, key: es.querykey, translation: es.querytranslation || '' };
  }
  async function pubmed(term, max, onProgress) {
    const c = await pubmedCount(term), n = Math.min(c.count, max || 1000), out = [];
    for (let start = 0; start < n; start += 400) {
      const txt = await get(EU + 'efetch.fcgi?db=pubmed&rettype=medline&retmode=text&query_key=' + c.key + '&WebEnv=' + encodeURIComponent(c.webenv) + '&retstart=' + start + '&retmax=' + Math.min(400, n - start), 'text');
      MetaRefs.parseMedline(txt).forEach(r => out.push(r));
      if (onProgress) onProgress(Math.min(n, start + 400), n);
      await wait(400); // NCBI asks for at most 3 requests per second without an API key
    }
    return { total: c.count, records: out.slice(0, n), translation: c.translation };
  }
  function epmcRecord(x) {
    const j = x.journalInfo || {};
    return {
      judul: (x.title || '').replace(/<[^>]+>/g, '').replace(/\.$/, ''), abstrak: (x.abstractText || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
      penulis: (x.authorString || '').replace(/\.$/, '').split(/,\s*/).join('; '), tahun: String(x.pubYear || ''), jurnal: (j.journal && j.journal.title) || x.journalTitle || '',
      volume: j.volume || '', isu: j.issue || '', halaman: x.pageInfo || '', doi: MetaRefs.normDoi(x.doi || ''), pmid: x.pmid || '', url: x.doi ? 'https://doi.org/' + x.doi : (x.pmid ? 'https://pubmed.ncbi.nlm.nih.gov/' + x.pmid + '/' : ''),
      kata_kunci: ((x.keywordList && x.keywordList.keyword) || []).join('; '), jenis: ((x.pubTypeList && x.pubTypeList.pubType) || [])[0] || '', bahasa: x.language || ''
    };
  }
  async function europepmc(term, max, onProgress) {
    let cursor = '*', out = [], total = 0;
    const n = max || 1000;
    while (out.length < n) {
      const j = await get(EPMC + '?format=json&resultType=core&pageSize=' + Math.min(1000, n - out.length) + '&cursorMark=' + encodeURIComponent(cursor) + '&query=' + encodeURIComponent(term), 'json');
      total = Number(j.hitCount) || 0;
      const list = (j.resultList && j.resultList.result) || [];
      list.forEach(x => out.push(epmcRecord(x)));
      if (onProgress) onProgress(Math.min(out.length, total), Math.min(total, n));
      if (!list.length || !j.nextCursorMark || j.nextCursorMark === cursor || out.length >= total) break;
      cursor = j.nextCursorMark;
    }
    return { total, records: out.slice(0, n) };
  }
  async function europepmcCount(term) { const j = await get(EPMC + '?format=json&pageSize=1&query=' + encodeURIComponent(term), 'json'); return { count: Number(j.hitCount) || 0 }; }
  return { pubmed, pubmedCount, europepmc, europepmcCount, _epmcRecord: epmcRecord };
})();
