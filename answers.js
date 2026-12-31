// Jämför det lagen skriver med rätt titel och artist.

export const withoutParens = title => title.replace(/\(.*?\)/g, ' ').trim();

const normalize = text => String(text).toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
  .replace(/['’]/g, '').replace(/&/g, ' and ')
  .split(/[^\p{L}\p{N}]+/u).filter(w => w && !['and', 'och', 'the'].includes(w)).join('');

function distance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return row[b.length];
}

/** Förslag på rättning: tål småfel i stavningen och att artisten står med. */
export function isRight(answer, title, artist) {
  const given = normalize(answer);
  const by = normalize(artist);
  return [title, withoutParens(title)].map(normalize).some(t => {
    const slack = t.length < 5 ? 0 : t.length < 9 ? 1 : 2;
    return [t, t + by, by + t].some(right => distance(given, right) <= slack);
  });
}

/** Samma låt i Apples katalog? Bortser från tillägg som "(Remastered)" och " - Radio Edit". */
export const sameTitle = (a, b) => {
  const base = title => normalize(withoutParens(String(title).split(' - ')[0]));
  return base(a) === base(b) || normalize(a) === normalize(b);
};

export const sameArtist = (a, b) => normalize(a).includes(normalize(b));

/** Slumpar något som inte är använt. Är allt använt får vad som helst komma igen. */
export function pickUnused(items, used, id) {
  const fresh = items.filter(item => !used.includes(id(item)));
  const pool = fresh.length ? fresh : items;
  return pool[Math.floor(Math.random() * pool.length)];
}
