// Spelregler. Rena funktioner utan DOM eller nätverk, så att de går att testa.
//
// En låt = { points: [10, 8, ...], pulls: { [nivåindex]: { team, points, result } } }
// result är null (inte rättat), 'right' eller 'wrong'. Poängen räknas alltid
// fram ur dragen, så en ändrad rättning slår igenom direkt.

export const DEFAULT_POINTS = [10, 8, 6, 4, 2, 1];
export const COLORS = ['#ffcf33', '#5cc8ff', '#ff8fb1', '#8ee07a', '#ff9d4d', '#c3a6ff', '#4fe0c5', '#f3f3f3'];
const CODE_LETTERS = 'BCDFGHJKLMNPRSTVWXZ';
const NAME_MAX = 24;

export const randomId = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, '0')).join('');

export const randomCode = () =>
  Array.from(crypto.getRandomValues(new Uint32Array(4)), n => CODE_LETTERS[n % CODE_LETTERS.length]).join('');

export const cleanName = name => String(name ?? '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);

const sameName = (a, b) => a.toLocaleLowerCase('sv') === b.toLocaleLowerCase('sv');

const newSong = points => ({ points: [...points], pulls: {} });

export function newGame(code = randomCode()) {
  return {
    code,
    rev: 1,
    points: [...DEFAULT_POINTS],
    oncePerSong: true,
    teams: [],
    songs: [newSong(DEFAULT_POINTS)],
    song: 0,
    level: 0,
  };
}

export const currentSong = g => g.songs[g.song];
export const currentPull = g => currentSong(g).pulls[g.level] ?? null;
export const teamById = (g, id) => g.teams.find(t => t.id === id) ?? null;
export const teamByName = (g, name) => g.teams.find(t => sameName(t.name, cleanName(name))) ?? null;

export function addTeam(g, name, id = randomId()) {
  name = cleanName(name);
  if (!name || teamById(g, id) || teamByName(g, name)) return false;
  const color = COLORS.find(c => !g.teams.some(t => t.color === c)) ?? COLORS[g.teams.length % COLORS.length];
  g.teams.push({ id, name, color, adjust: 0 });
  return true;
}

export function renameTeam(g, id, name) {
  name = cleanName(name);
  const team = teamById(g, id);
  const taken = teamByName(g, name);
  if (!team || !name || (taken && taken !== team)) return false;
  team.name = name;
  return true;
}

export const teamHasPulls = (g, id) => g.songs.some(s => Object.values(s.pulls).some(p => p.team === id));

export function removeTeam(g, id) {
  g.teams = g.teams.filter(t => t.id !== id);
  for (const s of g.songs) {
    for (const [level, p] of Object.entries(s.pulls)) if (p.team === id) delete s.pulls[level];
  }
}

export function adjustScore(g, id, delta) {
  const team = teamById(g, id);
  if (team) team.adjust += delta;
}

/** Varför laget inte får dra just nu: 'taken', 'used', 'unknown' eller null om det får dra. */
export function blockedReason(g, teamId) {
  if (!teamById(g, teamId)) return 'unknown';
  if (currentPull(g)) return 'taken';
  if (g.oncePerSong && Object.values(currentSong(g).pulls).some(p => p.team === teamId)) return 'used';
  return null;
}

/** Drar åt ett lag. song/level är vad laget såg, så att ett sent tryck inte hamnar på nästa nivå. */
export function pull(g, teamId, song = g.song, level = g.level) {
  if (song !== g.song || level !== g.level || blockedReason(g, teamId)) return false;
  currentSong(g).pulls[level] = { team: teamId, points: currentSong(g).points[level], result: null };
  return true;
}

export function undoPull(g, level) {
  delete currentSong(g).pulls[level];
}

/** Rättar ett drag. Samma svar en gång till tar bort rättningen. */
export function judge(g, level, result) {
  const p = currentSong(g).pulls[level];
  if (p) p.result = p.result === result ? null : result;
}

export function gotoLevel(g, level) {
  if (level >= 0 && level < currentSong(g).points.length) g.level = level;
}

export function gotoSong(g, index) {
  if (index < 0 || index > g.songs.length) return;
  if (index === g.songs.length) g.songs.push(newSong(g.points));
  g.song = index;
  const pulled = Object.keys(currentSong(g).pulls).map(Number);
  g.level = pulled.length ? Math.max(...pulled) : 0;
}

/** Tolkar "10, 8, 6" till [10, 8, 6], eller null om det inte går. */
export function parsePoints(text) {
  const parts = String(text).split(/[\s,;]+/).filter(Boolean);
  if (!parts.length || parts.length > 12 || !parts.every(p => /^\d{1,3}$/.test(p))) return null;
  return parts.map(Number);
}

/** Nya poäng gäller genast om ingen dragit i låten, annars från nästa låt. */
export function setPoints(g, points) {
  g.points = [...points];
  const last = g.songs.length - 1;
  const song = g.songs[last];
  if (Object.keys(song.pulls).length) return;
  song.points = [...points];
  if (g.song === last) g.level = Math.min(g.level, points.length - 1);
}

export function score(g, teamId) {
  let sum = teamById(g, teamId)?.adjust ?? 0;
  for (const s of g.songs) {
    for (const p of Object.values(s.pulls)) if (p.team === teamId && p.result === 'right') sum += p.points;
  }
  return sum;
}

/** Lagen i poängordning med delade placeringar (1, 1, 3). */
export function standings(g) {
  const rows = g.teams.map(t => ({ ...t, score: score(g, t.id) })).sort((a, b) => b.score - a.score);
  rows.forEach((r, i) => { r.place = i && rows[i - 1].score === r.score ? rows[i - 1].place : i + 1; });
  return rows;
}

/** Nollställer låtar och poäng men behåller lag, kod och inställningar. */
export function restart(g) {
  g.teams.forEach(t => { t.adjust = 0; });
  g.songs = [newSong(g.points)];
  g.song = 0;
  g.level = 0;
}
