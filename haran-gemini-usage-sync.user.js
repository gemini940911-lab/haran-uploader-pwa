// ==UserScript==
// @name         하란 Gemini 사용량 자동 동기화 (이메일 화이트리스트 + 원클릭 순회)
// @namespace    https://gemini940911-lab.github.io/haran-uploader-pwa/
// @version      1.3.0
// @description  Firefox Android / PC Tampermonkey에서 gemini.google.com/usage를 열거나 PWA 원클릭 버튼으로 등록된 4개 계정의 현재 사용량·주간 한도를 안전하게 자동 순회 동기화합니다.
// @match        https://gemini.google.com/*
// @match        https://gemini940911-lab.github.io/haran-uploader-pwa/*
// @downloadURL  https://gemini940911-lab.github.io/haran-uploader-pwa/haran-gemini-usage-sync.user.js
// @updateURL    https://gemini940911-lab.github.io/haran-uploader-pwa/haran-gemini-usage-sync.user.js
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM.getValue
// @grant        GM.setValue
// @grant        GM_registerMenuCommand
// @grant        unsafeWindow
// @connect      script.google.com
// @connect      script.googleusercontent.com
// @run-at       document-idle
// ==/UserScript==

(() => {
  'use strict';

  const SCRIPT_VERSION = '1.3.0';
  const EMAIL_RE = /([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/;
  const MAX_WAIT_MS = 10000;
  const POLL_MS = 500;
  const DEDUPE_MS = 90 * 1000;
  const BATCH_TTL_MS = 90 * 1000;
  const REQ_TIMEOUT_MS = 10000;
  const PWA_HOST = 'gemini940911-lab.github.io';
  const DEFAULT_PWA_URL = 'https://gemini940911-lab.github.io/haran-uploader-pwa/';

  async function storeGet(key, defVal) {
    if (typeof GM !== 'undefined' && typeof GM.getValue === 'function') {
      return await GM.getValue(key, defVal);
    }
    return GM_getValue(key, defVal);
  }

  async function storeSet(key, val) {
    if (typeof GM !== 'undefined' && typeof GM.setValue === 'function') {
      await GM.setValue(key, val);
      return;
    }
    GM_setValue(key, val);
  }

  async function getCfg() {
    return {
      apiUrl: String((await storeGet('haran_api_url', '')) || '').trim(),
      key: String((await storeGet('haran_web_key', '')) || '').trim(),
      whitelist: (await storeGet('haran_whitelist', [])) || [],
      lastSent: (await storeGet('haran_last_sent', {})) || {},
    };
  }

  async function getBatch() {
    const b = await storeGet('haran_mobile_batch', null);
    if (!b || !b.active || !Array.isArray(b.queue) || !b.queue.length) return null;
    if (!b.startedAt || (Date.now() - b.startedAt) > BATCH_TTL_MS) {
      await storeSet('haran_mobile_batch', null);
      return null;
    }
    return b;
  }

  async function setBatch(val) {
    await storeSet('haran_mobile_batch', val);
  }

  function parseInviteInput(raw) {
    const s = String(raw || '').trim();
    if (!s) return null;
    try {
      const u = new URL(s);
      const api = (u.searchParams.get('api') || '').trim();
      const k = (u.searchParams.get('k') || '').trim();
      if (api && k) return { apiUrl: api, key: k };
    } catch (_) {}
    const apiM = s.match(/(https:\/\/script\.google\.com\/macros\/s\/[^&\s]+\/exec)/);
    const keyM = s.match(/(hk_[A-Za-z0-9_-]+)/);
    if (apiM && keyM) return { apiUrl: apiM[1], key: keyM[1] };
    return null;
  }

  function postGas(apiUrl, payload) {
    return new Promise((resolve, reject) => {
      GM_xmlhttpRequest({
        method: 'POST',
        url: apiUrl,
        timeout: REQ_TIMEOUT_MS,
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        data: JSON.stringify(payload),
        onload: (resp) => {
          try {
            resolve(JSON.parse(resp.responseText));
          } catch (_) {
            reject(new Error('서버 응답 오류 (Code.gs 새 버전 재배포 확인)'));
          }
        },
        onerror: () => reject(new Error('네트워크 오류')),
        ontimeout: () => reject(new Error('서버 응답 시간 초과 (10초)')),
        onabort: () => reject(new Error('요청이 중단되었습니다')),
      });
    });
  }

  async function configureViaPrompt() {
    const cfg = await getCfg();
    const raw = window.prompt(
      '하란 업로더 PWA의 [🔗 확장·스크립트 연결링크 복사] 주소를 그대로 붙여넣어 주세요:\n(?api=...&k=hk_... 포함)',
      cfg.apiUrl && cfg.key ? `?api=${encodeURIComponent(cfg.apiUrl)}&k=${encodeURIComponent(cfg.key)}` : ''
    );
    if (!raw) return;
    const parsed = parseInviteInput(raw);
    if (!parsed) {
      alert('❌ 연결링크 형식이 올바르지 않습니다. PWA에서 [연결링크 복사] 버튼을 눌러 복사한 주소를 붙여넣어 주세요.');
      return;
    }
    try {
      const res = await postGas(parsed.apiUrl, { action: 'pwa_get_quota', key: parsed.key });
      if (!res || !res.ok || !Array.isArray(res.accounts)) {
        alert('❌ 서버 인증 실패: ' + ((res && res.error) || 'Code.gs 최신 배포를 확인하세요.'));
        return;
      }
      const wl = res.accounts.map((a) => String(a.email || '').trim().toLowerCase()).filter(Boolean);
      await storeSet('haran_api_url', parsed.apiUrl);
      await storeSet('haran_web_key', parsed.key);
      await storeSet('haran_whitelist', wl);
      await storeSet('haran_last_sent', {});
      alert(`✅ 연결 완료! 화이트리스트 ${wl.length}개 계정(${wl.join(', ')})만 자동 동기화됩니다.`);
      if (isUsagePath()) attemptSingleScrapeAndSync(true);
    } catch (err) {
      alert('❌ 연결 오류: ' + err.message);
    }
  }

  async function startBatchNavigation(emails, returnUrl) {
    const cleanQueue = emails.map((e) => String(e || '').trim().toLowerCase()).filter((e) => e.includes('@'));
    if (!cleanQueue.length) {
      alert('동기화할 화이트리스트 계정이 없습니다.');
      return;
    }
    await setBatch({
      active: true,
      queue: cleanQueue,
      index: 0,
      returnUrl: returnUrl || DEFAULT_PWA_URL,
      startedAt: Date.now(),
      results: [],
    });
    setTimeout(() => {
      location.href = `https://gemini.google.com/usage?authuser=${encodeURIComponent(cleanQueue[0])}`;
    }, 150);
  }

  function isUsagePath() {
    return location.hostname === 'gemini.google.com' && /\/usage(\b|\/|\?|#|$)/.test(location.pathname);
  }

  if (typeof GM_registerMenuCommand === 'function') {
    GM_registerMenuCommand('⚙️ 하란 연결 설정 (PWA 링크 붙여넣기)', () => { configureViaPrompt(); });
    GM_registerMenuCommand('⚡ 4계정 원클릭 순회 갱신 시작', async () => {
      const cfg = await getCfg();
      if (!cfg.apiUrl || !cfg.key || !Array.isArray(cfg.whitelist) || !cfg.whitelist.length) {
        alert('먼저 하란 PWA를 열거나 [⚙️ 하란 연결 설정]을 1회 진행해 주세요.');
        return;
      }
      await startBatchNavigation(cfg.whitelist, DEFAULT_PWA_URL);
    });
    if (location.hostname === 'gemini.google.com') {
      GM_registerMenuCommand('🔄 현재 페이지 즉시 동기화', () => { attemptSingleScrapeAndSync(true); });
    }
  }

  /* ============================================================================
   * A. 하란 업로더 PWA 페이지 브리지 (Firefox Xray-safe postMessage 통신)
   * ============================================================================ */
  if (location.hostname === PWA_HOST) {
    document.documentElement.setAttribute('data-haran-userscript', SCRIPT_VERSION);

    (async () => {
      try {
        const apiUrl = (localStorage.getItem('haran_pwa_api_url_v1') || '').trim();
        const profiles = JSON.parse(localStorage.getItem('haran_profiles_v2') || '[]');
        const activeEmail = localStorage.getItem('haran_active_email_v2') || '';
        const board = JSON.parse(localStorage.getItem('haran_gemini_quota_board_v2') || '[]');
        const active = Array.isArray(profiles)
          ? (profiles.find((p) => p && p.email === activeEmail) || profiles[0] || null)
          : null;
        if (apiUrl && active && active.key) {
          await storeSet('haran_api_url', apiUrl);
          await storeSet('haran_web_key', active.key);
          const wl = Array.isArray(board) && board.length
            ? board.map((a) => String(a.email || '').trim().toLowerCase()).filter(Boolean)
            : profiles.map((p) => String(p.email || '').trim().toLowerCase()).filter(Boolean);
          if (wl.length) await storeSet('haran_whitelist', wl);
        }
      } catch (_) {}

      const lastSummary = await storeGet('haran_last_batch_summary', null);
      if (lastSummary && lastSummary.finishedAt && (Date.now() - lastSummary.finishedAt) < 90000) {
        await storeSet('haran_last_batch_summary', null);
        setTimeout(() => {
          window.postMessage(JSON.stringify({ type: 'HARAN_MOBILE_BATCH_DONE', summary: lastSummary }), location.origin);
        }, 250);
      }
    })();

    window.addEventListener('message', async (ev) => {
      if (ev.origin !== location.origin) return;
      let msg = null;
      try {
        msg = typeof ev.data === 'string' ? JSON.parse(ev.data) : null;
      } catch (_) {
        return;
      }
      if (!msg || !msg.type) return;

      if (msg.type === 'HARAN_PING_USERSCRIPT') {
        window.postMessage(JSON.stringify({ type: 'HARAN_USERSCRIPT_READY', version: SCRIPT_VERSION }), location.origin);
        return;
      }

      if (msg.type === 'HARAN_START_MOBILE_BATCH') {
        const apiUrl = String(msg.apiUrl || '').trim();
        const key = String(msg.key || '').trim();
        const emails = Array.isArray(msg.emails) ? msg.emails : [];
        const returnUrl = String(msg.returnUrl || (location.origin + location.pathname));
        if (apiUrl && key) {
          await storeSet('haran_api_url', apiUrl);
          await storeSet('haran_web_key', key);
        }
        if (emails.length) {
          const wl = emails.map((e) => String(e || '').trim().toLowerCase()).filter(Boolean);
          await storeSet('haran_whitelist', wl);
          await startBatchNavigation(wl, returnUrl);
        }
      }
    });

    window.postMessage(JSON.stringify({ type: 'HARAN_USERSCRIPT_READY', version: SCRIPT_VERSION }), location.origin);
    return;
  }

  /* ============================================================================
   * B. gemini.google.com/usage 파서 · 실제 로그인 이메일 감지 · 단일/순회 동기화
   * ============================================================================ */

  function detectRealLoggedInEmail() {
    // 1) Most reliable on BOTH desktop and mobile: Google WIZ_global_data.oPEP7c
    try {
      const win = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;
      const wiz = win && win.WIZ_global_data;
      if (wiz && typeof wiz === 'object') {
        if (typeof wiz.oPEP7c === 'string') {
          const m = wiz.oPEP7c.match(EMAIL_RE);
          if (m) return m[1].toLowerCase();
        }
        for (const k of Object.keys(wiz)) {
          const v = wiz[k];
          if (typeof v === 'string' && v.includes('@') && v.length < 120) {
            const m = v.match(EMAIL_RE);
            if (m && !m[1].endsWith('.googleusercontent.com')) return m[1].toLowerCase();
          }
        }
      }
    } catch (_) {}

    // 2) DOM account avatar / aria-label
    const selectors = [
      'a[aria-label*="Google"][aria-label*="@"]',
      'button[aria-label*="Google"][aria-label*="@"]',
      'a[href*="accounts.google.com"][aria-label*="@"]',
      'button[aria-label*="@"]',
      'a[aria-label*="@"]',
      '[data-email*="@"]',
      '[data-identifier*="@"]',
    ];
    for (const sel of selectors) {
      const nodes = document.querySelectorAll(sel);
      for (const el of nodes) {
        for (const attr of ['data-email', 'data-identifier', 'aria-label', 'title']) {
          const val = el.getAttribute(attr);
          if (!val) continue;
          const m = val.match(EMAIL_RE);
          if (m) return m[1].toLowerCase();
        }
      }
    }

    // 3) Embedded script text scan (handles plain @ and escaped \u0040 / \x40)
    try {
      const scripts = document.scripts || [];
      for (let i = 0; i < scripts.length; i++) {
        const txt = scripts[i].textContent || '';
        if (!txt) continue;
        if (txt.indexOf('oPEP7c') !== -1) {
          const norm = txt.replace(/\\u0040|\\x40/gi, '@');
          const m = norm.match(/"oPEP7c"\s*:\s*"([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})"/);
          if (m) return m[1].toLowerCase();
        }
      }
    } catch (_) {}

    // 4) Fallback ONLY if none of the above yielded an email: ?authuser=email
    try {
      const auth = (new URLSearchParams(location.search).get('authuser') || '').trim();
      const m = auth.match(EMAIL_RE);
      if (m) return m[1].toLowerCase();
    } catch (_) {}

    return '';
  }

  function parseResetTimestamp(text) {
    const s = String(text || '').trim();
    if (!s) return 0;
    const now = new Date();
    const koTime = s.match(/(오전|오후)?\s*(\d{1,2}):(\d{2})/);
    if (koTime && (s.includes('초기화') || s.includes('오전') || s.includes('오후') || s.includes('월'))) {
      let month = now.getMonth();
      let day = now.getDate();
      let hasDate = false;
      const koDate = s.match(/(\d{1,2})\s*월\s*(\d{1,2})\s*일/);
      if (koDate) {
        month = parseInt(koDate[1], 10) - 1;
        day = parseInt(koDate[2], 10);
        hasDate = true;
      }
      let hh = parseInt(koTime[2], 10);
      const mm = parseInt(koTime[3], 10);
      if (koTime[1] === '오후' && hh < 12) hh += 12;
      if (koTime[1] === '오전' && hh === 12) hh = 0;
      const d = new Date(now.getFullYear(), month, day, hh, mm, 0, 0);
      if (hasDate) {
        if (d.getTime() < now.getTime() - 2 * 86400000) d.setFullYear(d.getFullYear() + 1);
      } else if (d.getTime() <= now.getTime()) {
        d.setDate(d.getDate() + 1);
      }
      return d.getTime();
    }

    const enTime = s.match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
    if (enTime) {
      const months = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
      let month = now.getMonth();
      let day = now.getDate();
      let hasDate = false;
      const enDate = s.match(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+(\d{1,2})\b/i);
      if (enDate) {
        const key = enDate[1].slice(0, 3).toLowerCase();
        if (key in months) { month = months[key]; day = parseInt(enDate[2], 10); hasDate = true; }
      }
      let hh = parseInt(enTime[1], 10);
      const mm = parseInt(enTime[2], 10);
      const ampm = (enTime[3] || '').toUpperCase();
      if (ampm === 'PM' && hh < 12) hh += 12;
      if (ampm === 'AM' && hh === 12) hh = 0;
      const d = new Date(now.getFullYear(), month, day, hh, mm, 0, 0);
      if (hasDate) {
        if (d.getTime() < now.getTime() - 2 * 86400000) d.setFullYear(d.getFullYear() + 1);
      } else if (d.getTime() <= now.getTime()) {
        d.setDate(d.getDate() + 1);
      }
      return d.getTime();
    }
    return 0;
  }

  function parseUsagePage() {
    const raw = (document.body && document.body.innerText) || '';
    if (!raw) return null;
    const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const curIdx = lines.findIndex((l) => l.startsWith('현재 사용량') || /^Current usage\b/i.test(l));
    const wkIdx = lines.findIndex((l) => l.startsWith('주간 한도') || /^Weekly limit\b/i.test(l));
    if (curIdx === -1 && wkIdx === -1) return null;

    let plan = '';
    const headIdx = lines.findIndex((l) => l.includes('사용량 한도') || /Usage limit/i.test(l));
    const sStart = Math.max(0, headIdx !== -1 ? headIdx : 0);
    const sEnd = Math.min(lines.length, curIdx !== -1 ? curIdx : sStart + 6);
    for (let i = sStart; i < sEnd; i++) {
      const pm = lines[i].match(/^(?:AI\s+)?(PRO|ULTRA|PLUS)$/i);
      if (pm) { plan = pm[1].toUpperCase(); break; }
    }

    const getPct = (arr) => {
      for (const l of arr) {
        const m = l.match(/(\d{1,3})\s*%/);
        if (m) { const n = parseInt(m[1], 10); if (!isNaN(n) && n >= 0 && n <= 100) return n; }
      }
      return null;
    };
    const getReset = (arr) => {
      for (const l of arr) {
        if (l.includes('초기화') || /\bresets?\b/i.test(l)) return l.trim();
      }
      return '';
    };

    let currentPct = null;
    let currentResetText = '';
    if (curIdx !== -1) {
      const curSlice = lines.slice(curIdx, wkIdx > curIdx ? wkIdx : Math.min(lines.length, curIdx + 7));
      currentPct = getPct(curSlice);
      currentResetText = getReset(curSlice);
    }

    let weeklyPct = null;
    let weeklyResetText = '';
    if (wkIdx !== -1) {
      let end = Math.min(lines.length, wkIdx + 7);
      for (let i = wkIdx + 1; i < end; i++) {
        if (/업그레이드|Upgrade|사용량 설정|Usage settings|추가 사용량/i.test(lines[i])) { end = i; break; }
      }
      const wkSlice = lines.slice(wkIdx, end);
      weeklyPct = getPct(wkSlice);
      weeklyResetText = getReset(wkSlice);
    }

    if (currentPct === null && weeklyPct === null) return null;
    return {
      plan,
      current_pct: currentPct,
      current_reset_text: currentResetText,
      current_reset_at: parseResetTimestamp(currentResetText),
      weekly_pct: weeklyPct,
      weekly_reset_text: weeklyResetText,
      weekly_reset_at: parseResetTimestamp(weeklyResetText),
    };
  }

  function showMiniToast(text) {
    try {
      const old = document.getElementById('haran-us-toast');
      if (old) old.remove();
      const el = document.createElement('div');
      el.id = 'haran-us-toast';
      el.textContent = text;
      Object.assign(el.style, {
        position: 'fixed',
        bottom: '16px',
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: '2147483647',
        background: '#0f172a',
        color: '#e0f2fe',
        border: '1px solid #38bdf8',
        borderRadius: '999px',
        padding: '8px 14px',
        fontSize: '12px',
        fontWeight: '700',
        whiteSpace: 'nowrap',
        boxShadow: '0 8px 24px rgba(0,0,0,0.4)',
        pointerEvents: 'none',
      });
      document.body.appendChild(el);
      setTimeout(() => { try { el.remove(); } catch (_) {} }, 2600);
    } catch (_) {}
  }

  // 100% Trusted-Types CSP safe (NEVER uses innerHTML!)
  function showBatchBanner(text, returnUrl) {
    try {
      if (!document.body) return;
      let el = document.getElementById('haran-batch-banner');
      if (!el) {
        el = document.createElement('div');
        el.id = 'haran-batch-banner';
        Object.assign(el.style, {
          position: 'fixed',
          bottom: '16px',
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: '2147483647',
          background: '#0f172a',
          color: '#e0f2fe',
          border: '1.5px solid #38bdf8',
          borderRadius: '14px',
          padding: '10px 14px',
          fontSize: '12px',
          fontWeight: '700',
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          boxShadow: '0 10px 28px rgba(0,0,0,0.5)',
          maxWidth: '92vw',
        });
        document.body.appendChild(el);
      }
      while (el.firstChild) {
        el.removeChild(el.firstChild);
      }
      const span = document.createElement('span');
      span.textContent = text;
      const cancelBtn = document.createElement('button');
      cancelBtn.textContent = '중단';
      Object.assign(cancelBtn.style, {
        background: '#3b1d24',
        color: '#fecaca',
        border: '1px solid #ef4444',
        borderRadius: '8px',
        padding: '4px 8px',
        fontSize: '11px',
        fontWeight: '700',
        cursor: 'pointer',
        flexShrink: '0',
      });
      cancelBtn.onclick = async () => {
        await setBatch(null);
        location.href = returnUrl || DEFAULT_PWA_URL;
      };
      el.appendChild(span);
      el.appendChild(cancelBtn);
    } catch (_) {}
  }

  async function pushQuotaToServer(cfg, email, usage, force) {
    if (Array.isArray(cfg.whitelist) && cfg.whitelist.length > 0 && !cfg.whitelist.includes(email)) {
      return { ok: true, ignored: true };
    }
    const sig = JSON.stringify([usage.plan, usage.current_pct, usage.current_reset_text, usage.weekly_pct, usage.weekly_reset_text]);
    const prev = cfg.lastSent && cfg.lastSent[email];
    const now = Date.now();
    if (!force && prev && prev.sig === sig && (now - prev.ts) < DEDUPE_MS) {
      return { ok: true, deduped: true };
    }
    const res = await postGas(cfg.apiUrl, {
      action: 'pwa_update_quota',
      key: cfg.key,
      email: email,
      source: 'mobile_userscript',
      ...usage,
    });
    if (res && res.ok && !res.ignored) {
      const nextSent = { ...(cfg.lastSent || {}), [email]: { sig, ts: now } };
      await storeSet('haran_last_sent', nextSent);
      return { ok: true, synced: true };
    }
    return { ok: false, ignored: !!(res && res.ignored), error: (res && res.error) || '저장 실패' };
  }

  let runningSync = false;

  async function attemptSingleScrapeAndSync(force) {
    if (!isUsagePath() || runningSync) return true;
    const cfg = await getCfg();
    if (!cfg.apiUrl || !cfg.key) return true;

    const usage = parseUsagePage();
    if (!usage) return false;
    const email = detectRealLoggedInEmail();
    if (!email) return false;

    if (Array.isArray(cfg.whitelist) && cfg.whitelist.length > 0 && !cfg.whitelist.includes(email)) {
      return true;
    }

    runningSync = true;
    try {
      const res = await pushQuotaToServer(cfg, email, usage, force);
      if (res && res.synced) {
        showMiniToast(`✓ 하란 동기화 (${email.split('@')[0]} · 현재 ${usage.current_pct ?? '-'}% / 주간 ${usage.weekly_pct ?? '-'}%)`);
      }
    } catch (_) {
    } finally {
      runningSync = false;
    }
    return true;
  }

  async function advanceBatch(batch, stepResult) {
    const results = Array.isArray(batch.results) ? batch.results.slice() : [];
    results.push(stepResult);
    const nextIdx = batch.index + 1;
    if (nextIdx < batch.queue.length) {
      const nextBatch = { ...batch, index: nextIdx, results, startedAt: Date.now() };
      await setBatch(nextBatch);
      showBatchBanner(`⚡ 하란 순회 (${nextIdx}/${batch.queue.length}) · 다음 계정 이동 중...`, batch.returnUrl);
      setTimeout(() => {
        location.href = `https://gemini.google.com/usage?authuser=${encodeURIComponent(batch.queue[nextIdx])}`;
      }, 250);
    } else {
      await setBatch(null);
      await storeSet('haran_last_batch_summary', {
        finishedAt: Date.now(),
        results,
      });
      showBatchBanner(`✅ 전체 ${batch.queue.length}개 계정 확인 완료! PWA로 복귀합니다...`, batch.returnUrl);
      const back = batch.returnUrl || DEFAULT_PWA_URL;
      const sep = back.includes('#') ? '' : '#quota_synced=1';
      setTimeout(() => {
        location.href = back + sep;
      }, 300);
    }
  }

  async function runBatchStep(batch) {
    const cfg = await getCfg();
    const expectedEmail = batch.queue[batch.index];
    const stepNo = batch.index + 1;
    const total = batch.queue.length;
    showBatchBanner(`⚡ 하란 순회 (${stepNo}/${total}) · ${expectedEmail.split('@')[0]} 화면 대기 중...`, batch.returnUrl);

    const startTs = Date.now();
    let handled = false;
    const timer = setInterval(async () => {
      if (handled) return;
      const usage = parseUsagePage();
      const actualEmail = detectRealLoggedInEmail();

      if (usage && !actualEmail) {
        showBatchBanner(`⚡ 하란 순회 (${stepNo}/${total}) · 숫자 인식됨, 계정 확인 중...`, batch.returnUrl);
      }

      if (usage && actualEmail) {
        handled = true;
        clearInterval(timer);
        showBatchBanner(`⚡ 하란 순회 (${stepNo}/${total}) · ${actualEmail.split('@')[0]} 서버 저장 중...`, batch.returnUrl);
        try {
          if (actualEmail === expectedEmail) {
            const r = await pushQuotaToServer(cfg, expectedEmail, usage, true);
            if (r.ok) {
              await advanceBatch(batch, {
                email: expectedEmail,
                status: 'synced',
                detail: `현재 ${usage.current_pct ?? '-'}% · 주간 ${usage.weekly_pct ?? '-'}%`,
              });
            } else {
              await advanceBatch(batch, { email: expectedEmail, status: 'error', detail: r.error || '서버 저장 실패' });
            }
          } else {
            if (Array.isArray(cfg.whitelist) && cfg.whitelist.includes(actualEmail)) {
              await pushQuotaToServer(cfg, actualEmail, usage, false);
            }
            await advanceBatch(batch, {
              email: expectedEmail,
              status: 'not_signed_in',
              detail: `미로그인 (${actualEmail.split('@')[0]}로 열림 · 보호됨)`,
            });
          }
        } catch (err) {
          await advanceBatch(batch, { email: expectedEmail, status: 'error', detail: err.message || '전송 오류' });
        }
        return;
      }

      if (Date.now() - startTs > MAX_WAIT_MS) {
        handled = true;
        clearInterval(timer);
        const reason = !usage ? '사용량 화면 미표시' : '로그인 이메일 미감지';
        await advanceBatch(batch, { email: expectedEmail, status: 'timeout', detail: `시간 초과 (${reason})` });
      }
    }, POLL_MS);
  }

  let startedUsageHref = '';

  async function startOnGemini() {
    if (!isUsagePath()) return;
    if (startedUsageHref === location.href) return;
    startedUsageHref = location.href;

    const activeBatch = await getBatch();
    if (activeBatch) {
      await runBatchStep(activeBatch);
      return;
    }
    const startTs = Date.now();
    const timer = setInterval(async () => {
      const done = await attemptSingleScrapeAndSync(false);
      if (done || Date.now() - startTs > MAX_WAIT_MS) {
        clearInterval(timer);
      }
    }, POLL_MS);
  }

  // Watch SPA navigation into /usage as well as initial load
  setInterval(() => {
    if (isUsagePath() && startedUsageHref !== location.href) {
      startOnGemini();
    }
  }, 800);

  startOnGemini();
})();
