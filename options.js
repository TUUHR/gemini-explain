const $ = id => document.getElementById(id);
// התוויות כאן; ההנחיות עצמן ב-background.js (PERSONAS)
const KINDS = [
  ['simple', 'פשוט וברור', 'עברית פשוטה, בלי מונחים קשים (ברירת מחדל)'],
  ['child', 'כמו לילד', 'מילים קלות מאוד ודימוי מהחיים'],
  ['teacher', 'מורה מעמיק', 'רקע, הסבר ודוגמה'],
  ['brief', 'בשורה אחת', 'רק העיקר, משפט או שניים'],
  ['words', 'מפרש מילים', 'כל מילה קשה עם פירוש, ואז משמעות הקטע'],
  ['custom', 'הנחיה שלי', 'כותבים בעצמכם איך להסביר'],
];
const cards = $('cards');
for (const [id, name, desc] of KINDS) {
  const l = document.createElement('label'); l.className = 'card';
  const r = document.createElement('input'); r.type = 'radio'; r.name = 'persona'; r.value = id;
  const d = document.createElement('div'); const b = document.createElement('b'); b.textContent = name; const s = document.createElement('span'); s.textContent = desc;
  d.append(b, s); l.append(r, d); cards.appendChild(l);
  r.onchange = sync;
}
function sync() { $('customBox').style.display = document.querySelector('input[name=persona]:checked')?.value === 'custom' ? 'block' : 'none'; }

chrome.storage.local.get(['apiKey', 'style', 'persona', 'customPrompt']).then(({ apiKey, style, persona, customPrompt }) => {
  $('key').value = apiKey || '';
  $('style').value = style || 'normal';
  $('custom').value = customPrompt || '';
  (document.querySelector(`input[name=persona][value=${persona || 'simple'}]`) || document.querySelector('input[name=persona]')).checked = true;
  sync();
  $('keyNote').textContent = apiKey ? 'יש מפתח שמור.' : 'אם ריק — משתמשים במפתח המקומי שהוכן במחשב הזה (אם יש).';
});
$('save').onclick = async () => {
  const persona = document.querySelector('input[name=persona]:checked').value;
  const m = $('msg');
  if (persona === 'custom' && !$('custom').value.trim()) { m.style.color = '#b3261e'; m.textContent = 'כתוב הנחיה, או בחר מסביר אחר.'; return; }
  await chrome.storage.local.set({ apiKey: $('key').value.trim(), style: $('style').value, persona, customPrompt: $('custom').value.trim() });
  m.style.color = '#146c2e'; m.textContent = '✓ נשמר — יחול מההסבר הבא';
};
