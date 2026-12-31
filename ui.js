// Små hjälpare som spelledarens och lagens vyer delar.
import { currentSong, currentPull, awaitingAnswer, isQuiz, teamById, standings } from './game.js';

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = value => String(value).replace(/[&<>"']/g, c => ESCAPES[c]);
const color = team => (/^#[0-9a-f]{6}$/i.test(team?.color) ? team.color : '#f3f3f3');
export const teamStyle = team => `style="--team:${color(team)}"`;
export const GAMES = { bandle: 'Bandlebromsen', emoji: 'Emojiquiz', clip: 'Snutten' };
export const seconds = n => `${esc(String(n).replace('.', ','))} ${n === 1 ? 'sekund' : 'sekunder'}`;
export const roundName = (g, index) => `${g.kind === 'emoji' ? 'Fråga' : 'Låt'} ${index + 1}`;

/** Klär sidan i spelets färger och namn. */
export function showGame(kind) {
  if (!Object.hasOwn(GAMES, kind) || document.body.dataset.game === kind) return;
  document.body.dataset.game = kind;
  document.title = GAMES[kind];
  document.getElementById('brand').textContent = GAMES[kind];
}

export const points = n => `${esc(n)} poäng`;

/** Byter innehåll bara när det ändrats, och behåller fokus och påbörjad text. */
export function setHTML(el, html) {
  if (el.lastHTML === html) return;
  el.lastHTML = html;
  const active = el.contains(document.activeElement) ? document.activeElement : null;
  const key = active?.dataset.k;
  const typed = [...el.querySelectorAll('input[data-k]')].filter(i => i.value !== i.defaultValue).map(i => [i.dataset.k, i.value]);
  el.innerHTML = html;
  const find = k => el.querySelector(`[data-k="${CSS.escape(k)}"]`);
  for (const [k, value] of typed) if (find(k)) find(k).value = value;
  if (!key) return;
  find(key)?.focus({ preventScroll: true });
}

/** Linjen med en station per nivå. Klickbar hos spelledaren. */
export function trackHTML(g, clickable) {
  const locked = awaitingAnswer(g);
  const song = currentSong(g);
  const stops = song.points.map((p, i) => {
    const pulled = song.pulls[i];
    const team = pulled && teamById(g, pulled.team);
    const mark = pulled?.result === 'right' ? '✓ ' : pulled?.result === 'wrong' ? '✗ ' : '';
    const cls = ['stop', !song.done && i === g.level && 'now', !song.done && i < g.level && 'passed', team && 'pulled', pulled?.result === 'wrong' && 'wrong'];
    const inner = `<span class="dot">${esc(p)}</span><span class="who">${team ? mark + esc(team.name) : song.seconds ? `${esc(String(song.seconds[i]).replace('.', ','))} s` : ''}</span>`;
    const attrs = `class="${cls.filter(Boolean).join(' ')}" ${team ? teamStyle(team) : ''} ${!song.done && i === g.level ? 'aria-current="step"' : ''}`;
    return clickable
      ? `<li><button type="button" ${attrs} ${locked ? 'disabled' : ''} data-do="level" data-level="${i}" data-k="level${i}" aria-label="Gå till nivån för ${points(p)}">${inner}</button></li>`
      : `<li><div ${attrs}>${inner}</div></li>`;
  });
  return `<ol class="track">${stops.join('')}</ol>`;
}

/** Ett lags svar, som det visas när låten rättas. */
export function answerHTML(g, p) {
  return `<div class="answer"><p class="meta"><span class="name">${esc(teamById(g, p.team)?.name ?? '')}</span>, ${points(p.points)}</p>
    <p class="text ${p.answer ? '' : 'none'}">${esc(p.answer || 'Inget svar')}</p></div>`;
}

/** Det lagen ska lista ut: emojis, eller hur mycket av låten som hörs. */
export const promptHTML = (song, level) => song.kind === 'clip'
  ? `<div class="emoji"><p class="heard">${seconds(song.seconds[level])}</p><p>${points(song.points[level])} för rätt svar nu</p></div>`
  : `<div class="emoji"><p class="emojis">${esc(song.emojis)}</p><p>${esc(song.hint)}</p></div>`;

/** Rätt svar, bara när låten rättas. */
export const solutionHTML = song => `<div class="emoji solved">${song.emojis ? `<p class="emojis">${esc(song.emojis)}</p>` : ''}
  <p class="title">${esc(song.title)}</p><p>${esc(song.artist)}</p></div>`;

/** Ställningen, med poängen från frågan som just rättats när alla lag svarar. */
export function standingsHTML(g, mine) {
  const song = currentSong(g);
  const gained = t => (isQuiz(song) && song.done && song.pulls[t.id]?.result === 'right' ? `<span class="gain">+${esc(song.pulls[t.id].points)}</span>` : '');
  const rows = standings(g).map(t => `
    <li class="${t.id === mine ? 'mine' : ''}" ${teamStyle(t)}>
      <span class="place">${t.place}</span><span class="name">${esc(t.name)}</span>${gained(t)}<span class="score">${esc(t.score)}</span>
    </li>`);
  return `<ol class="standings">${rows.join('')}</ol>`;
}

export const pulledTeam = g => teamById(g, currentPull(g)?.team);

export const store = {
  get(key) { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* privat läge */ } },
  remove(key) { try { localStorage.removeItem(key); } catch { /* privat läge */ } },
};

/** Håller skärmen tänd så länge sidan syns, där webbläsaren stödjer det. */
export function keepAwake() {
  const ask = () => { if (document.visibilityState === 'visible') navigator.wakeLock?.request('screen').catch(() => {}); };
  document.addEventListener('visibilitychange', ask);
  document.addEventListener('click', ask, { once: true });
  ask();
}
