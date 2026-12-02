// ==UserScript==
// @name         הסבר ✦ Gemini
// @namespace    https://github.com/TUUHR/gemini-explain
// @version      1.3
// @description  מסמנים קטע בכל אתר ו-Gemini מסביר אותו בעברית פשוטה.
// @match        *://*/*
// @noframes
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @connect      generativelanguage.googleapis.com
// @homepageURL  https://github.com/TUUHR/gemini-explain
// @downloadURL  https://github.com/TUUHR/gemini-explain/raw/main/gemini-explain.user.js
// @updateURL    https://github.com/TUUHR/gemini-explain/raw/main/gemini-explain.user.js
// ==/UserScript==
// נבנה אוטומטית מקבצי התוסף ע"י build_userscript.py — לא לערוך כאן.

(() => {
'use strict';
// ---- תחליף ל-chrome.* של התוסף: הגדרות ב-GM_getValue, רשת ב-GM_xmlhttpRequest ----
const store = {
  get: async keys => { const o = {}; for (const k of [].concat(keys)) { const v = GM_getValue(k); if (v !== undefined) o[k] = v; } return o; },
  set: async obj => { for (const k in obj) GM_setValue(k, obj[k]); },
};
function gmFetch(url, init) {
  return new Promise((resolve, reject) => {
    const req = GM_xmlhttpRequest({
      url, method: init.method || 'GET', headers: init.headers, data: init.body, timeout: 25000,
      onload: r => resolve({ status: r.status, text: async () => r.responseText }),
      onerror: () => reject(new Error('net')), ontimeout: () => reject(new Error('timeout')),
    });
    if (init.signal) init.signal.addEventListener('abort', () => { try { req.abort(); } catch (e) {} });
  });
}
const chrome = { storage: { local: store }, runtime: {} };
// כל הפניות ל-Gemini יוצאות מכאן (לא מהדף), כך שהמפתח לא נחשף לג'ימייל.

const MODELS = ['gemini-3.5-flash-lite', 'gemini-flash-lite-latest', 'gemini-3.6-flash', 'gemini-3.5-flash'];
const API = 'https://generativelanguage.googleapis.com/v1beta/models/';
const STYLES = {
  short: 'בקצרה, עד 4 משפטים.',
  normal: 'בקצרה, עד 6 משפטים.',
  long: 'בהרחבה, עם דוגמה אחת אם עוזר.',
};

async function getKey() {
  const { apiKey } = await chrome.storage.local.get('apiKey');
  return apiKey || '';
}

async function post(model, key, body) {
  let r;
  try {
    const ac = new AbortController(); const tm = setTimeout(() => ac.abort(), 25000);
    r = await gmFetch(API + model + ':generateContent', {
      method: 'POST', signal: ac.signal,
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify(body),
    });
    clearTimeout(tm);
  } catch (e) { throw new Error('אין חיבור לאינטרנט או ש-Gemini לא ענה בזמן.'); }
  const t = await r.text();
  if (r.status === 418 || /NetFree/i.test(t)) throw new Error('נחסם ע"י נטפרי.');
  if (r.status === 400 && /API key/i.test(t)) throw new Error('המפתח לא תקין. פתח את תפריט Tampermonkey ← "✦ הגדרות הסבר" ותקן אותו.');
  if (r.status !== 200) throw new Error('שגיאה ' + r.status);
  return JSON.parse(t);
}

// חמשת סוגי המסביר המובנים (אותה רשימה מוצגת בהגדרות — options.js)
const PERSONAS = {
  simple: 'אתה מסביר לאדם שאינו מומחה. ענה בעברית פשוטה וברורה, בלי מונחים מקצועיים בלי הסבר.',
  child: 'אתה מסביר כמו לילד בן 10: מילים קלות מאוד, משפטים קצרים, ודימוי מהחיים היומיומיים.',
  teacher: 'אתה מורה סבלני ומעמיק: תן קודם רקע קצר, אחר כך את ההסבר עצמו, ובסוף דוגמה אחת שממחישה.',
  brief: 'ענה במשפט אחד או שניים בלבד: מה העיקר בקטע, בלי הקדמות.',
  words: 'אתה מסביר מילים: עבור על המילים והמונחים הקשים בקטע, כל אחד בשורה עם פירוש קצר, ובסוף משפט אחד על משמעות הקטע כולו.',
};

async function ask({ text, title, question, history }) {
  const key = await getKey();
  if (!key) throw new Error('חסר מפתח Gemini. פתח את תפריט Tampermonkey ← "✦ הגדרות הסבר" והדבק מפתח.');
  const { style, persona, customPrompt } = await chrome.storage.local.get(['style', 'persona', 'customPrompt']);
  const base = persona === 'custom' && (customPrompt || '').trim() ? customPrompt.trim() : (PERSONAS[persona] || PERSONAS.simple);
  const sys = base + ' ענה בעברית. ' + (persona === 'brief' ? '' : 'אורך: ' + (STYLES[style] || STYLES.normal)) +
    ' בלי כותרות ובלי סימני עיצוב. אם הטקסט בשפה אחרת — הסבר בעברית מה כתוב ומה הכוונה.' +
    ' אחרי התשובה כתוב שורה עם ### בלבד, ואחריה 3 שאלות המשך קצרות (עד 5 מילים כל אחת), כל אחת בשורה, שהקורא עשוי לשאול על הקטע הזה ועל מה שהסברת.';
  const contents = [{ role: 'user', parts: [{ text: 'כותרת הדף: ' + (title || '').slice(0, 200) + '\n\nהקטע שלא הבנתי:\n' + text.slice(0, 8000) + '\n\nמה הפירוש?' }] }];
  for (const h of history || []) contents.push({ role: h.role, parts: [{ text: h.text }] });
  if (question) contents.push({ role: 'user', parts: [{ text: question }] });
  const body = { systemInstruction: { parts: [{ text: sys }] }, contents };
  let last;
  for (let round = 0; round < 2; round++) {
    for (const m of MODELS) {
      try {
        const d = await post(m, key, body);
        return (d.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('').trim();
      } catch (e) { last = e; if (!/שגיאה (503|429|500|404)/.test(e.message)) throw e; }
    }
    await new Promise(r => setTimeout(r, 1500));
  }
  throw new Error('Gemini עמוס כרגע. נסה שוב בעוד דקה.');
}

chrome.runtime.sendMessage = msg => new Promise(reply => {
  const _l = (msg, _s, reply) => {
  if (msg.type !== 'explain') return;
  ask(msg).then(full => {
    // התשובה, ואחרי ### — שאלות המשך שהמודל הציע על הקטע
    const [a, sug = ''] = full.split(/\s*#{3,}\s*/);
    const suggestions = sug.split('\n').map(x => x.replace(/^[\s\d.\-*•]+/, '').trim()).filter(x => x && x.length < 60).slice(0, 3);
    reply({ answer: a.trim() || 'לא התקבלה תשובה.', suggestions });
  }, e => reply({ error: e.message }));
  return true;
};
  _l(msg, null, reply);
});

// ---- חלון הגדרות (מתפריט Tampermonkey) ----
const KINDS = [
  ['simple', 'פשוט וברור', 'עברית פשוטה, בלי מונחים קשים (ברירת מחדל)'],
  ['child', 'כמו לילד', 'מילים קלות מאוד ודימוי מהחיים'],
  ['teacher', 'מורה מעמיק', 'רקע, הסבר ודוגמה'],
  ['brief', 'בשורה אחת', 'רק העיקר, משפט או שניים'],
  ['words', 'מפרש מילים', 'כל מילה קשה עם פירוש, ואז משמעות הקטע'],
  ['custom', 'הנחיה שלי', 'כותבים בעצמכם איך להסביר'],
];
function openSettings() {
  const h = document.createElement('div');
  h.style.cssText = 'all:initial;position:fixed;inset:0;z-index:2147483647';
  const r = h.attachShadow({ mode: 'open' });
  r.innerHTML = `<style>
  *{box-sizing:border-box;font-family:"Google Sans",Roboto,"Segoe UI",Arial,sans-serif}
  .bk{position:fixed;inset:0;background:#0006;display:flex;align-items:center;justify-content:center}
  .w{width:400px;max-width:94vw;max-height:90vh;overflow:auto;background:#fff;color:#1f1f1f;border-radius:16px;padding:18px;direction:rtl;font-size:14px;line-height:1.55;box-shadow:0 12px 40px #0005}
  h1{font-size:17px;margin:0 0 4px}.star{background:linear-gradient(135deg,#4285f4,#9b72cb,#d96570);-webkit-background-clip:text;background-clip:text;color:transparent}
  label.t{display:block;font-weight:600;margin:14px 0 6px}
  input,select,textarea{width:100%;border:1px solid #c4c7c5;border-radius:10px;padding:7px 10px;font-size:14px;font-family:inherit;background:#fff;color:#1f1f1f}
  textarea{min-height:80px;resize:vertical;display:none;margin-top:6px}
  .card{display:flex;gap:10px;align-items:flex-start;border:1px solid #dadce0;border-radius:12px;padding:7px 10px;margin-bottom:6px;cursor:pointer}
  .card:has(input:checked){border-color:#a8c7fa;background:#eef3fd}
  .card input{width:auto;margin-top:4px;accent-color:#1a73e8}.card b{display:block}.card span{color:#5f6368;font-size:12.5px}
  .row{display:flex;gap:8px;margin-top:16px}
  button{flex:1;border:1px solid #bcd0f5;border-radius:999px;padding:8px;background:#eef3fd;color:#1f3760;font-size:14px;cursor:pointer;font-family:inherit}
  button.x{background:#fff;border-color:#dadce0;color:#444}
  .msg{margin-top:8px;min-height:18px;text-align:center;font-weight:600}
  </style><div class="bk"><div class="w">
  <h1><span class="star">✦</span> הסבר בכל אתר — הגדרות</h1>
  <label class="t">איזה מסביר?</label><div class="cards"></div><textarea placeholder="כתבו כאן איך להסביר..."></textarea>
  <label class="t">אורך ההסבר</label><select><option value="short">קצר</option><option value="normal">רגיל</option><option value="long">מפורט</option></select>
  <label class="t">מפתח Gemini</label><input type="password" placeholder="מפתח חינמי מ-aistudio.google.com/apikey">
  <div class="row"><button class="s">שמור</button><button class="x">סגור</button></div><div class="msg"></div>
  </div></div>`;
  const $ = s => r.querySelector(s), ta = $('textarea'), msg = $('.msg');
  const cur = GM_getValue('persona', 'simple');
  for (const [id, name, desc] of KINDS) {
    const l = document.createElement('label'); l.className = 'card';
    const i = document.createElement('input'); i.type = 'radio'; i.name = 'p'; i.value = id; i.checked = id === cur;
    const d = document.createElement('div'), b = document.createElement('b'), s = document.createElement('span');
    b.textContent = name; s.textContent = desc; d.append(b, s); l.append(i, d); $('.cards').appendChild(l);
    i.onchange = sync;
  }
  function sync() { ta.style.display = r.querySelector('input[name=p]:checked')?.value === 'custom' ? 'block' : 'none'; }
  ta.value = GM_getValue('customPrompt', ''); $('select').value = GM_getValue('style', 'normal'); $('input[type=password]').value = GM_getValue('apiKey', ''); sync();
  const close = () => h.remove();
  $('.x').onclick = close; $('.bk').onclick = e => { if (e.target === $('.bk')) close(); };
  r.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') close(); });
  $('.s').onclick = () => {
    const p = r.querySelector('input[name=p]:checked').value;
    if (p === 'custom' && !ta.value.trim()) { msg.style.color = '#b3261e'; msg.textContent = 'כתבו הנחיה, או בחרו מסביר אחר.'; return; }
    GM_setValue('persona', p); GM_setValue('customPrompt', ta.value.trim()); GM_setValue('style', $('select').value); GM_setValue('apiKey', $('input[type=password]').value.trim());
    msg.style.color = '#146c2e'; msg.textContent = '✓ נשמר';
    setTimeout(close, 700);
  };
  document.documentElement.appendChild(h);
}
GM_registerMenuCommand('✦ הגדרות הסבר', openSettings);

  if (window.__gmExplain) return;
  const host = document.createElement('div');
  host.style.cssText = 'all:initial;position:fixed;top:0;left:0;width:0;height:0;z-index:2147483647';
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>
  *{box-sizing:border-box;font-family:"Google Sans","Google Sans Text",Roboto,"Segoe UI",Arial,sans-serif;margin:0}
  :host{--fabbg:#eef3fd;--fabhov:#e1eafc;--fabline:#bcd0f5;--fabfg:#1f3760;--bg:#fff;--fg:#1f1f1f;--soft:#f0f4f9;--line:#c4c7c5;--muted:#555;--acc:#0b57d0;--accfg:#fff;--q:#d3e3fd;--qfg:#041e49}
  .fab,.panel,.panel *{transition:background-color .4s,color .4s,border-color .4s}
  .fab{position:fixed;display:none;align-items:center;gap:6px;direction:rtl;border:1px solid var(--fabline);border-radius:999px;padding:6px 14px;font-size:14px;font-weight:500;cursor:pointer;background:var(--fabbg);color:var(--fabfg);box-shadow:0 1px 3px #0000001a}
  .fab:hover{background:var(--fabhov);box-shadow:0 2px 6px #00000026}
  .panel{position:fixed;display:none;flex-direction:column;width:420px;max-width:92vw;max-height:72vh;direction:rtl;text-align:right;background:var(--bg);color:var(--fg);border:1px solid var(--line);border-radius:16px;box-shadow:0 12px 40px #0005;font-size:15px;line-height:1.65;overflow:hidden}
  .head{display:flex;align-items:center;gap:8px;padding:10px 14px;background:var(--soft);cursor:move;user-select:none}
  .head b{flex:1;font-size:15px}
  .head button{display:flex;align-items:center;border:0;background:transparent;font-size:17px;cursor:pointer;color:var(--fg);border-radius:8px;padding:2px 7px}
  .head button:hover{background:var(--line)}
  .quote{margin:10px 14px 0;padding:6px 10px;border-right:3px solid var(--acc);background:var(--soft);color:var(--muted);font-size:13px;max-height:66px;overflow:hidden;white-space:pre-wrap;text-align:right;unicode-bidi:plaintext}
  .chat{flex:1;overflow:auto;padding:10px 14px;display:flex;flex-direction:column;gap:10px}
  .a{white-space:pre-wrap;direction:rtl}.q{white-space:pre-wrap;unicode-bidi:plaintext}
  .q{align-self:flex-start;background:var(--q);color:var(--qfg);border-radius:12px;padding:5px 11px;font-size:14px;max-width:85%}
  .err{color:#d93025}
  /* ---- בסגנון Gemini: כוכב מסתובב, פסים זוהרים ומסגרת צבעונית בזמן חשיבה ---- */
  .wait{display:flex;flex-direction:column;gap:9px;padding:2px 0 6px}
  .think{display:flex;align-items:center;gap:8px;font-size:14px}
  .star{font-size:20px;line-height:1;background:linear-gradient(135deg,#4285f4,#9b72cb,#d96570);-webkit-background-clip:text;background-clip:text;color:transparent;animation:spin 1.6s cubic-bezier(.6,0,.4,1) infinite}
  .tt{background:linear-gradient(90deg,var(--muted) 0%,var(--muted) 40%,var(--acc) 50%,var(--muted) 60%,var(--muted) 100%);background-size:250% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:sh 1.8s linear infinite}
  .wait i{display:block;height:11px;border-radius:6px;background:linear-gradient(90deg,#4285f433,#9b72cb88,#d9657066,#4285f433);background-size:300% 100%;animation:sh 1.6s linear infinite}
  .wait i:nth-of-type(2){width:88%;animation-delay:.15s}.wait i:nth-of-type(3){width:62%;animation-delay:.3s}
  @keyframes sh{from{background-position:100% 0}to{background-position:-100% 0}}
  @keyframes spin{0%{transform:rotate(0) scale(1)}50%{transform:rotate(180deg) scale(.8)}100%{transform:rotate(360deg) scale(1)}}
  .panel::before{content:'';position:absolute;inset:0;border-radius:16px;padding:2px;background:linear-gradient(90deg,#4285f4,#9b72cb,#d96570,#f4b400,#4285f4,#9b72cb);background-size:300% 100%;-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;opacity:0;transition:opacity .4s;pointer-events:none;animation:sh 2.5s linear infinite}
  .panel.busy::before{opacity:1}
  .a:not(.wait):not(.err){animation:in .35s ease-out}
  @keyframes in{from{opacity:0;transform:translateY(6px)}}
  .logo{font-size:17px;background:linear-gradient(135deg,#4285f4,#9b72cb,#d96570);-webkit-background-clip:text;background-clip:text;color:transparent}
  @keyframes d{0%{content:''}33%{content:'.'}66%{content:'..'}100%{content:'...'}}
  .tools{display:flex;gap:6px;padding:0 14px 8px;flex-wrap:wrap}
  .tools button{border:1px solid var(--line);background:var(--bg);border-radius:14px;padding:3px 11px;font-size:13px;cursor:pointer;color:var(--fg)}
  .tools button:hover{background:var(--soft)}
  form{display:flex;gap:6px;padding:10px 14px;border-top:1px solid var(--line)}
  input{flex:1;border:1px solid var(--line);border-radius:18px;padding:7px 12px;font-size:14px;direction:rtl;outline:none;background:var(--bg);color:var(--fg)}
  input:focus{border-color:var(--acc)}
  form button{border:0;border-radius:18px;padding:7px 14px;background:var(--acc);color:var(--accfg);font-size:14px;cursor:pointer}
  form button:disabled{opacity:.5;cursor:default}
  </style>
  <button class="fab"><span class="logo">✦</span> הסבר לי</button>
  <div class="panel">
    <div class="head"><span class="logo">✦</span><b>הסבר</b><button class="copy" title="העתק את ההסבר"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linejoin="round"><path d="M5 8v11a2 2 0 0 0 2 2h9" stroke="currentColor"/><rect x="9" y="3" width="11" height="13" rx="2" stroke="#1a73e8"/></svg></button><button class="close" title="סגור (Esc)">✕</button></div>
    <div class="quote"></div>
    <div class="chat"></div>
    <div class="tools"><button data-q="תסביר יותר בפשטות, כמו לילד.">יותר פשוט</button><button data-q="תרחיב קצת, עם דוגמה.">יותר מפורט</button><button data-q="תתרגם את הקטע לעברית, מילה במילה ככל האפשר.">תרגם</button><button data-q="מה אני צריך לעשות בעקבות זה, אם בכלל?">מה עליי לעשות?</button></div>
    <form><input placeholder="שאלה נוספת על הקטע..."><button>שאל</button></form>
  </div>`;
  const $ = s => root.querySelector(s);
  const fab = $('.fab'), panel = $('.panel'), chat = $('.chat'), quote = $('.quote'), form = $('form'), input = $('input'), sendBtn = $('form button');
  const mount = () => { if (!host.isConnected) document.documentElement.appendChild(host); };
  let sel = '', title = '', history = [], busy = false, pos = { x: 0, y: 0 };

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(v, hi));

  // ---- זיקית: לוקחים את הצבעים מהאתר עצמו ----
  const parse = c => { const m = (c || '').match(/[\d.]+/g); return m && m.length >= 3 && (m[3] === undefined || +m[3] > 0.5) ? m.slice(0, 3).map(Number) : null; };
  const hex = a => '#' + a.map(v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
  const lum = ([r, g, b]) => (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const sat = ([r, g, b]) => (Math.max(r, g, b) - Math.min(r, g, b)) / 255;
  function bgAt(x, y) {
    for (let el = document.elementFromPoint(x, y); el && el !== host; el = el.parentElement) {
      const c = parse(getComputedStyle(el).backgroundColor); if (c) return c;
    }
    return parse(getComputedStyle(document.body || document.documentElement).backgroundColor) || [255, 255, 255];
  }
  function accent(bg) {
    const meta = parse(document.querySelector('meta[name=theme-color]')?.content?.replace(/^#(..)(..)(..)$/, (_, r, g, b) => `rgb(${parseInt(r, 16)},${parseInt(g, 16)},${parseInt(b, 16)})`));
    // כפתור "אימייל חדש" / כפתורים בולטים ואז קישורים — הצבע הכי "צבעוני" שנמצא
    const cands = [meta];
    document.querySelectorAll('.T-I-KE, .T-I-atl, [role=button], button, a[href]').forEach((el, i) => {
      if (i > 150) return; const s = getComputedStyle(el); cands.push(parse(s.backgroundColor), parse(s.color));
    });
    const good = cands.filter(c => c && sat(c) > 0.25 && Math.abs(lum(c) - lum(bg)) > 0.2);
    return good.sort((a, b) => sat(b) - sat(a))[0] || (lum(bg) > 0.5 ? [11, 87, 208] : [168, 199, 250]);
  }
  let lastTheme = '';
  function camouflage(x = innerWidth / 2, y = innerHeight / 2) {
    const bg = bgAt(x, y), dark = lum(bg) < 0.5, fg = dark ? [232, 234, 237] : [31, 31, 31], acc = accent(bg);
    const v = {
      '--bg': hex(bg), '--fg': hex(fg), '--soft': hex(mix(bg, fg, 0.07)), '--line': hex(mix(bg, fg, 0.22)),
      '--muted': hex(mix(bg, fg, 0.65)), '--acc': hex(acc), '--accfg': lum(acc) > 0.6 ? '#1f1f1f' : '#fff',
      '--q': hex(mix(bg, acc, 0.22)), '--qfg': hex(fg),
      '--fabbg': hex(mix(bg, [66, 133, 244], dark ? 0.16 : 0.07)), '--fabhov': hex(mix(bg, [66, 133, 244], dark ? 0.24 : 0.13)),
      '--fabline': hex(mix(bg, [66, 133, 244], dark ? 0.4 : 0.28)), '--fabfg': dark ? '#d3e3fd' : '#1f3760',
    };
    const key = JSON.stringify(v); if (key === lastTheme) return; lastTheme = key;
    for (const k in v) host.style.setProperty(k, v[k]);
  }
  // האתר החליף ערכת נושא (כהה/בהיר/רקע) — מתעדכנים לבד, גם כשהחלונית פתוחה
  let camT = 0; new MutationObserver(() => { if (camT || panel.style.display !== 'flex') return; camT = setTimeout(() => { camT = 0; camouflage(panel.offsetLeft - 5, panel.offsetTop + 20); }, 500); })
    .observe(document.documentElement, { attributes: true, subtree: true, attributeFilter: ['class', 'style', 'data-theme'] });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => camouflage());
  function selectionInfo() {
    const s = getSelection(); const t = s ? s.toString().trim() : '';
    if (t.length < 2 || !s.rangeCount) return null;
    if (s.anchorNode && (s.anchorNode.parentElement?.closest('input,textarea,[contenteditable=true]') )) return null; // לא בזמן כתיבה
    return { t, r: s.getRangeAt(0).getBoundingClientRect() };
  }
  function subject() {
    const h = location.host === 'mail.google.com' && document.querySelector('h2.hP'); return (h && h.textContent) || document.title;
  }

  document.addEventListener('mouseup', e => {
    if (e.composedPath().includes(host)) return;
    setTimeout(() => {
      const i = selectionInfo();
      if (!i) { fab.style.display = 'none'; return; }
      sel = i.t; mount(); camouflage(e.clientX, e.clientY);
      pos = { x: e.clientX, y: e.clientY };
      fab.style.top = clamp(i.r.bottom + 8, 4, innerHeight - 44) + 'px';
      fab.style.left = clamp(e.clientX - 50, 4, innerWidth - 130) + 'px';
      fab.style.display = 'flex';
    }, 10);
  });
  document.addEventListener('mousedown', e => { if (!e.composedPath().includes(host)) fab.style.display = 'none'; });
  addEventListener('scroll', () => { fab.style.display = 'none'; }, true);

  function add(cls, text) { const d = document.createElement('div'); d.className = cls; d.textContent = text; chat.appendChild(d); chat.scrollTop = chat.scrollHeight; return d; }

  async function send(question) {
    if (busy) return;
    busy = true; sendBtn.disabled = true;
    if (question) add('q', question);
    const w = add('a wait', '');
    w.innerHTML = '<div class="think"><span class="star">✦</span><span class="tt">חושב…</span></div><i></i><i></i><i></i>';
    panel.classList.add('busy');
    try {
      const res = await chrome.runtime.sendMessage({ type: 'explain', text: sel, title, question, history });
      if (res?.error) throw new Error(res.error);
      w.className = 'a'; w.textContent = res.answer;
      showChips(res.suggestions);
      if (question) history.push({ role: 'user', text: question });
      history.push({ role: 'model', text: res.answer });
    } catch (e) {
      w.className = 'a err';
      w.textContent = '⚠ ' + (/context invalidated/i.test(e.message) ? 'התוסף עודכן — רענן את הדף (F5).' : e.message);
    }
    chat.scrollTop = chat.scrollHeight;
    panel.classList.remove('busy');
    busy = false; sendBtn.disabled = false;
  }

  function open() {
    fab.style.display = 'none';
    title = subject(); history = []; chat.textContent = ''; quote.textContent = sel;
    mount(); camouflage(pos.x, pos.y); panel.style.display = 'flex';
    panel.style.top = clamp(pos.y + 20, 8, innerHeight - 420) + 'px';
    panel.style.left = clamp(pos.x - 210, 8, innerWidth - 430) + 'px';
    tools.textContent = ''; send('');
  }
  fab.onclick = open;
  $('.close').onclick = () => { panel.style.display = 'none'; };
  $('.copy').onclick = () => { const a = [...chat.querySelectorAll('.a:not(.err)')].map(x => x.textContent).join('\n\n'); if (a) navigator.clipboard.writeText(a).then(() => { const b = $('.copy'), h = b.innerHTML; b.textContent = '✓'; setTimeout(() => (b.innerHTML = h), 1200); }); };
  // כפתורי ההמשך: שאלות ש-Gemini הציע על הקטע הזה + "תרגם" קבוע
  const tools = $('.tools');
  function showChips(list) {
    const qs = (list && list.length ? list : ['תסביר יותר בפשטות', 'תן דוגמה']).concat('תרגם');
    tools.textContent = '';
    for (const q of qs) { const b = document.createElement('button'); b.textContent = q; b.onclick = () => send(q === 'תרגם' ? 'תתרגם את הקטע לעברית, מילה במילה ככל האפשר.' : q); tools.appendChild(b); }
  }
  form.onsubmit = e => { e.preventDefault(); const q = input.value.trim(); if (q) { input.value = ''; send(q); } };
  // שלא יגיעו קיצורי המקלדת של ג'ימייל בזמן הקלדה בחלונית
  ['keydown', 'keypress', 'keyup'].forEach(t => panel.addEventListener(t, e => { e.stopPropagation(); if (e.key === 'Escape') panel.style.display = 'none'; }));

  // גרירת החלונית מהכותרת
  $('.head').addEventListener('mousedown', e => {
    if (e.target.closest('button')) return;
    const sx = e.clientX - panel.offsetLeft, sy = e.clientY - panel.offsetTop;
    const mv = m => { panel.style.left = clamp(m.clientX - sx, 0, innerWidth - 100) + 'px'; panel.style.top = clamp(m.clientY - sy, 0, innerHeight - 50) + 'px'; };
    const up = () => { removeEventListener('mousemove', mv, true); removeEventListener('mouseup', up, true); };
    addEventListener('mousemove', mv, true); addEventListener('mouseup', up, true);
  });

  // Alt+Shift+E = הסבר מהיר לטקסט המסומן
  document.addEventListener('keydown', e => {
    if (e.altKey && e.shiftKey && e.code === 'KeyE') {
      const i = selectionInfo(); if (!i) return;
      e.preventDefault(); sel = i.t; pos = { x: i.r.left + 210, y: i.r.bottom }; open();
    }
  }, true);
  window.__gmExplain = { open, setSel: (t, x = 300, y = 200) => { sel = t; pos = { x, y }; } }; // לבדיקה

})();
