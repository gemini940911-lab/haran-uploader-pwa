/**
 * Haran Canon PWA Search, Graph & Context-Pack Engine (Zero Dependencies)
 *
 * Works both in Browser (attaches `window.HaranSearchEngine`) and Node.js (`module.exports`)
 * so the exact same tokenizer, IDF scorer, cluster resonance, 1-hop graph expansion,
 * and Context Pack generator are tested directly against real shards.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.HaranSearchEngine = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const IDB_NAME = 'haran_canon_search_db_v1';
  const IDB_VERSION = 1;
  const IDB_STORE = 'shards';
  const SHARD_ORDER = ['index', 'body_1', 'body_2', 'body_3'];
  const CRITICAL_REL_TYPES = new Set([
    'CONSTRAINS',
    'CONSTRAINED_BY',
    'EXCEPTION_TO',
    'CONTRASTS_WITH',
  ]);

  // Longest-first Korean particles & suffixes stripped for stemming
  const KO_PARTICLES = [
    '으로서', '으로써', '에서는', '에서도', '으로는', '으로도', '에게는', '한테는',
    '이라고', '이라는', '에서의', '까지는', '부터는', '처럼은', '보다는', '하고는',
    '들이', '들을', '들의', '들은', '들도', '들과',
    '에게', '한테', '에서', '으로', '까지', '부터', '처럼', '보다', '마저', '조차', '하고', '이라', '라는',
    '들', '은', '는', '이', '가', '을', '를', '의', '에', '와', '과', '도', '만', '로', '계',
  ];

  // Question scaffolding & meta words that add noise if searched as terms
  const STOPWORDS = new Set([
    'haran', 'canon', 'haran-canon', 'hsc', '정본', '정본에서', '설정', '설정이', '설정은',
    '찾아', '찾아봐', '찾아봐줘', '찾아보고', '파악', '파악한뒤', '파악한', '뒤',
    '이야기', '이야기하라', '이야기해', '이야기해봐', '말해', '말하라', '알려', '알려줘',
    '설명', '설명해', '정리', '정리해', '무엇', '무엇을', '무엇들', '무엇들을', '무엇인지',
    '뭐', '뭔가', '어떤', '어떻게', '왜', '관련', '대한', '대해', '위해', '통해',
    '없으면', '있으면', '없는지', '있는지', '없을까', '있을까', '그렇다면', '그러면', '그럼',
    '이것', '이것도', '이런', '이런것', '이런것들', '이런것들을', '저런', '것', '것들', '진짜',
    '지금', '현재', '카드', '확인', '확인해', '검증', '질문', '답변', '대답', '웹',
    '해줘', '하라', '해라', '하고', '하는', '하는지', '되는', '되는지', '한다', '했다',
    '바꿨을지', '바꿨는지', '바꾸었는지', '행사하고', '시집된',
    '혹은', '또는', '그리고', '하지만', '그러나', '만약', '만일', '이게', '그게', '등', '및',
    '에서', '으로', '에게', '부터', '까지', '같이', '처럼', '관한',
  ]);

  /* ============================================================================
   * 1. IndexedDB Cache & Gzip Decompression (Browser)
   * ============================================================================ */

  function supportsIndexedDB() {
    return typeof indexedDB !== 'undefined';
  }

  function supportsGzipStream() {
    return typeof DecompressionStream === 'function' && typeof Response === 'function';
  }

  function openIdb_() {
    return new Promise((resolve, reject) => {
      if (!supportsIndexedDB()) {
        reject(new Error('IndexedDB를 지원하지 않는 환경입니다.'));
        return;
      }
      const req = indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('IndexedDB 열기 실패'));
    });
  }

  async function idbGet(key) {
    const db = await openIdb_();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result === undefined ? null : req.result);
      req.onerror = () => reject(req.error || new Error('IndexedDB 읽기 실패'));
    });
  }

  async function idbPut(key, value) {
    const db = await openIdb_();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      const req = store.put(value, key);
      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error || new Error('IndexedDB 저장 실패'));
    });
  }

  async function idbClear() {
    const db = await openIdb_();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      const req = store.clear();
      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error || new Error('IndexedDB 초기화 실패'));
    });
  }

  async function decodeGzipBase64(b64) {
    const bin = atob(b64);
    const len = bin.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    const stream = new Response(bytes).body.pipeThrough(new DecompressionStream('gzip'));
    const text = await new Response(stream).text();
    return JSON.parse(text);
  }

  async function loadCachedShards() {
    if (!supportsIndexedDB()) return { ok: false, meta: null, shards: {} };
    try {
      const meta = await idbGet('meta');
      const shards = {};
      let allPresent = true;
      for (const k of SHARD_ORDER) {
        const entry = await idbGet(`shard:${k}`);
        if (entry && entry.data) {
          shards[k] = entry;
        } else {
          allPresent = false;
        }
      }
      return { ok: allPresent && !!meta, meta, shards };
    } catch (_) {
      return { ok: false, meta: null, shards: {} };
    }
  }

  async function syncShards(callGasFn, rawKey, opts) {
    const options = opts || {};
    const onProgress = typeof options.onProgress === 'function' ? options.onProgress : () => {};

    onProgress({ phase: 'meta', step: 0, total: SHARD_ORDER.length, label: '최신 정본 인덱스 버전 확인 중...' });
    const metaRes = await callGasFn({
      action: 'pwa_search_meta',
      key: rawKey,
      force: !!options.forceRefreshMeta,
    });
    if (!metaRes || !metaRes.ok || !metaRes.meta || !metaRes.meta.shards) {
      throw new Error((metaRes && metaRes.error) || '정본 검색 메타데이터 응답 오류');
    }

    const serverMeta = metaRes.meta;
    const serverShards = serverMeta.shards;
    const cached = await loadCachedShards();
    const cachedShards = cached.shards || {};

    const needed = SHARD_ORDER.filter((k) => {
      if (options.forceAll) return true;
      const c = cachedShards[k];
      const s = serverShards[k];
      return !c || !c.data || !s || c.sha256 !== s.sha256;
    });

    if (needed.length === 0) {
      await idbPut('meta', serverMeta);
      onProgress({ phase: 'done', step: SHARD_ORDER.length, total: SHARD_ORDER.length, label: '이미 최신 버전입니다.' });
      return {
        updated: 0,
        meta: serverMeta,
        shards: {
          index: cachedShards.index.data,
          body_1: cachedShards.body_1.data,
          body_2: cachedShards.body_2.data,
          body_3: cachedShards.body_3.data,
        },
      };
    }

    const useRaw = !supportsGzipStream();
    const pendingWrites = Object.create(null);
    for (let i = 0; i < needed.length; i++) {
      const k = needed[i];
      const sInfo = serverShards[k] || {};
      const kb = sInfo.gz_bytes ? Math.round(sInfo.gz_bytes / 1024) : '?';
      onProgress({
        phase: 'download',
        step: i + 1,
        total: needed.length,
        label: `정본 샤드 내려받는 중 (${i + 1}/${needed.length}: ${k}, ${kb} KB)...`,
      });
      const res = await callGasFn({
        action: 'pwa_search_shard',
        key: rawKey,
        shard: k,
        raw: useRaw,
      });
      if (!res || !res.ok) {
        throw new Error((res && res.error) || `샤드 ${k} 내려받기 실패`);
      }
      let parsedData;
      if (res.raw_json) {
        parsedData = JSON.parse(res.raw_json);
      } else if (res.gz_b64) {
        parsedData = await decodeGzipBase64(res.gz_b64);
      } else {
        throw new Error(`샤드 ${k} 데이터 형식이 비어 있습니다.`);
      }
      pendingWrites[k] = {
        sha256: res.sha256 || sInfo.sha256 || '',
        data: parsedData,
        saved_at: Date.now(),
      };
    }

    // Commit shards and meta only after every shard succeeded to avoid mixed old/new state
    for (const k of needed) {
      await idbPut(`shard:${k}`, pendingWrites[k]);
      cachedShards[k] = pendingWrites[k];
    }
    await idbPut('meta', serverMeta);
    onProgress({ phase: 'done', step: needed.length, total: needed.length, label: '동기화 완료!' });

    return {
      updated: needed.length,
      meta: serverMeta,
      shards: {
        index: cachedShards.index.data,
        body_1: cachedShards.body_1.data,
        body_2: cachedShards.body_2.data,
        body_3: cachedShards.body_3.data,
      },
    };
  }

  /* ============================================================================
   * 2. Korean-Aware Tokenizer & Query Parser
   * ============================================================================ */

  function stripKoreanParticles(token) {
    let cur = token;
    for (const p of KO_PARTICLES) {
      if (cur.length > p.length + 1 && cur.endsWith(p)) {
        cur = cur.slice(0, cur.length - p.length);
        break;
      }
    }
    return cur;
  }

  function addUnique(arr, seen, val) {
    if (!val || seen.has(val)) return;
    seen.add(val);
    arr.push(val);
  }

  function extractQueryTerms(rawQuery) {
    const raw = String(rawQuery || '').trim();
    const explicitIds = [];
    const explicitSeen = new Set();

    // 1. Extract explicit HSC IDs (HSC-09-0177 or 09-0177)
    const idRe = /(?:HSC-)?(\d{2})-(\d{4})/gi;
    let m;
    while ((m = idRe.exec(raw)) !== null) {
      const hid = `HSC-${m[1]}-${m[2]}`;
      if (!explicitSeen.has(hid)) {
        explicitSeen.add(hid);
        explicitIds.push(hid);
      }
    }

    // Remove HSC ID strings before term tokenization
    let cleaned = raw.replace(/(?:HSC-)?\d{2}-\d{4}/gi, ' ').toLowerCase();

    // 2. Capture quoted single-character soft terms such as '미', "격"
    const softTerms = [];
    const softSeen = new Set();
    const quoteRe = /['"‘’“”]([가-힣a-z\u3400-\u9fff])['"‘’“”]/gi;
    while ((m = quoteRe.exec(cleaned)) !== null) {
      const ch = m[1].toLowerCase();
      if (!softSeen.has(ch)) {
        softSeen.add(ch);
        softTerms.push(ch);
      }
    }

    // 3. Tokenize preserving letters, digits, CJK ideographs, and hyphens
    cleaned = cleaned.replace(/[^0-9a-z가-힣\u3400-\u9fff-]+/gi, ' ').trim();
    const rawTokens = cleaned ? cleaned.split(/\s+/) : [];

    const terms = [];
    const termSeen = new Set();
    const termGroups = []; // each entry: { primary: string, variants: string[] }
    const groupPrimarySeen = new Set();

    const pushTokenVariants = (tok) => {
      if (!tok || tok === '-') return;
      const cleanTok = tok.replace(/^-+|-+$/g, '');
      if (!cleanTok || STOPWORDS.has(cleanTok)) return;

      const stemmed = stripKoreanParticles(cleanTok);
      if (!stemmed || stemmed.length < 2 || STOPWORDS.has(stemmed)) return;
      if (groupPrimarySeen.has(stemmed)) return;

      const groupVariants = [];
      const groupSeen = new Set();
      const addVar = (v) => {
        if (!v || v.length < 2 || STOPWORDS.has(v)) return;
        addUnique(groupVariants, groupSeen, v);
        addUnique(terms, termSeen, v);
      };

      addVar(stemmed);

      // Keep secondary base for compounds like "다이묘가에" -> ["다이묘가", "다이묘"], "일본계" -> ["일본"]
      if (cleanTok.endsWith('계') && cleanTok.length >= 3) {
        addVar(cleanTok.slice(0, -1));
      } else if (stemmed !== cleanTok && (stemmed.endsWith('가') || stemmed.endsWith('계')) && stemmed.length >= 4) {
        addVar(stemmed.slice(0, -1));
      }

      // Compound clothing/noun roots: e.g. 승마복 -> 승마, 안주인복 -> 안주인, 규수복 -> 규수
      if (stemmed.length >= 3 && stemmed.endsWith('복')) {
        addVar(stemmed.slice(0, -1));
      }

      // Common passive/modifier verb/noun suffixes: e.g. 시집된 -> 시집
      if (stemmed.length >= 4 && (stemmed.endsWith('된') || stemmed.endsWith('적') || stemmed.endsWith('형'))) {
        addVar(stemmed.slice(0, -1));
      }

      // Common Korean loanword / spelling variant pairs
      if (stemmed.includes('에로티즘')) {
        addVar(stemmed.replace(/에로티즘/g, '에로티시즘'));
      } else if (stemmed.includes('에로티시즘')) {
        addVar(stemmed.replace(/에로티시즘/g, '에로티즘'));
      }

      // Strip leading "하란" prefix on fused compounds like "하란에로티시즘" -> "에로티시즘"
      if (stemmed.startsWith('하란') && stemmed.length >= 5) {
        const sub = stemmed.slice(2);
        addVar(sub);
        if (sub.includes('에로티즘')) addVar(sub.replace(/에로티즘/g, '에로티시즘'));
      }

      if (groupVariants.length) {
        groupPrimarySeen.add(stemmed);
        termGroups.push({ primary: stemmed, variants: groupVariants });
      }
    };

    for (const tok of rawTokens) {
      if (!tok) continue;
      if (tok.includes('-')) {
        const whole = tok.replace(/^-+|-+$/g, '');
        if (!whole || STOPWORDS.has(whole)) continue;
        // Skip boilerplate like "haran-canon"
        const parts = whole.split('-').filter(Boolean);
        const meaningfulParts = parts.filter((p) => p.length >= 2 && !STOPWORDS.has(p));
        if (!meaningfulParts.length) continue;

        const wholeStem = stripKoreanParticles(whole);
        if (wholeStem.length >= 3 && !STOPWORDS.has(wholeStem)) {
          addUnique(terms, termSeen, wholeStem);
        }
        for (const p of parts) {
          pushTokenVariants(p);
        }
      } else {
        pushTokenVariants(tok);
      }
    }

    // Drop ultra-broad "하란" token when at least one more specific term exists
    // (normalizedRaw still preserves phrases like "하란 에로티시즘" for exact cluster matching)
    const hasSpecificTerm = termGroups.some((g) => g.primary !== '하란');
    const finalGroups = hasSpecificTerm
      ? termGroups.filter((g) => g.primary !== '하란')
      : termGroups;
    const finalTerms = hasSpecificTerm
      ? terms.filter((t) => t !== '하란')
      : terms;

    return {
      raw,
      normalizedRaw: raw.toLowerCase(),
      compactRaw: raw.toLowerCase().replace(/\s+/g, ''),
      explicitIds,
      terms: finalTerms,
      termGroups: finalGroups,
      softTerms,
    };
  }

  /* ============================================================================
   * 3. In-Memory Index, Search, Cluster Resonance & Graph Pack Builder
   * ============================================================================ */

  function createEngine(indexShard, bodyShards) {
    if (!indexShard || !Array.isArray(indexShard.headers)) {
      throw new Error('유효하지 않은 pwa_index 샤드입니다.');
    }

    const ownerNames = indexShard.owner_names || {};
    const hardGates = Array.isArray(indexShard.hard_gates) ? indexShard.hard_gates : [];
    const clusters = Array.isArray(indexShard.clusters) ? indexShard.clusters : [];
    const relationsObj = indexShard.relations || {};

    // Merge bodies from body_1, body_2, body_3
    const bodies = {};
    if (bodyShards) {
      for (const k of ['body_1', 'body_2', 'body_3']) {
        const s = bodyShards[k];
        if (s && s.bodies) {
          Object.assign(bodies, s.bodies);
        }
      }
    }

    const byId = Object.create(null);
    const outRels = Object.create(null);
    const inRels = Object.create(null);
    const capsules = [];

    for (const h of indexShard.headers) {
      const b = bodies[h.id] || {};
      const titleAliases = [h.t || '', ...(h.al || [])].join(' \n ');
      const metaText = [h.e || '', h.tp || '', h.lk || '', h.p || '', h.st || ''].join(' \n ');
      const guardText = [b.ng || '', b.bd || '', b.ex || ''].join(' \n ');
      const bodyText = [b.co || '', b.op || ''].join(' \n ');

      const rec = {
        id: h.id,
        owner: h.o || h.id.slice(4, 6),
        title: h.t || '',
        subtype: h.st || '',
        period: h.p || '',
        modality: h.m || '',
        entities: h.e || '',
        topics: h.tp || '',
        lookup_keys: h.lk || '',
        aliases: Array.isArray(h.al) ? h.al : [],
        topic_ids: Array.isArray(h.cl) ? h.cl : [],
        core: b.co || '',
        boundary: b.bd || '',
        negative_constraints: b.ng || '',
        exceptions: b.ex || '',
        open_fields: b.op || '',
        // Pre-lowercased search fields
        _ta: titleAliases.toLowerCase(),
        _mt: metaText.toLowerCase(),
        _gd: guardText.toLowerCase(),
        _bd: bodyText.toLowerCase(),
        _all: (h.id + ' ' + titleAliases + ' ' + metaText + ' ' + guardText + ' ' + bodyText).toLowerCase(),
      };
      byId[rec.id] = rec;
      capsules.push(rec);
      outRels[rec.id] = [];
      inRels[rec.id] = [];
    }

    let totalRelations = 0;
    for (const srcId of Object.keys(relationsObj)) {
      const list = relationsObj[srcId] || [];
      for (const tuple of list) {
        const relType = tuple[0] || '';
        const tgtId = tuple[1] || '';
        const note = tuple[2] || '';
        const isCritical = CRITICAL_REL_TYPES.has(relType);
        const edgeOut = { rel_type: relType, target_id: tgtId, note, critical: isCritical };
        if (!outRels[srcId]) outRels[srcId] = [];
        outRels[srcId].push(edgeOut);
        if (!inRels[tgtId]) inRels[tgtId] = [];
        inRels[tgtId].push({ rel_type: relType, source_id: srcId, note, critical: isCritical });
        totalRelations++;
      }
    }

    const clusterById = Object.create(null);
    const preparedClusters = clusters.map((cl) => {
      const aliasArr = Array.isArray(cl.aliases) ? cl.aliases : [];
      const prep = {
        id: cl.id || '',
        title: cl.title || '',
        owners: Array.isArray(cl.owners) ? cl.owners : [],
        aliases: aliasArr,
        primary_hscs: Array.isArray(cl.primary_hscs) ? cl.primary_hscs : [],
        guard_hscs: Array.isArray(cl.guard_hscs) ? cl.guard_hscs : [],
        summary: cl.summary || '',
        _titleLow: (cl.title || '').toLowerCase(),
        _aliasLows: aliasArr.map((a) => String(a).toLowerCase()),
        _aliasCompacts: aliasArr.map((a) => String(a).toLowerCase().replace(/\s+/g, '')),
        _sumLow: (cl.summary || '').toLowerCase(),
        _allLow: [cl.id || '', cl.title || '', aliasArr.join(' '), cl.summary || ''].join(' ').toLowerCase(),
        _allCompact: [cl.id || '', cl.title || '', aliasArr.join(' '), cl.summary || ''].join('').toLowerCase().replace(/\s+/g, ''),
      };
      clusterById[prep.id] = prep;
      return prep;
    });

    function evaluateHardGates(queryText, extraText) {
      const hay = ((queryText || '') + '\n' + (extraText || '')).toLowerCase();
      const triggered = [];
      for (const g of hardGates) {
        const kws = g.keywords || [];
        if (kws.some((kw) => hay.includes(String(kw).toLowerCase()))) {
          triggered.push(g);
        }
      }
      return triggered;
    }

    function makeSnippet(cap, terms, softTerms) {
      const candidates = [
        cap.core,
        cap.negative_constraints,
        cap.boundary,
        cap.open_fields,
      ];
      const allTerms = terms.length ? terms : softTerms;
      for (const fieldText of candidates) {
        if (!fieldText) continue;
        const low = fieldText.toLowerCase();
        for (const t of allTerms) {
          const idx = low.indexOf(t);
          if (idx !== -1) {
            const start = Math.max(0, idx - 55);
            const end = Math.min(fieldText.length, idx + t.length + 115);
            let slice = fieldText.slice(start, end).replace(/\s+/g, ' ').trim();
            if (start > 0) slice = '...' + slice;
            if (end < fieldText.length) slice = slice + '...';
            return slice;
          }
        }
      }
      const fallback = (cap.core || cap.boundary || '').replace(/\s+/g, ' ').trim();
      return fallback.length > 165 ? fallback.slice(0, 162) + '...' : fallback;
    }

    function search(rawQuery, opts) {
      const options = opts || {};
      const ownerFilter = options.owner && options.owner !== 'ALL' ? String(options.owner).padStart(2, '0') : '';
      const limit = options.limit || 80;
      const parsed = extractQueryTerms(rawQuery);
      const { explicitIds, terms, termGroups, softTerms, normalizedRaw, compactRaw } = parsed;

      if (!explicitIds.length && !terms.length && !softTerms.length) {
        return {
          query: rawQuery,
          terms: [],
          explicitIds: [],
          hardGates: [],
          matchedClusters: [],
          results: [],
          totalMatches: 0,
          termIdf: {},
        };
      }

      // 1. Compute dynamic IDF across all active capsules
      const N = capsules.length || 1;
      const termIdf = Object.create(null);
      for (const t of terms) {
        let df = 0;
        for (let i = 0; i < N; i++) {
          if (capsules[i]._all.includes(t)) df++;
        }
        termIdf[t] = Math.log((N + 1) / (df + 1)) + 1.0;
      }

      // 2. Score 220 Topic Clusters (title, exact alias phrase hits, summary)
      const matchedClusters = [];
      for (const cl of preparedClusters) {
        if (ownerFilter && cl.owners.length && !cl.owners.includes(ownerFilter)) continue;
        let cScore = 0;
        let distinctHits = 0;

        // Strong exact phrase match on cluster aliases (space-tolerant: "하란에로티시즘" == "하란 에로티시즘")
        let phraseMatched = false;
        for (let ai = 0; ai < cl._aliasLows.length; ai++) {
          const al = cl._aliasLows[ai];
          const alc = cl._aliasCompacts[ai];
          if ((al.length >= 4 && normalizedRaw.includes(al)) || (alc.length >= 4 && compactRaw.includes(alc))) {
            cScore += 18;
            phraseMatched = true;
          }
        }
        if (phraseMatched && distinctHits === 0) {
          distinctHits = 1;
        }
        for (const grp of termGroups) {
          let bestGroupScore = 0;
          for (let vi = 0; vi < grp.variants.length; vi++) {
            const t = grp.variants[vi];
            const scale = vi === 0 ? 1.0 : 0.85;
            const w = termIdf[t] || 1;
            let s = 0;
            if (cl._titleLow.includes(t)) s += 4.2 * w * scale;
            if (cl._aliasLows.some((a) => a.includes(t))) s += 3.6 * w * scale;
            if (cl._sumLow.includes(t)) s += 1.4 * w * scale;
            if (s > bestGroupScore) bestGroupScore = s;
          }
          if (bestGroupScore > 0) {
            cScore += bestGroupScore;
            distinctHits++;
          }
        }
        for (const eid of explicitIds) {
          if (cl.primary_hscs.includes(eid) || cl.guard_hscs.includes(eid)) {
            cScore += 40;
            distinctHits++;
          }
        }

        if (distinctHits > 0 || cScore >= 18) {
          const mult = 1 + 0.4 * Math.max(0, distinctHits - 1);
          const finalScore = cScore * mult;
          if (finalScore >= 12) {
            matchedClusters.push({
              cluster: cl,
              score: finalScore,
              distinctHits,
            });
          }
        }
      }
      matchedClusters.sort((a, b) => b.score - a.score);
      const topClusters = matchedClusters.slice(0, 6);

      // Precompute cluster resonance boost map per HSC ID
      const clusterBoost = Object.create(null);
      const topClusterScore = topClusters.length ? topClusters[0].score : 1;
      for (let i = 0; i < Math.min(3, topClusters.length); i++) {
        const mc = topClusters[i];
        const norm = Math.max(0.35, mc.score / topClusterScore);
        // Only boost if cluster matches meaningfully
        if (mc.score < 16) continue;
        for (let pi = 0; pi < mc.cluster.primary_hscs.length; pi++) {
          const hid = mc.cluster.primary_hscs[pi];
          const primaryWeight = Math.max(15.2, 20 - Math.min(pi, 12) * 0.4);
          clusterBoost[hid] = Math.max(clusterBoost[hid] || 0, primaryWeight * norm);
        }
        for (let gi = 0; gi < mc.cluster.guard_hscs.length; gi++) {
          const hid = mc.cluster.guard_hscs[gi];
          const guardWeight = Math.max(13.0, 14.5 - Math.min(gi, 6) * 0.25);
          clusterBoost[hid] = Math.max(clusterBoost[hid] || 0, guardWeight * norm);
        }
      }

      // 3. Score every capsule
      const explicitSet = new Set(explicitIds);
      const hits = [];
      for (let i = 0; i < N; i++) {
        const cap = capsules[i];
        if (ownerFilter && cap.owner !== ownerFilter) continue;

        let score = 0;
        let distinctTerms = 0;
        const matchedTermList = [];

        if (explicitSet.has(cap.id)) {
          score += 1000;
          distinctTerms++;
        }

        for (const grp of termGroups) {
          let bestGrpScore = 0;
          let matchedVariant = '';
          for (let vi = 0; vi < grp.variants.length; vi++) {
            const t = grp.variants[vi];
            if (!cap._all.includes(t)) continue;
            const scale = vi === 0 ? 1.0 : 0.85;
            const w = termIdf[t] || 1;
            let s = 0;
            if (cap._ta.includes(t)) s += 4.2 * w * scale;
            if (cap._mt.includes(t)) s += 3.0 * w * scale;
            if (cap._gd.includes(t)) s += 1.6 * w * scale;
            if (cap._bd.includes(t)) s += 1.0 * w * scale;
            if (s > bestGrpScore) {
              bestGrpScore = s;
              matchedVariant = t;
            }
          }
          if (bestGrpScore > 0) {
            score += bestGrpScore;
            distinctTerms++;
            matchedTermList.push(matchedVariant);
          }
        }

        for (const st of softTerms) {
          if (cap._ta.includes(st)) score += 1.5;
          else if (cap._all.includes(st)) score += 0.4;
        }

        const cBoost = clusterBoost[cap.id] || 0;
        if (cBoost > 0 && (distinctTerms > 0 || !terms.length)) {
          score += cBoost;
        } else if (cBoost >= 14 && distinctTerms === 0 && explicitIds.length === 0) {
          // Include top cluster primaries gently even if wording differed (e.g. synonym-only cluster match)
          score += cBoost * 0.85;
        }

        if (score > 0) {
          const coverageMult = distinctTerms > 1 ? (1 + 0.45 * (distinctTerms - 1)) : 1;
          const totalScore = score * coverageMult;
          hits.push({
            id: cap.id,
            capsule: cap,
            score: totalScore,
            distinctTerms,
            matchedTerms: matchedTermList,
            clusterResonance: cBoost > 0,
            snippet: makeSnippet(cap, matchedTermList, softTerms),
          });
        }
      }

      hits.sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return a.id < b.id ? -1 : 1;
      });

      const hardGateMatches = evaluateHardGates(
        rawQuery,
        hits.slice(0, 8).map((h) => h.capsule.title + ' ' + h.capsule.entities).join(' ')
      );

      return {
        query: rawQuery,
        terms,
        softTerms,
        explicitIds,
        termIdf,
        hardGates: hardGateMatches,
        matchedClusters: topClusters.map((mc) => ({
          id: mc.cluster.id,
          title: mc.cluster.title,
          owners: mc.cluster.owners,
          aliases: mc.cluster.aliases,
          primary_hscs: mc.cluster.primary_hscs,
          guard_hscs: mc.cluster.guard_hscs,
          summary: mc.cluster.summary,
          score: Math.round(mc.score * 10) / 10,
        })),
        results: hits.slice(0, limit),
        totalMatches: hits.length,
      };
    }

    function buildAutoSeeds(searchRes, opts) {
      const options = opts || {};
      const maxTotal = options.maxTotal || 20;
      const searchSeedLimit = options.seedLimit || Math.min(18, Math.max(8, Math.floor(maxTotal * 0.75)));
      const includeHardGates = options.includeHardGates !== false;

      const seeds = [];
      const seen = new Set();
      const gateIdSet = new Set();
      let nonGateCount = 0;

      if (includeHardGates) {
        for (const g of searchRes.hardGates || []) {
          for (const gid of g.guard_ids || []) {
            gateIdSet.add(gid);
          }
        }
      }

      const addSeed = (hid, countAgainstLimit) => {
        if (!hid || !byId[hid] || seen.has(hid)) return false;
        seen.add(hid);
        seeds.push(hid);
        if (countAgainstLimit && !gateIdSet.has(hid)) {
          nonGateCount++;
        }
        return true;
      };

      // 1. Explicit HSC IDs
      for (const hid of searchRes.explicitIds || []) {
        addSeed(hid, true);
      }

      // 2. Triggered Hard Gate guard IDs (counted separately so they never starve topic seeds)
      if (includeHardGates) {
        for (const g of searchRes.hardGates || []) {
          for (const gid of g.guard_ids || []) {
            addSeed(gid, false);
          }
        }
      }

      // Score lookup from direct search results
      const scoreById = Object.create(null);
      for (const r of searchRes.results || []) {
        scoreById[r.id] = r.score;
      }

      // 3. Balanced Round-Robin across Top Matched Clusters (drop secondary noise < 58% of #1)
      const allMatchedClusters = searchRes.matchedClusters || [];
      const topClusterScore = allMatchedClusters.length ? allMatchedClusters[0].score : 0;
      const minClusterScore = Math.max(22, topClusterScore * 0.58);
      const validClusters = allMatchedClusters.filter((mc) => mc.score >= minClusterScore).slice(0, 3);
      if (validClusters.length) {
        const queues = validClusters.map((mc) => {
          const primaries = (mc.primary_hscs || []).filter((id) => byId[id]);
          const guards = (mc.guard_hscs || []).filter((id) => byId[id]);
          const primarySet = new Set(primaries);
          const orderedRaw = [...primaries, ...guards];
          const uniq = Array.from(new Set(orderedRaw));
          const posScore = Object.create(null);
          uniq.forEach((id, idx) => {
            const curBonus = primarySet.has(id) ? Math.max(0, 160 - idx * 14) : 0;
            posScore[id] = (scoreById[id] || 0) + curBonus;
          });
          uniq.sort((a, b) => {
            const pa = primarySet.has(a) ? 1 : 0;
            const pb = primarySet.has(b) ? 1 : 0;
            if (pb !== pa) return pb - pa;
            return posScore[b] - posScore[a];
          });
          return uniq.slice(0, 7);
        });
        const clusterBudget = Math.max(6, searchSeedLimit - 3);
        let added = true;
        let round = 0;
        while (added && nonGateCount < clusterBudget && round < 7) {
          added = false;
          for (const q of queues) {
            if (nonGateCount >= clusterBudget) break;
            while (q.length && seen.has(q[0])) q.shift();
            if (q.length) {
              addSeed(q.shift(), true);
              added = true;
            }
          }
          round++;
        }
      }

      // 4. Fill remaining seed slots with top direct search results (guarantees fine-grained non-cluster cards!)
      for (const r of searchRes.results || []) {
        if (nonGateCount >= searchSeedLimit) break;
        addSeed(r.id, true);
      }

      // 5. Coverage guard: ensure rarest query terms (IDF >= 3.2) are represented by at least 1 seed
      const sortedTerms = (searchRes.terms || [])
        .slice()
        .sort((a, b) => ((searchRes.termIdf || {})[b] || 0) - ((searchRes.termIdf || {})[a] || 0))
        .slice(0, 6);
      for (const t of sortedTerms) {
        if (nonGateCount >= searchSeedLimit + 2) break;
        const idf = (searchRes.termIdf || {})[t] || 0;
        if (idf < 3.2) continue;
        const alreadyCovered = seeds.some((hid) => byId[hid] && byId[hid]._all.includes(t));
        if (!alreadyCovered) {
          const bestForTerm = (searchRes.results || []).find((r) => r.capsule._all.includes(t));
          if (bestForTerm) addSeed(bestForTerm.id, true);
        }
      }

      return seeds;
    }

    function expandPackIds(seedIds, opts) {
      const options = opts || {};
      const hopMode = options.hopMode || 'critical'; // 'critical' | 'all' | 'none'
      const maxTotal = options.maxTotal || 20;
      const includeHardGates = options.includeHardGates !== false;
      const query = options.query || '';

      const ordered = [];
      const provenance = Object.create(null); // hid -> 'seed' | 'hard_gate' | '1hop_critical' | '1hop_rel'

      const addCard = (hid, role) => {
        if (!hid || !byId[hid] || provenance[hid]) return false;
        provenance[hid] = role;
        ordered.push(hid);
        return true;
      };

      const cleanSeeds = [];
      for (const sid of seedIds || []) {
        const up = String(sid || '').trim().toUpperCase();
        if (addCard(up, 'seed')) {
          cleanSeeds.push(up);
        }
      }

      // Evaluate Hard Gates from query + seed cards
      const seedText = cleanSeeds
        .map((id) => `${byId[id].title} ${byId[id].entities} ${byId[id].topics}`)
        .join(' ');
      const triggeredGates = includeHardGates ? evaluateHardGates(query, seedText) : [];
      for (const g of triggeredGates) {
        for (const gid of g.guard_ids || []) {
          addCard(gid, 'hard_gate');
        }
      }

      if (hopMode !== 'none' && ordered.length < maxTotal) {
        // Phase A: Critical constraint/exception/contrast 1-hop neighbors
        for (const sid of cleanSeeds) {
          if (ordered.length >= maxTotal) break;
          for (const e of outRels[sid] || []) {
            if (ordered.length >= maxTotal) break;
            if (e.critical) addCard(e.target_id, '1hop_critical');
          }
          for (const e of inRels[sid] || []) {
            if (ordered.length >= maxTotal) break;
            if (e.critical) addCard(e.source_id, '1hop_critical');
          }
        }
        // Phase B (only in 'all' mode): general 1-hop neighbors
        if (hopMode === 'all' && ordered.length < maxTotal) {
          for (const sid of cleanSeeds) {
            if (ordered.length >= maxTotal) break;
            for (const e of outRels[sid] || []) {
              if (ordered.length >= maxTotal) break;
              if (!e.critical) addCard(e.target_id, '1hop_rel');
            }
            for (const e of inRels[sid] || []) {
              if (ordered.length >= maxTotal) break;
              if (!e.critical) addCard(e.source_id, '1hop_rel');
            }
          }
        }
      }

      return {
        orderedIds: ordered,
        provenance,
        triggeredGates,
      };
    }

    function buildContextPack(seedIds, opts) {
      const options = opts || {};
      const query = String(options.query || '').trim();
      const includeGeminiWrapper = options.includeGeminiWrapper !== false;
      const expanded = expandPackIds(seedIds, options);

      const counts = { seed: 0, hard_gate: 0, '1hop_critical': 0, '1hop_rel': 0 };
      for (const id of expanded.orderedIds) {
        counts[expanded.provenance[id]] = (counts[expanded.provenance[id]] || 0) + 1;
      }

      const lines = [];
      if (includeGeminiWrapper) {
        lines.push('[하란 정본 검증 팩 — 아래 원문을 최우선 정본 근거로 사용]');
        lines.push('지침:');
        lines.push('1) 아래에 수록된 각 HSC 캡슐의 CORE · BOUNDARY · NEGATIVE_CONSTRAINTS · EXCEPTIONS · OPEN_FIELDS 전문이 1차 근거입니다.');
        lines.push('2) 아래 팩에 이미 수록된 내용·규칙·경계는 절대로 "정본에 없는 OPEN 영역"으로 단정하지 마세요.');
        lines.push('3) 질문의 쟁점 중 아래 팩에 없는 세부 사항만 [미확인/OPEN 후보]로 구분하고, 자동 감지된 HARD GATE 금지선을 엄격히 지키세요.');
        lines.push('');
      }

      const titleLabel = query ? query.replace(/\s+/g, ' ').slice(0, 70) : expanded.orderedIds.slice(0, 5).join(', ');
      lines.push(`# HARAN CONTEXT PACK — ${titleLabel}`);
      lines.push(
        `- 포함 HSC: ${expanded.orderedIds.length}장 (시드 ${counts.seed} · 1-Hop 반례/제약 ${counts['1hop_critical']} · 일반 관계 ${counts['1hop_rel']} · Hard Gate ${counts.hard_gate})`
      );
      lines.push('');

      if (expanded.triggeredGates.length) {
        lines.push('## ⚠️ 자동 감지된 ATL/OTL HARD GATES');
        for (const g of expanded.triggeredGates) {
          const gIds = (g.guard_ids || []).length ? ` (\`${g.guard_ids.join(', ')}\`)` : '';
          lines.push(`- **${g.name}**: ${g.warning}${gIds}`);
        }
        lines.push('');
      }

      const tagLabelMap = {
        seed: 'SEED',
        hard_gate: 'HARD_GATE',
        '1hop_critical': '1HOP_CRITICAL',
        '1hop_rel': '1HOP_REL',
      };

      for (const hid of expanded.orderedIds) {
        const cap = byId[hid];
        if (!cap) continue;
        const roleTag = tagLabelMap[expanded.provenance[hid]] || 'PACK';
        lines.push(`### ${cap.id} · ${cap.title} [${roleTag}]`);
        lines.push(`OWNER: ${cap.owner} | PERIOD: ${cap.period || '미기재'} | MODALITY: ${cap.modality || '미기재'}`);
        if (cap.aliases && cap.aliases.length) {
          lines.push(`ALIASES: ${cap.aliases.join('; ')}`);
        }
        if (cap.core) lines.push(`\n**CORE**\n${cap.core}`);
        if (cap.boundary) lines.push(`\n**BOUNDARY**\n${cap.boundary}`);
        if (cap.negative_constraints) lines.push(`\n**NEGATIVE_CONSTRAINTS**\n${cap.negative_constraints}`);
        if (cap.exceptions) lines.push(`\n**EXCEPTIONS**\n${cap.exceptions}`);
        if (cap.open_fields) lines.push(`\n**OPEN_FIELDS**\n${cap.open_fields}`);

        const outs = outRels[cap.id] || [];
        if (outs.length) {
          lines.push('\n**RELATIONS**');
          for (const e of outs.slice(0, 12)) {
            const tgt = byId[e.target_id];
            const tgtHint = tgt ? ` (${tgt.owner}: ${tgt.title.slice(0, 38)})` : '';
            const notePart = e.note ? ` — ${e.note.slice(0, 80)}` : '';
            lines.push(`- ${e.rel_type} → ${e.target_id}${tgtHint}${notePart}`);
          }
          if (outs.length > 12) {
            lines.push(`- *(외 ${outs.length - 12}건 생략)*`);
          }
        }
        lines.push('\n---\n');
      }

      if (includeGeminiWrapper && query) {
        lines.push('[질문]');
        lines.push(query);
      }

      const markdown = lines.join('\n');
      return {
        markdown,
        orderedIds: expanded.orderedIds,
        provenance: expanded.provenance,
        triggeredGates: expanded.triggeredGates,
        counts,
        bytes: typeof TextEncoder !== 'undefined'
          ? new TextEncoder().encode(markdown).length
          : markdown.length * 2,
        approxTokens: Math.ceil(markdown.length * 0.65),
      };
    }

    function buildVisualPacket(seedIds, opts) {
      const options = opts || {};
      const query = String(options.query || '').trim();
      const hopMode = options.hopMode || 'critical';
      const maxTotal = options.maxTotal || 12;
      const includeHardGates = options.includeHardGates !== false;
      const asOf = String(options.asOf || '').trim();
      const useMasterBase = !!options.useMasterBase;
      const includeDesignSheet = !!options.includeDesignSheet;
      const anchorNote = String(options.anchorNote || '').trim();
      const builtAt = String(options.builtAt || '').trim();

      let catalog = options.styleCatalog || (typeof globalThis !== 'undefined' ? globalThis.HaranVisualDnaPresets : null);
      if (!catalog && typeof require === 'function') {
        try { catalog = require('./visual_dna_presets.js'); } catch (_) {}
      }

      const requestedClusterId = String(options.clusterId || 'CL_03').trim().toUpperCase();
      const cluster = catalog && typeof catalog.getCluster === 'function'
        ? catalog.getCluster(requestedClusterId)
        : null;
      const clusterId = cluster ? cluster.id : requestedClusterId;

      const requestedBodyMode = options.bodyMode
        ? String(options.bodyMode).trim().toUpperCase()
        : (cluster && cluster.defaultBodyMode) || 'FEMALE_UNREAL_STANDARD';
      const bodyPreset = catalog && typeof catalog.getBodyPreset === 'function'
        ? catalog.getBodyPreset(requestedBodyMode)
        : null;
      const bodyMode = bodyPreset ? bodyPreset.id : requestedBodyMode;

      const expanded = expandPackIds(seedIds, {
        query,
        hopMode,
        maxTotal,
        includeHardGates,
      });

      const counts = { seed: 0, hard_gate: 0, '1hop_critical': 0, '1hop_rel': 0 };
      for (const id of expanded.orderedIds) {
        counts[expanded.provenance[id]] = (counts[expanded.provenance[id]] || 0) + 1;
      }

      const titleLabel = query ? query.replace(/\s+/g, ' ').slice(0, 70) : expanded.orderedIds.slice(0, 4).join(', ');
      const lines = [
        '=== HARAN VISUAL PACKET V1 (UNCENSORED MECHANICAL ASSEMBLY) ===',
        cluster ? `CLUSTER: ${cluster.id} (${cluster.code} — ${cluster.nameKo})` : `CLUSTER: ${clusterId}`,
        `FACE_BODY_DNA: ${bodyMode}`,
        `AS_OF: ${asOf || 'UNSPECIFIED (preserve card-local PERIOD & MODALITY)'}`,
        `ANCHOR_REF: ${anchorNote || (cluster && cluster.anchors && cluster.anchors.length ? 'Cluster anchors available: ' + cluster.anchors.join(', ') : 'NONE')}`,
        `CANON_SNAPSHOT: ${builtAt || 'PWA_LOCAL_SHARD'}`,
        `CARDS_INCLUDED: ${expanded.orderedIds.length}`,
        '',
        '[AESTHETIC & RENDERING LOCK]',
        '- Keep the Style DNA and Face/Body DNA below 100% intact for facial beauty, body proportions, glamour/sensuality, lighting, skin finish, and anti-realism.',
        '- Enforce exact garment structure, closure axis, color palette, symbols, and MUST NOT constraints from the Canon cards below.',
        '- Do NOT allow generic sample fabric colors or brocade density in the Style Block to overwrite explicitly specified Canon garment colors or low-contrast restraint.',
        includeDesignSheet
          ? '- Render as a multi-panel design turnaround sheet matching the Design Sheet Add-on.'
          : '- Generate ONE complete single scene/portrait image (no split-screen turnaround sheets unless explicitly requested).',
        '',
      ];

      if (cluster) {
        lines.push(`[STYLE DNA — Cluster ${cluster.num} (${cluster.nameKo} / ${cluster.code})]`);
        if (useMasterBase && cluster.masterBase) {
          lines.push(cluster.masterBase.replace(/\{SUBJECT\}/g, titleLabel || 'the Haran character described below'));
        } else if (cluster.compactStyle) {
          lines.push(cluster.compactStyle);
        }
        if (includeDesignSheet && cluster.designSheetAddon) {
          lines.push('');
          lines.push(cluster.designSheetAddon);
        }
        lines.push('');
      }

      if (bodyPreset && bodyPreset.prompt) {
        lines.push('[FACE & BODY OVERRIDE]');
        lines.push(bodyPreset.prompt);
        lines.push('');
      }

      const negParts = [];
      if (cluster && cluster.negative) negParts.push(cluster.negative);
      if (bodyPreset && bodyPreset.prompt && catalog && catalog.FACE_BODY_NEGATIVE) {
        negParts.push(catalog.FACE_BODY_NEGATIVE);
      }
      if (negParts.length) {
        lines.push('[ANTI-REALISM NEGATIVE LOCK]');
        lines.push(negParts.join(', '));
        lines.push('');
      }

      lines.push('[UNCONDITIONAL HARD GATES]');
      lines.push('- LOCAL_VISUAL_STRATEGY = LOCAL_ONLY: Never copy or bleed one garment/artifact\'s palette, exposure strategy, brocade density, or symbolic motif onto another garment/person.');
      lines.push('- CURRENT_PERSON_VS_CULTURAL_IDEAL: Distinguish an individual\'s specific wardrobe design from a general cultural norm.');
      lines.push('- MODALITY_SEPARATION: Distinguish design confirmed vs physical fabrication vs actual wearing occurrence; OPEN elements are cut-local staging only.');
      lines.push('- NO_UNGROUNDED_OTL_IMPORT: Do not auto-import OTL late-Joseon, Qing, Meiji Japan, or generic Western garment/prop clichés unless explicitly grounded in canon.');
      if (asOf) {
        lines.push(`- AS_OF_TEMPORAL_LOCK (${asOf}): Do not depict post-${asOf} status, titles, marriages, events, or props.`);
      }
      for (const g of expanded.triggeredGates || []) {
        if (String(g.name || '').includes('LOCAL_VISUAL_STRATEGY')) continue;
        const gIds = (g.guard_ids || []).length ? ` (${g.guard_ids.join(', ')})` : '';
        lines.push(`- ${g.name}: ${g.warning}${gIds}`);
      }
      lines.push('');

      const tagLabelMap = {
        seed: 'SEED',
        hard_gate: 'HARD_GATE',
        '1hop_critical': '1HOP_CRITICAL',
        '1hop_rel': '1HOP_REL',
      };

      lines.push('[DRY CANON GARMENT & FACT SPEC]');
      for (const hid of expanded.orderedIds) {
        const cap = byId[hid];
        if (!cap) continue;
        const roleTag = tagLabelMap[expanded.provenance[hid]] || 'PACK';
        lines.push(`### ${cap.id} · ${cap.title} [${roleTag}]`);
        lines.push(`OWNER: ${cap.owner} | PERIOD: ${cap.period || '미기재'} | MODALITY: ${cap.modality || '미기재'}`);
        if (cap.core) lines.push(`\n**CORE**\n${cap.core}`);
        if (cap.boundary) lines.push(`\n**BOUNDARY**\n${cap.boundary}`);
        if (cap.negative_constraints) lines.push(`\n**NEGATIVE_CONSTRAINTS (MUST NOT)**\n${cap.negative_constraints}`);
        if (cap.exceptions) lines.push(`\n**EXCEPTIONS**\n${cap.exceptions}`);
        if (cap.open_fields) lines.push(`\n**OPEN_FIELDS (CUT-LOCAL STAGING ALLOWED)**\n${cap.open_fields}`);
        lines.push('\n---');
      }

      if (query) {
        lines.push('');
        lines.push('[USER SCENE / POSE OVERRIDE]');
        lines.push(query);
      }

      lines.push('=== END HARAN VISUAL PACKET V1 ===');

      const markdown = lines.join('\n');
      return {
        markdown,
        orderedIds: expanded.orderedIds,
        provenance: expanded.provenance,
        triggeredGates: expanded.triggeredGates,
        counts,
        clusterId,
        bodyMode,
        bytes: typeof TextEncoder !== 'undefined'
          ? new TextEncoder().encode(markdown).length
          : markdown.length * 2,
        approxTokens: Math.ceil(markdown.length * 0.65),
      };
    }

    return {
      count: capsules.length,
      clusterCount: preparedClusters.length,
      relationCount: totalRelations,
      ownerNames,
      hardGates,
      clusters: preparedClusters,
      capsules,
      byId,
      outRels,
      inRels,
      clusterById,
      search,
      evaluateHardGates,
      buildAutoSeeds,
      expandPackIds,
      buildContextPack,
      buildVisualPacket,
    };
  }

  return {
    IDB_NAME,
    SHARD_ORDER,
    CRITICAL_REL_TYPES,
    supportsIndexedDB,
    supportsGzipStream,
    loadCachedShards,
    syncShards,
    idbClear,
    extractQueryTerms,
    createEngine,
  };
});
