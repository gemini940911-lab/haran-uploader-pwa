// ==UserScript==
// @name         하란 Gemini 사용량 자동 동기화 (이메일 화이트리스트)
// @namespace    https://gemini940911-lab.github.io/haran-uploader-pwa/
// @version      1.0.0
// @description  Firefox Android / Edge Android / PC Tampermonkey에서 gemini.google.com/usage를 열면 등록된 화이트리스트 계정의 현재 사용량·주간 한도만 안전하게 하란 PWA 서버로 자동 동기화합니다.
// @match        https://gemini.google.com/usage*
// @match        https://gemini.google.com/u/*/usage*
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @connect      script.google.com
// @connect      script.googleusercontent.com
// @run-at       document-idle
// ==/UserScript==

(() => {
  'use strict';

  const EMAIL_RE = /([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/;
  const MAX_WAIT_MS = 14000;
  const POLL_MS = 700;
  const DEDUPE_MS = 90 * 1000;

  function getCfg() {
    return {
      apiUrl: String(GM_getValue('haran_api_url', '') || '').trim(),
      key: String(GM_getValue('haran_web_key', '') || '').trim(),
      whitelist: GM_getValue('haran_whitelist', []),
      lastSent: GM_getValue('haran_last_sent', {}),
    };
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
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        data: JSON.stringify(payload),
        onload: (resp) => {
          try {
            resolve(JSON.parse(resp.responseText));
          } catch (_) {
            reject(new Error('서버 응답이 JSON이 아닙니다.'));
          }
        },
        onerror: () => reject(new Error('네트워크 오류')),
      });
    });
  }

  async function configureViaPrompt() {
    const cfg = getCfg();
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
      GM_setValue('haran_api_url', parsed.apiUrl);
      GM_setValue('haran_web_key', parsed.key);
      GM_setValue('haran_whitelist', wl);
      GM_setValue('haran_last_sent', {});
      alert(`✅ 연결 완료! 화이트리스트 ${wl.length}개 계정(${wl.join(', ')})만 자동 동기화됩니다.`);
      attemptScrapeAndSync(true);
    } catch (err) {
      alert('❌ 연결 오류: ' + err.message);
    }
  }

  if (typeof GM_registerMenuCommand === 'function') {
    GM_registerMenuCommand('⚙️ 하란 연결 설정 (PWA 링크 붙여넣기)', configureViaPrompt);
    GM_registerMenuCommand('🔄 현재 페이지 즉시 동기화', () => attemptScrapeAndSync(true));
  }

  function detectRealLoggedInEmail() {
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

    try {
      const scripts = document.scripts || [];
      for (let i = 0; i < scripts.length; i++) {
        const txt = scripts[i].textContent || '';
        if (!txt || txt.indexOf('oPEP7c') === -1) continue;
        const m = txt.match(/"oPEP7c"\s*:\s*"([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})"/);
        if (m) return m[1].toLowerCase();
      }
    } catch (_) {}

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
    setTimeout(() => el.remove(), 2600);
  }

  let runningSync = false;

  async function attemptScrapeAndSync(force) {
    if (runningSync) return true;
    const cfg = getCfg();
    if (!cfg.apiUrl || !cfg.key) return true; // not configured yet; stay silent

    const usage = parseUsagePage();
    if (!usage) return false;
    const email = detectRealLoggedInEmail();
    if (!email) return false;

    // Strict client-side whitelist guard (never touch unrelated 5th accounts)
    if (Array.isArray(cfg.whitelist) && cfg.whitelist.length > 0 && !cfg.whitelist.includes(email)) {
      return true;
    }

    const sig = JSON.stringify([usage.plan, usage.current_pct, usage.current_reset_text, usage.weekly_pct, usage.weekly_reset_text]);
    const prev = cfg.lastSent && cfg.lastSent[email];
    const now = Date.now();
    if (!force && prev && prev.sig === sig && (now - prev.ts) < DEDUPE_MS) {
      return true;
    }

    runningSync = true;
    try {
      const res = await postGas(cfg.apiUrl, {
        action: 'pwa_update_quota',
        key: cfg.key,
        email: email,
        source: 'mobile_userscript',
        ...usage,
      });
      if (res && res.ok && !res.ignored) {
        const nextSent = { ...(cfg.lastSent || {}), [email]: { sig, ts: now } };
        GM_setValue('haran_last_sent', nextSent);
        showMiniToast(`✓ 하란 동기화 (${email.split('@')[0]} · 현재 ${usage.current_pct ?? '-'}% / 주간 ${usage.weekly_pct ?? '-'}%)`);
      }
    } catch (_) {
    } finally {
      runningSync = false;
    }
    return true;
  }

  function startWatcher() {
    const startTs = Date.now();
    const timer = setInterval(async () => {
      const done = await attemptScrapeAndSync(false);
      if (done || Date.now() - startTs > MAX_WAIT_MS) {
        clearInterval(timer);
      }
    }, POLL_MS);
  }

  startWatcher();
})();
