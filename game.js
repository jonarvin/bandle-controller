// Spelregler för alla spelen: g.kind är 'bandle', 'emoji' eller 'clip'. Rena funktioner utan DOM eller nätverk, så att de går att testa.
//
// En låt = { points: [10, 8, ...], done, pulls: { [nivåindex]: { team, points, answer, result } } }
// done betyder att nivåerna är spelade och att svaren visas och rättas.
// answer är null tills laget svarat, och '' om laget inte lämnade något svar.
//
// I de andra spelen har låten också kind, title och artist, och rättas automatiskt.
//   'emoji': emojis och hint. Bara en nivå, och alla lag svarar, så pulls har lagets id
//            som nyckel i stället för nivån.
//   'clip':  id, seconds (hur mycket som hörs på varje nivå), start, preview, artwork, link och source.
//            Lagen drar precis som i Bandle.
//
// result är null (inte rättat), 'right' eller 'wrong'. Poängen räknas alltid
// fram ur dragen, så en ändrad rättning slår igenom direkt.

import { isRight } from './answers.js';

export const DEFAULT_POINTS = [10, 8, 6, 4, 2];
export const DEFAULT_EMOJI_POINTS = 2;
export const DEFAULT_SECONDS = [0.5, 1, 2, 5, 10];
const CLIP_START = 5; // hoppa över inledningen, som ofta tonas in
export const PREVIEW_LENGTH = 30;
export const COLORS = ['#ffcf33', '#5cc8ff', '#ff8fb1', '#8ee07a', '#ff9d4d', '#c3a6ff', '#4fe0c5', '#f3f3f3'];
const CODE_LETTERS = 'BCDFGHJKLMNPRSTVWXZ';
const NAME_MAX = 24;
export const ANSWER_MAX = 80;

export const randomId = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, '0')).join('');

export const randomCode = () =>
  Array.from(crypto.getRandomValues(new Uint32Array(4)), n => CODE_LETTERS[n % CODE_LETTERS.length]).join('');

const clean = (text, max) => String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
export const cleanName = name => clean(name, NAME_MAX);

const sameName = (a, b) => a.toLocaleLowerCase('sv') === b.toLocaleLowerCase('sv');

const newSong = points => ({ points: [...points], done: false, pulls: {} });
/** Sidan har egna frågor med facit, till skillnad från Bandle. */
export const isQuiz = song => Boolean(song.kind);
/** Alla lag svarar, i stället för att ett lag drar per nivå. */
export const isOpen = song => song.kind === 'emoji';
export const questionId = song => song.id ?? song.emojis;

/** Utom i Bandle är första låten tom tills startEmoji eller startClip byter ut den. */
export function newGame(kind, code = randomCode()) {
  return {
    kind,
    code,
    rev: 1,
    points: [...DEFAULT_POINTS],
    emojiPoints: DEFAULT_EMOJI_POINTS,
    seconds: [...DEFAULT_SECONDS],
    oncePerSong: true,
    teams: [],
    songs: [newSong(DEFAULT_POINTS)],
    song: 0,
    level: 0,
  };
}

export const currentSong = g => g.songs[g.song];
export const currentPull = g => currentSong(g).pulls[g.level] ?? null;
export const awaitingAnswer = g => currentPull(g)?.answer === null;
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

const hasPulled = (song, teamId) => Object.values(song.pulls).some(p => p.team === teamId);

/** Varför laget inte får dra just nu: 'done', 'waiting', 'open', 'taken', 'used', 'unknown' eller null om det får dra. */
export function blockedReason(g, teamId) {
  if (!teamById(g, teamId)) return 'unknown';
  if (currentSong(g).done) return 'done';
  if (g.kind !== 'bandle' && !isQuiz(currentSong(g))) return 'waiting'; // ingen fråga ännu
  if (isOpen(currentSong(g))) return 'open';
  if (currentPull(g)) return 'taken';
  if (g.oncePerSong && hasPulled(currentSong(g), teamId)) return 'used';
  return null;
}

/** Drar åt ett lag. song/level är vad laget såg, så att ett sent tryck inte hamnar på nästa nivå. */
export function pull(g, teamId, song = g.song, level = g.level) {
  if (song !== g.song || level !== g.level || blockedReason(g, teamId)) return false;
  currentSong(g).pulls[level] = { team: teamId, points: currentSong(g).points[level], answer: null, result: null };
  return true;
}

/** Lämnar lagets svar. Det går inte att ändra, annars kunde man vänta in fler instrument. */
export function answer(g, teamId, song, level, text) {
  if (!Number.isInteger(song) || !Number.isInteger(level)) return false;
  if (g.songs[song] && isOpen(g.songs[song])) return false;
  const p = g.songs[song]?.pulls[level];
  if (!p || p.team !== teamId || p.answer !== null) return false;
  p.answer = clean(text, ANSWER_MAX);
  return true;
}

/** Svar när alla får svara. id är frågan laget såg, så att ett sent svar inte hamnar på nästa. */
export function answerOpen(g, teamId, id, text) {
  const song = currentSong(g);
  text = clean(text, ANSWER_MAX);
  if (!isOpen(song) || song.done || questionId(song) !== id || !text || !teamById(g, teamId) || hasPulled(song, teamId)) return false;
  song.pulls[teamId] = { team: teamId, points: song.points[g.level], answer: text, result: null };
  return true;
}

export const allAnswered = g => g.teams.length > 0 && g.teams.every(t => hasPulled(currentSong(g), t.id));
export const isUntouched = song => !song.done && !Object.keys(song.pulls).length;

/** Startar en ny låt eller fråga, eller byter ut den sista om ingen hunnit göra något i den. */
function startRound(g, round) {
  const last = g.songs.at(-1);
  if (isUntouched(last)) g.songs.pop();
  else if (!last.done || !allJudged(last)) return false;
  g.songs.push(round);
  g.song = g.songs.length - 1;
  g.level = 0;
  return true;
}

export const startBandle = g => startRound(g, newSong(g.points));
export const startEmoji = (g, { emojis, hint, title, artist }) =>
  startRound(g, { ...newSong([g.emojiPoints]), kind: 'emoji', emojis, hint, title, artist });

export const startClip = (g, { title, artist, preview, artwork, link, source }) =>
  startRound(g, { ...newSong(g.points), kind: 'clip', id: randomId(), seconds: [...g.seconds], start: CLIP_START, title, artist, preview, artwork, link, source });

/** Låten kan rättas efter sista nivån, eller tidigare om inget lag har något drag kvar. */
export function canFinish(g) {
  const song = currentSong(g);
  if (song.done || awaitingAnswer(g)) return false;
  if (isOpen(song)) return true;
  const allPulled = g.oncePerSong && g.teams.length > 0 && g.teams.every(t => hasPulled(song, t.id));
  return allPulled || g.level === song.points.length - 1;
}

export function finishSong(g) {
  if (!canFinish(g)) return;
  closeSong(currentSong(g));
}

function closeSong(song) {
  song.done = true;
  for (const p of Object.values(song.pulls)) {
    if (isQuiz(song)) p.result = isRight(p.answer, song.title, song.artist) ? 'right' : 'wrong';
    else if (!p.answer) p.result = 'wrong';
  }
}

export function reopenSong(g) {
  currentSong(g).done = false;
}

export const allJudged = song => Object.values(song.pulls).every(p => p.result);

/** Läget som skickas till mobilerna, utan svaren i låtar som inte är färdiga. */
export function publicView(g) {
  const hide = p => ({ ...p, answer: p.answer === null ? null : '' });
  const secret = { title: undefined, artist: undefined, preview: undefined, artwork: undefined, link: undefined };
  return {
    ...g,
    songs: g.songs.map(s => s.done ? s
      : { ...s, ...secret, pulls: Object.fromEntries(Object.entries(s.pulls).map(([level, p]) => [level, hide(p)])) }),
  };
}

/** Lagar sparade spel från äldre versioner, där lagen inte skrev svar, där emojifrågor låg i
 * Bandle-spelet eller där alla fick svara samtidigt i Snutten. */
export function upgrade(g) {
  g.emojiPoints ??= DEFAULT_EMOJI_POINTS;
  g.seconds ??= [...DEFAULT_SECONDS];
  if (!g.kind) {
    g.kind = 'bandle';
    if (g.songs.some(s => isQuiz(s) && !s.done)) {
      g.songs = [...g.songs.filter(s => !isQuiz(s) || s.done), newSong(g.points)];
      g.song = g.songs.length - 1;
      g.level = 0;
    }
  }
  g.songs.forEach((s, i) => {
    s.done ??= i !== g.song;
    for (const p of Object.values(s.pulls)) if (p.answer === undefined) p.answer = '';
    if (s.kind === 'clip' && !s.done && Object.entries(s.pulls).some(([key, p]) => key === p.team)) closeSong(s);
  });
  return g;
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
  if (awaitingAnswer(g) || level < 0 || level >= currentSong(g).points.length) return;
  if (isQuiz(currentSong(g)) && level < g.level) return; // det man har hört går inte att glömma
  g.level = currentSong(g).level = level;
}

export function gotoSong(g, index) {
  if (awaitingAnswer(g) || index < 0 || index > g.songs.length) return;
  if (index === g.songs.length) g.songs.push(newSong(g.points));
  g.song = index;
  const pulled = Object.keys(currentSong(g).pulls).map(Number);
  g.level = currentSong(g).level ?? (pulled.length && !isQuiz(currentSong(g)) ? Math.max(...pulled) : 0);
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
  if (isQuiz(song) || !isUntouched(song)) return;
  song.points = [...points];
  if (g.song === last) g.level = Math.min(g.level, points.length - 1);
}

/** Tolkar "0,5 1 2" till [0.5, 1, 2]. Tiderna ska bli längre och rymmas i förhandslyssningen. */
export function parseSeconds(text) {
  const parts = String(text).split(/[\s;]+/).map(p => p.replace(/,$/, '').replace(',', '.')).filter(Boolean);
  if (!parts.length || parts.length > 12 || !parts.every(p => /^\d{1,2}(\.\d{1,2})?$/.test(p))) return null;
  const list = parts.map(Number);
  const ok = list[0] > 0 && list.at(-1) <= PREVIEW_LENGTH - CLIP_START && list.every((n, i) => !i || n > list[i - 1]);
  return ok ? list : null;
}

/** Nya nivåer i Snutten gäller från nästa låt. */
export function setClipLevels(g, points, seconds) {
  g.points = [...points];
  g.seconds = [...seconds];
}

export function setEmojiPoints(g, points) {
  g.emojiPoints = points;
  const song = g.songs.at(-1);
  if (isQuiz(song) && isUntouched(song)) song.points = [points];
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
