# בונה את גרסת Tampermonkey (gemini-explain.user.js) מאותם קבצים של התוסף, כדי שתהיה גרסה אחת של הקוד.
# הרצה: python build_userscript.py   (אחרי כל שינוי ב-content.js / background.js / options.js)
import json, pathlib, re

D = pathlib.Path(__file__).parent
ver = json.loads((D / "manifest.json").read_text(encoding="utf8"))["version"]
bg = (D / "background.js").read_text(encoding="utf8")
ui = (D / "content.js").read_text(encoding="utf8")
opts = (D / "options.js").read_text(encoding="utf8")

# background: בלי key.js ובלי המאזין של התוסף; fetch רגיל → GM_xmlhttpRequest (עוקף חסימות של אתרים)
bg = re.sub(r"^try \{ importScripts.*\n", "", bg, flags=re.M)
bg = bg.replace("self.LOCAL_KEY || ", "")
bg = bg.replace("await fetch(", "await gmFetch(")
bg, listener = bg.split("chrome.runtime.onMessage.addListener", 1)
assert "gmFetch(" in bg and "importScripts" not in bg

# התוויות של סוגי המסביר — מה-options.js של התוסף
kinds = re.search(r"const KINDS = (\[.*?\n\]);", opts, re.S).group(1)

HEADER = f"""// ==UserScript==
// @name         הסבר ✦ Gemini
// @namespace    https://github.com/TUUHR/gemini-explain
// @version      {ver}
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
"""

SHIM = r"""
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
"""

# המאזין המקורי הופך לפונקציה רגילה שהממשק קורא לה
l = listener.strip(); assert l.startswith("((") and l.endswith("});")
handler = "chrome.runtime.sendMessage = msg => new Promise(reply => {\n  const _l = " + l[1:-2] + ";\n  _l(msg, null, reply);\n});\n"

SETTINGS = r"""
// ---- חלון הגדרות (מתפריט Tampermonkey) ----
const KINDS = __KINDS__;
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
""".replace("__KINDS__", kinds)

# הממשק: בלי עטיפת ה-IIFE (כבר בתוך אחת), ובמקום "לחץ על סמל התוסף" — הפניה לתפריט
ui_body = ui.split("(() => {", 1)[1].rsplit("})();", 1)[0]
ui_body = ui_body.replace("if (window.top !== window.self || window.__gmExplain) return;", "if (window.__gmExplain) return;")
bg = bg.replace("לחץ על סמל התוסף למעלה והדבק מפתח", "פתח את תפריט Tampermonkey ← \"✦ הגדרות הסבר\" והדבק מפתח")
bg = bg.replace("לחץ על סמל התוסף ותקן אותו", "פתח את תפריט Tampermonkey ← \"✦ הגדרות הסבר\" ותקן אותו")

out = HEADER + SHIM + bg + handler + SETTINGS + ui_body + "\n})();\n"
(D / "gemini-explain.user.js").write_text(out, encoding="utf8")
print("ok", len(out))
