// כל הפניות ל-Gemini יוצאות מכאן (לא מהדף), כך שהמפתח לא נחשף לג'ימייל.
try { importScripts('key.js'); } catch (e) {} //קובץ מקומי בלבד (לא לפרסום). אם חסר — המפתח מההגדרות.

const MODELS = ['gemini-3.5-flash-lite', 'gemini-flash-lite-latest', 'gemini-3.6-flash', 'gemini-3.5-flash'];
const API = 'https://generativelanguage.googleapis.com/v1beta/models/';
const STYLES = {
  short: 'בקצרה, עד 4 משפטים.',
  normal: 'בקצרה, עד 6 משפטים.',
  long: 'בהרחבה, עם דוגמה אחת אם עוזר.',
};

async function getKey() {
  const { apiKey } = await chrome.storage.local.get('apiKey');
  return apiKey || self.LOCAL_KEY || '';
}

async function post(model, key, body) {
  let r;
  try {
    const ac = new AbortController(); const tm = setTimeout(() => ac.abort(), 25000);
    r = await fetch(API + model + ':generateContent', {
      method: 'POST', signal: ac.signal,
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify(body),
    });
    clearTimeout(tm);
  } catch (e) { throw new Error('אין חיבור לאינטרנט או ש-Gemini לא ענה בזמן.'); }
  const t = await r.text();
  if (r.status === 418 || /NetFree/i.test(t)) throw new Error('נחסם ע"י נטפרי.');
  if (r.status === 400 && /API key/i.test(t)) throw new Error('המפתח לא תקין. לחץ על סמל התוסף ותקן אותו.');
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
  if (!key) throw new Error('חסר מפתח Gemini. לחץ על סמל התוסף למעלה והדבק מפתח.');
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

chrome.runtime.onMessage.addListener((msg, _s, reply) => {
  if (msg.type !== 'explain') return;
  ask(msg).then(full => {
    // התשובה, ואחרי ### — שאלות המשך שהמודל הציע על הקטע
    const [a, sug = ''] = full.split(/\s*#{3,}\s*/);
    const suggestions = sug.split('\n').map(x => x.replace(/^[\s\d.\-*•]+/, '').trim()).filter(x => x && x.length < 60).slice(0, 3);
    reply({ answer: a.trim() || 'לא התקבלה תשובה.', suggestions });
  }, e => reply({ error: e.message }));
  return true;
});
