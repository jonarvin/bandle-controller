// Spelledarens vy. Den här fliken äger spelet: alla drag avgörs här, i den
// ordning de kommer in, och lagens mobiler får en kopia av läget.
import * as G from './game.js';
import { connect } from './net.js';
import { esc, points, setHTML, teamStyle, trackHTML, pulledTeam, store, keepAwake } from './ui.js';
import { brakeSound, unlockSound } from './sound.js';
import { qrcode } from './vendor/qrcode.js';

const KEY = 'bandle-controller.game';
const MAX_TEAMS = 20;
const PHONE_TIMEOUT = 12000;
const TITLE = document.title;

export const savedGame = () => store.get(KEY);

export async function startHost(root) {
  // Två flikar med samma spel skulle ge varsitt svar på vem som drog först.
  if (navigator.locks && !(await holdLock())) {
    root.innerHTML = `<section class="center"><h1>Spelet är redan öppet</h1>
      <p>Du styr det i en annan flik. Stäng den och ladda om om du vill fortsätta här.</p></section>`;
    return;
  }

  let g = savedGame() ?? G.newGame();
  let editing = false;
  let muted = store.get('bandle-controller.muted') === true;
  const phones = new Map(); // lagets id -> när en mobil senast hördes
  const seenPulls = new Set();

  const link = `${location.origin}${location.pathname}#spel=${g.code}`;
  root.innerHTML = `
    <div class="host">
      <section class="stage panel" id="stage" aria-live="polite"></section>
      <section class="teams">
        <div class="head"><h2>Lag</h2><span id="teamTools"></span></div>
        <div id="teamList"></div>
        <form id="addTeam" class="inline">
          <input name="name" maxlength="24" placeholder="Lagets namn" aria-label="Lagets namn" autocomplete="off" required>
          <button class="btn">Lägg till lag</button>
        </form>
        <p class="error" id="teamError" role="alert"></p>
      </section>
      <aside class="side">
      <section class="join panel">
        <h2>Anslut mobiler</h2>
        <div class="qr" role="img" aria-label="QR-kod till spelet">${qrSVG(link)}</div>
        <p>Skanna, eller öppna sidan och skriv koden</p>
        <p class="code">${esc(g.code)}</p>
        <p id="net" class="net" role="status"></p>
      </section>
      <details class="settings panel">
        <summary>Inställningar</summary>
        <form id="points">
          <label for="pointsInput">Poäng per nivå</label>
          <div class="inline"><input id="pointsInput" name="points" inputmode="text" autocomplete="off" value="${esc(g.points.join(', '))}"><button class="btn">Spara</button></div>
          <p class="hint" id="pointsHint">En siffra per nivå. Har någon redan dragit gäller ändringen från nästa låt.</p>
        </form>
        <label class="check"><input type="checkbox" id="once" ${g.oncePerSong ? 'checked' : ''}> Varje lag får bara dra en gång per låt</label>
        <label class="check"><input type="checkbox" id="sound" ${muted ? '' : 'checked'}> Spela tågljud när någon drar</label>
        <div class="row"><button type="button" class="btn" data-do="restart">Nollställ poängen</button><button type="button" class="btn" data-do="end">Avsluta spelet</button></div>
      </details>
      </aside>
    </div>`;
  const $ = id => root.querySelector('#' + id);

  const net = connect(g.code, 'host', { onMessage: receive, onStatus: renderNet });
  const broadcast = () => net.send({ t: 'state', g });

  function changed() {
    g.rev++;
    store.set(KEY, g);
    broadcast();
    render();
  }

  function pull(team, song, level) {
    if (!G.pull(g, team, song, level)) return;
    if (!muted) brakeSound();
    changed();
  }

  function receive(m) {
    const validTeam = typeof m.team === 'string' && /^[0-9a-f]{16}$/.test(m.team);
    if (validTeam) phones.set(m.team, Date.now());
    if (m.t === 'join' && validTeam && g.teams.length < MAX_TEAMS && G.addTeam(g, m.name, m.team)) return changed();
    if (m.t === 'pull' && validTeam && typeof m.id === 'string' && !seenPulls.has(m.id)) {
      seenPulls.add(m.id);
      pull(m.team, m.song, m.level);
    }
    broadcast(); // allt en mobil skickar besvaras med läget just nu
    renderTeams();
  }

  // ---- Rita ----

  function render() {
    renderStage();
    renderTeams();
    const team = pulledTeam(g);
    document.title = team && !G.currentPull(g).result ? `🚨 ${team.name} drog!` : TITLE;
  }

  function renderStage() {
    const song = G.currentSong(g);
    const pulled = G.currentPull(g);
    const team = pulledTeam(g);
    const last = g.level === song.points.length - 1;
    const nextSong = last || pulled?.result === 'right';
    const others = Object.entries(song.pulls).filter(([level]) => Number(level) !== g.level);

    const signal = team
      ? `<div class="signal taken" ${teamStyle(team)}>
          <p class="big">${esc(team.name)} drog!</p>
          <div class="row">${judgeButtons(g.level, pulled)}<button type="button" class="btn quiet" data-do="undo" data-level="${g.level}" data-k="undo${g.level}">Ångra draget</button></div>
        </div>`
      : `<div class="signal"><p class="big">${points(song.points[g.level])}</p><p>Fritt fram att dra</p></div>`;

    setHTML($('stage'), `
      <div class="head">
        <h1>Låt ${g.song + 1}</h1>
        <span class="row">
          ${g.song > 0 ? `<button type="button" class="btn quiet" data-do="song" data-song="${g.song - 1}" data-k="prevSong">Låt ${g.song}</button>` : ''}
          <span class="count">Nivå ${g.level + 1} av ${song.points.length}</span>
        </span>
      </div>
      ${trackHTML(g, true)}
      ${signal}
      <div class="row next">
        ${last ? '' : `<button type="button" class="btn ${nextSong ? '' : 'primary'}" data-do="level" data-level="${g.level + 1}" data-k="next">Nästa nivå, ${points(song.points[g.level + 1])}</button>`}
        <button type="button" class="btn ${nextSong ? 'primary' : ''}" data-do="song" data-song="${g.song + 1}" data-k="nextSong">${g.song + 1 < g.songs.length ? `Låt ${g.song + 2}` : 'Nästa låt'}</button>
      </div>
      ${others.length ? `<h3>Andra drag i låten</h3><ul class="pulls">${others.map(([level, p]) => {
        const t = G.teamById(g, p.team);
        return `<li ${teamStyle(t)}><span class="name">${esc(t.name)}, ${points(p.points)}</span><span class="row">${judgeButtons(level, p)}</span></li>`;
      }).join('')}</ul>` : ''}`);
  }

  function judgeButtons(level, p) {
    const button = (result, text) =>
      `<button type="button" class="btn ${result}" aria-pressed="${p.result === result}" data-do="judge" data-level="${level}" data-result="${result}" data-k="${result}${level}">${text}</button>`;
    return button('right', `Rätt, +${esc(p.points)}`) + button('wrong', 'Fel');
  }

  function renderTeams() {
    setHTML($('teamTools'), g.teams.length ? `<button type="button" class="btn quiet" data-do="edit" data-k="edit">${editing ? 'Klar' : 'Redigera'}</button>` : '');
    if (!g.teams.length) {
      return setHTML($('teamList'), '<p class="empty">Lägg till lagen här, eller låt dem ansluta med sina mobiler.</p>');
    }
    const places = new Map(G.standings(g).map(t => [t.id, t]));
    const drew = pulledTeam(g)?.id;
    setHTML($('teamList'), `<ul class="cards">${g.teams.map(t => {
      const { score, place } = places.get(t.id);
      const phone = Date.now() - (phones.get(t.id) ?? 0) < PHONE_TIMEOUT;
      const blocked = G.blockedReason(g, t.id);
      const label = t.id === drew ? 'Drog!' : blocked === 'used' ? 'Har dragit' : blocked ? 'Låst' : 'Dra';
      const body = editing
        ? `<input value="${esc(t.name)}" maxlength="24" aria-label="Namn på ${esc(t.name)}" data-rename="${t.id}" data-k="name${t.id}">
           <div class="row">
             <button type="button" class="btn" data-do="adjust" data-team="${t.id}" data-delta="-1" data-k="minus${t.id}" aria-label="Ett poäng mindre till ${esc(t.name)}">−1</button>
             <button type="button" class="btn" data-do="adjust" data-team="${t.id}" data-delta="1" data-k="plus${t.id}" aria-label="Ett poäng mer till ${esc(t.name)}">+1</button>
             <button type="button" class="btn quiet" data-do="remove" data-team="${t.id}" data-k="remove${t.id}">Ta bort</button>
           </div>`
        : `<button type="button" class="btn draw" ${blocked ? 'disabled' : ''} data-do="pull" data-team="${t.id}" data-k="pull${t.id}" aria-label="${label}, ${esc(t.name)}">${label}</button>`;
      return `<li class="card ${t.id === drew ? 'drew' : ''}" ${teamStyle(t)}>
        <div class="cardTop"><span class="name">${esc(t.name)}</span><span class="score">${score}</span></div>
        <p class="meta">Plats ${place}${phone ? ', mobil ansluten' : ''}</p>
        ${body}</li>`;
    }).join('')}</ul>`);
  }

  function renderNet(online = net.online()) {
    $('net').className = 'net ' + (online ? 'ok' : 'bad');
    $('net').textContent = online ? 'Redo för mobiler' : 'Ingen kontakt med mobilerna. Du kan fortfarande dra åt lagen här.';
    if (online) broadcast();
  }

  // ---- Knappar ----

  const actions = {
    level: d => G.gotoLevel(g, Number(d.level)),
    song: d => G.gotoSong(g, Number(d.song)),
    judge: d => G.judge(g, Number(d.level), d.result),
    undo: d => G.undoPull(g, Number(d.level)),
    adjust: d => G.adjustScore(g, d.team, Number(d.delta)),
    edit: () => { editing = !editing; },
    remove: d => {
      const team = G.teamById(g, d.team);
      if (G.teamHasPulls(g, d.team) && !confirm(`Ta bort ${team.name}? Lagets drag och poäng försvinner.`)) return;
      G.removeTeam(g, d.team);
      if (!g.teams.length) editing = false;
    },
    restart: () => { if (confirm('Nollställa alla poäng och börja om från låt 1? Lagen är kvar.')) G.restart(g); },
  };

  root.addEventListener('click', e => {
    unlockSound();
    const button = e.target.closest('[data-do]');
    if (!button) return;
    const d = button.dataset;
    if (d.do === 'pull') return pull(d.team);
    if (d.do === 'end') return end();
    actions[d.do](d);
    changed();
  });

  function end() {
    if (!confirm('Avsluta spelet? Lagen och poängen tas bort här.')) return;
    g.ended = true;
    g.rev++;
    broadcast();
    store.remove(KEY);
    setTimeout(() => { location.hash = ''; location.reload(); }, 400); // hinn skicka slutställningen
  }

  $('addTeam').addEventListener('submit', e => {
    e.preventDefault();
    const input = e.target.elements.name;
    const ok = G.addTeam(g, input.value);
    $('teamError').textContent = ok || !G.cleanName(input.value) ? '' : 'Det finns redan ett lag med det namnet.';
    if (!ok) return;
    input.value = '';
    changed();
  });

  $('teamList').addEventListener('change', e => {
    const id = e.target.dataset.rename;
    if (!id) return;
    const ok = G.renameTeam(g, id, e.target.value);
    if (!ok) e.target.value = G.teamById(g, id).name;
    $('teamError').textContent = ok ? '' : 'Namnet är tomt eller används redan.';
    changed();
  });

  $('points').addEventListener('submit', e => {
    e.preventDefault();
    const parsed = G.parsePoints(e.target.elements.points.value);
    $('pointsHint').classList.toggle('error', !parsed);
    $('pointsHint').textContent = parsed ? 'Sparat. Har någon redan dragit gäller det från nästa låt.' : 'Skriv 1 till 12 heltal med komma emellan, till exempel 10, 8, 6, 4, 2, 1.';
    if (!parsed) return;
    G.setPoints(g, parsed);
    changed();
  });

  $('once').addEventListener('change', e => { g.oncePerSong = e.target.checked; changed(); });
  $('sound').addEventListener('change', e => { muted = !e.target.checked; store.set('bandle-controller.muted', muted); });

  setInterval(renderTeams, 4000); // märker när en mobil försvunnit
  keepAwake();
  store.set(KEY, g);
  renderNet(false);
  render();
}

/** Tar låset för spelet och håller det tills fliken stängs. */
function holdLock() {
  return new Promise(resolve => {
    navigator.locks.request('bandle-controller-host', { ifAvailable: true }, lock => {
      resolve(Boolean(lock));
      return lock ? new Promise(() => {}) : undefined;
    });
  });
}

function qrSVG(text) {
  const qr = qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  return qr.createSvgTag({ cellSize: 4, margin: 12, scalable: true });
}
