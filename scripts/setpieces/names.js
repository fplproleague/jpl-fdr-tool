// Namen uit verschillende bronnen aan elkaar koppelen. De sheet en de Verwachte XI's gebruiken korte namen
// ("Tresoldi", "Van Brederode", "Boukamir A."), API-Football initialen ("N. Tresoldi") en FotMob volledige
// namen met accenten ("Félix Lemaréchal", "Brecht Dejaeghere"). Puur, getest in rules.test.js.

export function normalizeName(value) {
  return String(value ?? '')
    .replace(/[łŁ]/g, 'l').replace(/[øØ]/g, 'o').replace(/[đĐ]/g, 'd').replace(/ß/g, 'ss').replace(/ı/g, 'i')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\?/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

// Woorden zonder losse initialen: "n tresoldi" -> ["tresoldi"], "boukamir a" -> ["boukamir"].
function tokens(value) {
  const words = normalizeName(value).split(' ').filter(Boolean);
  const long = words.filter(w => w.length > 1);
  return long.length ? long : words;
}

function levenshtein(a, b) {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return row[b.length];
}

// Zijn dit dezelfde speler? Een korte naam past als zijn woorden achteraan in de lange naam staan
// ("van brederode" in "myron van brederode"), of als alle woorden overeenkomen. Kleine spelfouten in een
// achternaam van minstens 6 letters mogen (Dejaegere/Dejaeghere), kortere namen moeten exact zijn.
export function sameName(a, b) {
  const ta = tokens(a);
  const tb = tokens(b);
  if (!ta.length || !tb.length) return false;
  const [short, long] = ta.length <= tb.length ? [ta, tb] : [tb, ta];
  const tail = long.slice(long.length - short.length);
  if (short.every((w, i) => w === tail[i])) return true;
  if (short.join(' ') === long.join(' ')) return true;
  if (short.length === 1) {
    const s = short[0];
    if (long.includes(s) && s.length >= 4) return true;
    const last = long[long.length - 1];
    if (s.length >= 6 && last.length >= 6 && levenshtein(s, last) <= 1) return true;
    if (s.length >= 8 && long.join('').includes(s)) return true; // "vandenkeybus"-achtige schrijfwijzen
  }
  return false;
}

export function findName(list, name) {
  return list.find(candidate => sameName(candidate, name)) ?? null;
}

// Een volledige naam omzetten naar de korte vorm van de sheet: de naam uit de Verwachte XI of de sheet als
// die er is, anders de achternaam ("Doğucan Haspolat" -> "Haspolat", "Myron van Brederode" -> "van Brederode").
const PARTICLES = new Set(['van', 'de', 'den', 'der', 'du', 'da', 'di', 'le', 'la', 'el', 'dos', 'ter', 'ten']);
export function shortName(fullName, knownShortNames = []) {
  const known = findName(knownShortNames, fullName);
  if (known) return known;
  const words = String(fullName ?? '').trim().split(/\s+/);
  if (words.length <= 1) return words[0] ?? '';
  let start = words.length - 1;
  while (start > 1 && PARTICLES.has(normalizeName(words[start - 1]))) start--;
  return words.slice(start).join(' ');
}

// "Seys / Lemarechal ?" -> { names: ['Seys', 'Lemarechal'], uncertain: true }
export function parseCell(value) {
  const text = String(value ?? '').trim();
  return {
    names: text.split('/').map(s => s.replace(/\?/g, '').trim()).filter(Boolean),
    uncertain: text.includes('?'),
  };
}

export function formatCell(names, uncertain = false) {
  if (!names.length) return '';
  return names.join(' / ') + (uncertain ? ' ?' : '');
}
