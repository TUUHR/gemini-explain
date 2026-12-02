// הממשק בתוך ג'ימייל: כפתור צף ליד טקסט מסומן, וחלונית הסבר עם אפשרות לשאול עוד.
(() => {
  if (window.top !== window.self || window.__gmExplain) return;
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
