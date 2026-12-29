// Spelledarens vy, för båda spelen. Den här fliken äger spelet: alla drag avgörs här, i den
// ordning de kommer in, och lagens mobiler får en kopia av läget.
import * as G from './game.js';
import { connect } from './net.js';
import { GAMES, showGame, roundName, esc, points, setHTML, teamStyle, trackHTML, answerHTML, emojiHTML, solutionHTML, standingsHTML, pulledTeam, store, keepAwake } from './ui.js';
import { brakeSound, unlockSound } from './sound.js';
import { pickQuestion } from './emoji-songs.js';
import { qrcode } from './vendor/qrcode.js';

const KEYS = { bandle: 'bandle-controller.game', emoji: 'bandle-controller.emojiGame' };
const USED_KEY = 'bandle-controller.usedEmojis'; // sparas mellan spelen så att frågor inte kommer igen
const MAX_TEAMS = 20;
const PHONE_TIMEOUT = 12000;

export function savedGame(kind) {
  const g = store.get(KEYS[kind]);
  return g && G.upgrade(g);
}

export async function startHost(root, kind) {
  showGame(kind);
  const emoji = kind === 'emoji';
  // Två flikar med samma spel skulle ge varsitt svar på vem som drog först.
  if (navigator.locks && !(await holdLock(kind))) {
    root.innerHTML = `<section class="center"><h1>Spelet är redan öppet</h1>
      <p>Du styr det i en annan flik. Stäng den och ladda om om du vill fortsätta här.</p></section>`;
    return;
  }

  let g = savedGame(kind);
  if (!g) {
    g = G.newGame(kind);
    if (emoji) nextQuestion();
  }
  let editing = false;
  let muted = store.get('bandle-controller.muted') === true;
  const phones = new Map(); // lagets id -> när en mobil senast hördes
  const seenPulls = new Set();

  const link = `${location.origin}${location.pathname}#spel=${g.code}`;
  root.innerHTML = `
    <div class="host">
      <section class="stage panel" id="stage" aria-live="polite"></section>
      <section class="teams">
        <div class="head"><h2>${emoji ? 'Lag och spelare' : 'Lag'}</h2><span id="teamTools"></span></div>
        <div id="teamList"></div>
        <form id="addTeam" class="inline">
          <input name="name" maxlength="24" placeholder="${emoji ? 'Lag eller spelare' : 'Lagets namn'}" aria-label="${emoji ? 'Namn på lag eller spelare' : 'Lagets namn'}" autocomplete="off" required>
          <button class="btn">${emoji ? 'Lägg till' : 'Lägg till lag'}</button>
        </form>
        <p class="error" id="teamError" role="alert"></p>
      </section>
      <aside class="side">
      ${emoji ? '<section class="panel" id="standings" hidden></section>' : ''}
      <section class="join panel">
        <h2>Anslut mobiler</h2>
        <div class="qr" role="img" aria-label="QR-kod till spelet">${qrSVG(link)}</div>
        <p>Skanna, eller öppna sidan och skriv koden</p>
        <p class="code">${esc(g.code)}</p>
        <p id="net" class="net" role="status"></p>
      </section>
      <details class="settings panel">
        <summary>Inställningar</summary>
        ${emoji ? `<form id="emojiPoints">
          <label for="emojiInput">Poäng per rätt svar</label>
          <div class="inline"><input id="emojiInput" name="points" type="number" min="0" max="999" required value="${esc(g.emojiPoints)}"><button class="btn">Spara</button></div>
          <p class="hint" id="emojiHint" role="status"></p>
        </form>` : `<form id="points">
          <label for="pointsInput">Poäng per nivå</label>
          <div class="inline"><input id="pointsInput" name="points" inputmode="text" autocomplete="off" value="${esc(g.points.join(', '))}"><button class="btn">Spara</button></div>
          <p class="hint" id="pointsHint">En siffra per nivå. Har någon redan dragit gäller ändringen från nästa låt.</p>
        </form>
        <label class="check"><input type="checkbox" id="once" ${g.oncePerSong ? 'checked' : ''}> Varje lag får bara dra en gång per låt</label>
        <label class="check"><input type="checkbox" id="sound" ${muted ? '' : 'checked'}> Spela tågljud när någon drar</label>`}
        <div class="row"><button type="button" class="btn" data-do="restart">Nollställ poängen</button><button type="button" class="btn" data-do="end">Avsluta spelet</button></div>
      </details>
      </aside>
    </div>`;
  const $ = id => root.querySelector('#' + id);

  const net = connect(g.code, 'host', { onMessage: receive, onStatus: renderNet });
  const broadcast = () => net.send({ t: 'state', g: G.publicView(g) });

  function changed() {
    g.rev++;
    store.set(KEYS[kind], g);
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
    if (m.t === 'emoji' && validTeam && G.answerEmoji(g, m.team, m.emojis, m.text)) return changed();
    if (m.t === 'answer' && validTeam && G.cleanName(m.text) && G.answer(g, m.team, m.song, m.level, m.text)) return changed();
    broadcast(); // allt en mobil skickar besvaras med läget just nu
    renderTeams();
  }

  // ---- Rita ----

  function render() {
    renderStage();
    renderTeams();
    const team = pulledTeam(g);
    document.title = team && G.awaitingAnswer(g) && !G.currentSong(g).done ? `🚨 ${team.name} drog!` : GAMES[kind];
  }

  function renderStage() {
    const song = G.currentSong(g);
    setHTML($('stage'), `
      <div class="head">
        <h1>${roundName(g, g.song)}</h1>
        <span class="row">
          ${g.song > 0 && !G.awaitingAnswer(g) ? `<button type="button" class="btn quiet" data-do="song" data-song="${g.song - 1}" data-k="prevSong">${roundName(g, g.song - 1)}</button>` : ''}
          <span class="count">${song.done ? 'Rättning' : emoji ? `${points(song.points[0])} för rätt svar` : `Nivå ${g.level + 1} av ${song.points.length}`}</span>
        </span>
      </div>
      ${song.done ? reviewHTML(song) : G.isEmoji(song) ? questionHTML(song) : levelHTML(song)}`);
  }

  function questionHTML(song) {
    const count = Object.keys(song.pulls).length;
    const everyone = G.allAnswered(g);
    return `
      ${emojiHTML(song)}
      <div class="row next">
        <button type="button" class="btn ${everyone ? 'primary' : ''}" data-do="finish" data-k="finish">Visa svaret</button>
        ${count ? '' : '<button type="button" class="btn quiet" data-do="skip" data-k="skip">Byt fråga</button>'}
        <span class="count">${count} av ${g.teams.length} har svarat</span>
      </div>`;
  }

  function levelHTML(song) {
    const team = pulledTeam(g);
    const waiting = G.awaitingAnswer(g);
    const last = g.level === song.points.length - 1;
    const finish = G.canFinish(g);
    const undo = `<button type="button" class="btn quiet" data-do="undo" data-level="${g.level}" data-k="undo${g.level}">Ångra draget</button>`;

    const signal = !team
      ? `<div class="signal"><p class="big">${points(song.points[g.level])}</p><p>Fritt fram att dra</p></div>`
      : waiting
        ? `<div class="signal taken" ${teamStyle(team)}>
            <p class="big">${esc(team.name)} drog!</p>
            <p>Väntar på lagets svar. Saknar laget mobil kan du skriva det här.</p>
            <form id="answer" class="inline">
              <input name="answer" maxlength="${G.ANSWER_MAX}" placeholder="Lagets svar" aria-label="Svar från ${esc(team.name)}" autocomplete="off" required data-k="answer${g.song}-${g.level}">
              <button class="btn">Lämna in</button>
            </form>
            <div class="row"><button type="button" class="btn quiet" data-do="noAnswer" data-k="noAnswer">Inget svar</button>${undo}</div>
          </div>`
        : `<div class="signal taken" ${teamStyle(team)}>
            <p class="big">${esc(team.name)} har svarat</p>
            <p>Svaret visas när låten rättas.</p>
            <div class="row">${undo}</div>
          </div>`;

    return `
      ${trackHTML(g, true)}
      ${signal}
      <div class="row next">
        ${last ? '' : `<button type="button" class="btn ${finish ? '' : 'primary'}" ${waiting ? 'disabled' : ''} data-do="level" data-level="${g.level + 1}" data-k="next">Nästa nivå, ${points(song.points[g.level + 1])}</button>`}
        ${last || finish ? `<button type="button" class="btn primary" ${finish ? '' : 'disabled'} data-do="finish" data-k="finish">Rätta låten</button>` : ''}
      </div>`;
  }

  function reviewHTML(song) {
    const pulls = Object.entries(song.pulls);
    const ready = G.allJudged(song);
    const newest = g.song === g.songs.length - 1;
    const quiz = G.isEmoji(song); // gamla Bandle-spel kan ha emojifrågor i sig
    const none = quiz ? 'Ingen svarade.' : 'Inget lag drog i den här låten.';
    return `
      ${quiz ? solutionHTML(song) : ''}
      ${pulls.length ? `<ul class="answers">${pulls.map(([level, p]) => `
        <li ${teamStyle(G.teamById(g, p.team))}>
          ${answerHTML(g, p)}
          <span class="row">${judgeButtons(level, p)}</span>
        </li>`).join('')}</ul>` : `<p class="empty">${none}</p>`}
      <div class="row next">
        <button type="button" class="btn primary" ${ready ? '' : 'disabled'} ${newest ? 'data-do="nextRound"' : `data-do="song" data-song="${g.song + 1}"`} data-k="nextSong">${!newest ? roundName(g, g.song + 1) : emoji ? 'Nästa fråga' : 'Nästa låt'}</button>
        ${quiz ? '' : '<button type="button" class="btn quiet" data-do="reopen" data-k="reopen">Tillbaka till nivåerna</button>'}
      </div>
      ${quiz && pulls.length ? '<p class="hint">Rätt svar har fått poäng automatiskt. Klicka på Rätt eller Fel om du vill ändra.</p>' : ''}
      ${ready ? '' : '<p class="hint">Rätta alla svar för att gå vidare.</p>'}`;
  }

  function judgeButtons(level, p) {
    const button = (result, text) =>
      `<button type="button" class="btn ${result}" aria-pressed="${p.result === result}" data-do="judge" data-level="${level}" data-result="${result}" data-k="${result}${level}">${text}</button>`;
    return button('right', `Rätt, +${esc(p.points)}`) + button('wrong', 'Fel');
  }

  function renderStandings() {
    if (!emoji) return;
    $('standings').hidden = !g.teams.length;
    setHTML($('standings'), `<h2>Ställning</h2>${standingsHTML(g)}`);
  }

  function renderTeams() {
    renderStandings();
    setHTML($('teamTools'), g.teams.length ? `<button type="button" class="btn quiet" data-do="edit" data-k="edit">${editing ? 'Klar' : 'Redigera'}</button>` : '');
    if (!g.teams.length) {
      return setHTML($('teamList'), `<p class="empty">Lägg till ${emoji ? 'lag eller spelare' : 'lagen'} här, eller låt dem ansluta med sina mobiler.</p>`);
    }
    const places = new Map(G.standings(g).map(t => [t.id, t]));
    const drew = G.currentSong(g).done ? null : pulledTeam(g)?.id;
    setHTML($('teamList'), `<ul class="cards">${g.teams.map(t => {
      const { score, place } = places.get(t.id);
      const phone = Date.now() - (phones.get(t.id) ?? 0) < PHONE_TIMEOUT;
      const blocked = G.blockedReason(g, t.id);
      const label = t.id === drew ? 'Drog!' : blocked === 'used' ? 'Har dragit' : blocked === 'done' ? 'Rättning' : blocked === 'emoji' ? (G.currentSong(g).pulls[t.id] ? 'Har svarat' : 'Väntar på svar') : blocked ? 'Låst' : 'Dra';
      const body = editing
        ? `<input value="${esc(t.name)}" maxlength="24" aria-label="Namn på ${esc(t.name)}" data-rename="${t.id}" data-k="name${t.id}">
           <div class="row">
             <button type="button" class="btn" data-do="adjust" data-team="${t.id}" data-delta="-1" data-k="minus${t.id}" aria-label="Ett poäng mindre till ${esc(t.name)}">−1</button>
             <button type="button" class="btn" data-do="adjust" data-team="${t.id}" data-delta="1" data-k="plus${t.id}" aria-label="Ett poäng mer till ${esc(t.name)}">+1</button>
             <button type="button" class="btn quiet" data-do="remove" data-team="${t.id}" data-k="remove${t.id}">Ta bort</button>
           </div>`
        : blocked === 'emoji' && !phone && !G.currentSong(g).pulls[t.id]
        ? `<form class="inline" data-answer="${t.id}"><input name="answer" maxlength="${G.ANSWER_MAX}" placeholder="Skriv svaret" aria-label="Svar från ${esc(t.name)}" autocomplete="off" required data-k="emoji${g.song}${t.id}"><button class="btn">Lämna in</button></form>`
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
    nextRound: () => { if (emoji) nextQuestion(); else G.startBandle(g); },
    skip: () => { if (G.isUntouched(G.currentSong(g))) nextQuestion(); },
    judge: d => G.judge(g, d.level, d.result),
    noAnswer: () => G.answer(g, G.currentPull(g)?.team, g.song, g.level, ''),
    finish: () => G.finishSong(g),
    reopen: () => G.reopenSong(g),
    undo: d => G.undoPull(g, Number(d.level)),
    adjust: d => G.adjustScore(g, d.team, Number(d.delta)),
    edit: () => { editing = !editing; },
    remove: d => {
      const team = G.teamById(g, d.team);
      if (G.teamHasPulls(g, d.team) && !confirm(`Ta bort ${team.name}? Lagets drag och poäng försvinner.`)) return;
      G.removeTeam(g, d.team);
      if (!g.teams.length) editing = false;
    },
    restart: () => {
      if (!confirm('Nollställa alla poäng och börja om från början? Lagen är kvar.')) return;
      G.restart(g);
      if (emoji) nextQuestion();
    },
  };

  root.addEventListener('click', e => {
    unlockSound();
    const button = e.target.closest('[data-do]');
    if (!button) return;
    const d = button.dataset;
    if (d.do === 'pull') return pull(d.team);
    if (d.do === 'end') return end();
    if (d.do === 'noAnswer' && !confirm('Gå vidare utan svar? Laget får 0 poäng på nivån.')) return;
    if (d.do === 'finish' && G.isEmoji(G.currentSong(g)) && !G.allAnswered(g) && !confirm('Alla har inte svarat. Visa svaret ändå?')) return;
    actions[d.do](d);
    changed();
  });

  function nextQuestion() {
    let used = store.get(USED_KEY) ?? [];
    const q = pickQuestion(used);
    if (used.includes(q.emojis)) used = []; // alla är använda, börja om
    if (G.startEmoji(g, q)) store.set(USED_KEY, [...used, q.emojis]);
  }

  root.addEventListener('submit', e => {
    const teamId = e.target.dataset.answer;
    if (teamId) {
      e.preventDefault();
      if (G.answerEmoji(g, teamId, G.currentSong(g).emojis, e.target.elements.answer.value)) changed();
      return;
    }
    if (e.target.id !== 'answer') return;
    e.preventDefault();
    const text = e.target.elements.answer.value;
    if (text.trim() && G.answer(g, G.currentPull(g)?.team, g.song, g.level, text)) changed();
  });

  function end() {
    if (!confirm('Avsluta spelet? Lagen och poängen tas bort här.')) return;
    g.ended = true;
    g.rev++;
    broadcast();
    store.remove(KEYS[kind]);
    setTimeout(() => { location.hash = ''; location.reload(); }, 400); // hinn skicka slutställningen
  }

  $('addTeam').addEventListener('submit', e => {
    e.preventDefault();
    const input = e.target.elements.name;
    const ok = G.addTeam(g, input.value);
    $('teamError').textContent = ok || !G.cleanName(input.value) ? '' : 'Namnet används redan.';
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

  $('points')?.addEventListener('submit', e => {
    e.preventDefault();
    const parsed = G.parsePoints(e.target.elements.points.value);
    $('pointsHint').classList.toggle('error', !parsed);
    $('pointsHint').textContent = parsed ? 'Sparat. Har någon redan dragit gäller det från nästa låt.' : 'Skriv 1 till 12 heltal med komma emellan, till exempel 10, 8, 6, 4, 2.';
    if (!parsed) return;
    G.setPoints(g, parsed);
    changed();
  });

  $('emojiPoints')?.addEventListener('submit', e => {
    e.preventDefault();
    G.setEmojiPoints(g, Number(e.target.elements.points.value));
    $('emojiHint').textContent = 'Sparat. Har någon redan svarat gäller det från nästa fråga.';
    changed();
  });

  $('once')?.addEventListener('change', e => { g.oncePerSong = e.target.checked; changed(); });
  $('sound')?.addEventListener('change', e => { muted = !e.target.checked; store.set('bandle-controller.muted', muted); });

  setInterval(renderTeams, 4000); // märker när en mobil försvunnit
  keepAwake();
  store.set(KEYS[kind], g);
  renderNet(false);
  render();
}

/** Tar låset för spelet och håller det tills fliken stängs. */
function holdLock(kind) {
  return new Promise(resolve => {
    navigator.locks.request(`bandle-controller-host-${kind}`, { ifAvailable: true }, lock => {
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
