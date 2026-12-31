// Spelledarens vy, för alla spelen. Den här fliken äger spelet: alla drag avgörs här, i den
// ordning de kommer in, och lagens mobiler får en kopia av läget.
import * as G from './game.js';
import { connect } from './net.js';
import { GAMES, showGame, roundName, esc, points, seconds, setHTML, teamStyle, trackHTML, answerHTML, emojiHTML, solutionHTML, standingsHTML, pulledTeam, store, keepAwake } from './ui.js';
import { brakeSound, unlockSound } from './sound.js';
import { pickUnused } from './answers.js';
import { QUESTIONS } from './emoji-songs.js';
import { SONGS } from './clip-songs.js';
import { findClip } from './find-clip.js';
import { loadClip, playClip, stopClip } from './clip.js';
import { qrcode } from './vendor/qrcode.js';

const KEYS = { bandle: 'bandle-controller.game', emoji: 'bandle-controller.emojiGame', clip: 'bandle-controller.clipGame' };
// Använda frågor sparas mellan spelen så att de inte kommer igen.
const USED_KEYS = { emoji: 'bandle-controller.usedEmojis', clip: 'bandle-controller.usedClips' };
const CLIP_TRIES = 6;
const MAX_TEAMS = 20;
const PHONE_TIMEOUT = 12000;

export function savedGame(kind) {
  const g = store.get(KEYS[kind]);
  return g && G.upgrade(g);
}

export async function startHost(root, kind) {
  showGame(kind);
  const ownQuestions = kind !== 'bandle'; // med facit, så att svaren rättas automatiskt
  // Två flikar med samma spel skulle ge varsitt svar på vem som drog först.
  if (navigator.locks && !(await holdLock(kind))) {
    root.innerHTML = `<section class="center"><h1>Spelet är redan öppet</h1>
      <p>Du styr det i en annan flik. Stäng den och ladda om om du vill fortsätta här.</p></section>`;
    return;
  }

  let g = savedGame(kind);
  if (!g) {
    g = G.newGame(kind);
    if (kind === 'emoji') nextEmoji();
  }
  let fetching = null;  // Snutten: 'loading' eller 'error' medan en låt hämtas
  let clipState = '';   // Snutten: 'playing' eller 'error'
  let editing = false;
  let muted = store.get('bandle-controller.muted') === true;
  const phones = new Map(); // lagets id -> när en mobil senast hördes
  const seenPulls = new Set();

  const link = `${location.origin}${location.pathname}#spel=${g.code}`;
  root.innerHTML = `
    <div class="host">
      <section class="stage panel" id="stage" aria-live="polite"></section>
      <section class="teams">
        <div class="head"><h2>${ownQuestions ? 'Lag och spelare' : 'Lag'}</h2><span id="teamTools"></span></div>
        <div id="teamList"></div>
        <form id="addTeam" class="inline">
          <input name="name" maxlength="24" placeholder="${ownQuestions ? 'Lag eller spelare' : 'Lagets namn'}" aria-label="${ownQuestions ? 'Namn på lag eller spelare' : 'Lagets namn'}" autocomplete="off" required>
          <button class="btn">${ownQuestions ? 'Lägg till' : 'Lägg till lag'}</button>
        </form>
        <p class="error" id="teamError" role="alert"></p>
      </section>
      <aside class="side">
      ${ownQuestions ? '<section class="panel" id="standings" hidden></section>' : ''}
      <section class="join panel">
        <h2>Anslut mobiler</h2>
        <div class="qr" role="img" aria-label="QR-kod till spelet">${qrSVG(link)}</div>
        <p>Skanna, eller öppna sidan och skriv koden</p>
        <p class="code">${esc(g.code)}</p>
        <p id="net" class="net" role="status"></p>
      </section>
      <details class="settings panel">
        <summary>Inställningar</summary>
        ${kind === 'clip' ? `<form id="clipLevels">
          <label for="secondsInput">Sekunder per nivå</label>
          <input id="secondsInput" name="seconds" autocomplete="off" value="${esc(g.seconds.join('  ').replaceAll('.', ','))}">
          <label for="clipPointsInput">Poäng per nivå</label>
          <input id="clipPointsInput" name="points" autocomplete="off" value="${esc(g.points.join('  '))}">
          <button class="btn">Spara</button>
          <p class="hint" id="clipHint" role="status">Skriv mellanslag mellan nivåerna. Ändringen gäller från nästa låt.</p>
        </form>` : kind === 'emoji' ? `<form id="emojiPoints">
          <label for="emojiInput">Poäng per rätt svar</label>
          <div class="inline"><input id="emojiInput" name="points" type="number" min="0" max="999" required value="${esc(g.emojiPoints)}"><button class="btn">Spara</button></div>
          <p class="hint" id="emojiHint" role="status"></p>
        </form>` : `<form id="points">
          <label for="pointsInput">Poäng per nivå</label>
          <div class="inline"><input id="pointsInput" name="points" inputmode="text" autocomplete="off" value="${esc(g.points.join(', '))}"><button class="btn">Spara</button></div>
          <p class="hint" id="pointsHint">En siffra per nivå. Har någon redan dragit gäller ändringen från nästa låt.</p>
        </form>
`}
        ${kind === 'emoji' ? '' : `<label class="check"><input type="checkbox" id="once" ${g.oncePerSong ? 'checked' : ''}> Varje lag får bara dra en gång per låt</label>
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
    if (kind === 'clip') stopClip();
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
    if (m.t === 'open' && validTeam && G.answerOpen(g, m.team, m.q, m.text)) return changed();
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
          <span class="count">${song.done ? 'Rättning' : kind === 'emoji' ? `${points(song.points[0])} för rätt svar` : `Nivå ${g.level + 1} av ${song.points.length}`}</span>
        </span>
      </div>
      ${fetching || (ownQuestions && !G.isQuiz(song)) ? fetchingHTML() : song.done ? reviewHTML(song) : song.kind === 'clip' ? clipHTML(song) : G.isQuiz(song) ? questionHTML(song) : levelHTML(song)}`);
  }

  function fetchingHTML() {
    return fetching === 'error'
      ? `<div class="signal"><p class="big">Ingen låt</p><p>Det gick inte att hämta någon låt. Kolla internetanslutningen och försök igen.</p>
          <div class="row"><button type="button" class="btn primary" data-do="retry" data-k="retry">Försök igen</button></div></div>`
      : '<div class="signal"><p class="big">Hämtar låt…</p></div>';
  }

  function clipHTML(song) {
    const team = pulledTeam(g);
    const waiting = G.awaitingAnswer(g);
    const last = g.level === song.points.length - 1;
    const finish = G.canFinish(g);
    return `
      ${trackHTML(g, false)}
      ${team ? pulledHTML(team) : `<div class="signal"><p class="big">${seconds(song.seconds[g.level])}</p><p>${points(song.points[g.level])} för laget som drar först och svarar rätt</p></div>`}
      ${clipState === 'error' ? '<p class="error">Låten gick inte att spela. Försök igen eller byt låt.</p>' : ''}
      <div class="row next">
        ${team ? '' : `<button type="button" class="btn ${last ? '' : 'primary'}" data-do="play" data-k="play">${clipState === 'playing' ? 'Spelar…' : `Spela ${seconds(song.seconds[g.level])}`}</button>`}
        ${last ? '' : `<button type="button" class="btn ${team && !finish ? 'primary' : ''}" ${waiting ? 'disabled' : ''} data-do="more" data-k="more">Hör mer: ${seconds(song.seconds[g.level + 1])}, ${points(song.points[g.level + 1])}</button>`}
        ${last || finish ? `<button type="button" class="btn primary" ${finish ? '' : 'disabled'} data-do="finish" data-k="finish">Visa svaret</button>` : ''}
        ${G.isUntouched(song) ? '<button type="button" class="btn quiet" data-do="skip" data-k="skip">Byt låt</button>' : ''}
      </div>`;
  }

  /** Omslag, länk och hela förhandslyssningen när svaret visas. */
  function clipSolutionHTML(song) {
    return `<div class="clipSolution">
      ${song.artwork ? `<img src="${esc(song.artwork)}" alt="" width="120" height="120">` : ''}
      <div><p class="title">${esc(song.title)}</p><p>${esc(song.artist)}</p>
        <div class="row"><button type="button" class="btn" data-do="${clipState === 'playing' ? 'stop' : 'playAll'}" data-k="playAll">${clipState === 'playing' ? 'Stoppa' : 'Spela mer av låten'}</button>
        ${song.link ? `<a href="${esc(song.link)}" target="_blank" rel="noopener">Hela låten hos ${esc(song.source)}</a>` : ''}</div>
      </div></div>`;
  }

  function questionHTML(song) {
    const count = Object.keys(song.pulls).length;
    const complete = G.allAnswered(g);
    return `
      ${emojiHTML(song)}
      <div class="row next">
        <button type="button" class="btn ${complete ? 'primary' : ''}" data-do="finish" data-k="finish">Visa svaret</button>
        ${count ? '' : '<button type="button" class="btn quiet" data-do="skip" data-k="skip">Byt fråga</button>'}
        <span class="count">${count} av ${g.teams.length} har svarat</span>
      </div>`;
  }

  function levelHTML(song) {
    const team = pulledTeam(g);
    const waiting = G.awaitingAnswer(g);
    const last = g.level === song.points.length - 1;
    const finish = G.canFinish(g);
    return `
      ${trackHTML(g, true)}
      ${team ? pulledHTML(team) : `<div class="signal"><p class="big">${points(song.points[g.level])}</p><p>Fritt fram att dra</p></div>`}
      <div class="row next">
        ${last ? '' : `<button type="button" class="btn ${finish ? '' : 'primary'}" ${waiting ? 'disabled' : ''} data-do="level" data-level="${g.level + 1}" data-k="next">Nästa nivå, ${points(song.points[g.level + 1])}</button>`}
        ${last || finish ? `<button type="button" class="btn primary" ${finish ? '' : 'disabled'} data-do="finish" data-k="finish">Rätta låten</button>` : ''}
      </div>`;
  }

  /** Ett lag har dragit på nivån, och har svarat eller ska göra det. */
  function pulledHTML(team) {
    const undo = `<button type="button" class="btn quiet" data-do="undo" data-level="${g.level}" data-k="undo${g.level}">Ångra draget</button>`;
    return G.awaitingAnswer(g)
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
            <p>Svaret visas efter sista nivån.</p>
            <div class="row">${undo}</div>
          </div>`;
  }

  function reviewHTML(song) {
    const pulls = Object.entries(song.pulls);
    const ready = G.allJudged(song);
    const newest = g.song === g.songs.length - 1;
    const quiz = G.isQuiz(song); // gamla Bandle-spel kan ha emojifrågor i sig
    const none = quiz ? 'Ingen svarade.' : 'Inget lag drog i den här låten.';
    return `
      ${song.kind === 'clip' ? clipSolutionHTML(song) : quiz ? solutionHTML(song) : ''}
      ${pulls.length ? `<ul class="answers">${pulls.map(([level, p]) => `
        <li ${teamStyle(G.teamById(g, p.team))}>
          ${answerHTML(g, p)}
          <span class="row">${judgeButtons(level, p)}</span>
        </li>`).join('')}</ul>` : `<p class="empty">${none}</p>`}
      <div class="row next">
        <button type="button" class="btn primary" ${ready ? '' : 'disabled'} ${newest ? 'data-do="nextRound"' : `data-do="song" data-song="${g.song + 1}"`} data-k="nextSong">${!newest ? roundName(g, g.song + 1) : kind === 'emoji' ? 'Nästa fråga' : 'Nästa låt'}</button>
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
    if (!ownQuestions) return;
    $('standings').hidden = !g.teams.length;
    setHTML($('standings'), `<h2>Ställning</h2>${standingsHTML(g)}`);
  }

  function renderTeams() {
    renderStandings();
    setHTML($('teamTools'), g.teams.length ? `<button type="button" class="btn quiet" data-do="edit" data-k="edit">${editing ? 'Klar' : 'Redigera'}</button>` : '');
    if (!g.teams.length) {
      return setHTML($('teamList'), `<p class="empty">Lägg till ${ownQuestions ? 'lag eller spelare' : 'lagen'} här, eller låt dem ansluta med sina mobiler.</p>`);
    }
    const places = new Map(G.standings(g).map(t => [t.id, t]));
    const drew = G.currentSong(g).done ? null : pulledTeam(g)?.id;
    setHTML($('teamList'), `<ul class="cards">${g.teams.map(t => {
      const { score, place } = places.get(t.id);
      const phone = Date.now() - (phones.get(t.id) ?? 0) < PHONE_TIMEOUT;
      const blocked = G.blockedReason(g, t.id);
      const label = t.id === drew ? 'Drog!' : blocked === 'used' ? 'Har dragit' : blocked === 'done' ? 'Rättning' : blocked === 'open' ? (G.currentSong(g).pulls[t.id] ? 'Har svarat' : 'Väntar på svar') : blocked ? 'Låst' : 'Dra';
      const body = editing
        ? `<input value="${esc(t.name)}" maxlength="24" aria-label="Namn på ${esc(t.name)}" data-rename="${t.id}" data-k="name${t.id}">
           <div class="row">
             <button type="button" class="btn" data-do="adjust" data-team="${t.id}" data-delta="-1" data-k="minus${t.id}" aria-label="Ett poäng mindre till ${esc(t.name)}">−1</button>
             <button type="button" class="btn" data-do="adjust" data-team="${t.id}" data-delta="1" data-k="plus${t.id}" aria-label="Ett poäng mer till ${esc(t.name)}">+1</button>
             <button type="button" class="btn quiet" data-do="remove" data-team="${t.id}" data-k="remove${t.id}">Ta bort</button>
           </div>`
        : blocked === 'open' && !phone && !G.currentSong(g).pulls[t.id]
        ? `<form class="inline" data-answer="${t.id}"><input name="answer" maxlength="${G.ANSWER_MAX}" placeholder="Skriv svaret" aria-label="Svar från ${esc(t.name)}" autocomplete="off" required data-k="quiz${g.song}${t.id}"><button class="btn">Lämna in</button></form>`
        : `<button type="button" class="btn draw" ${blocked ? 'disabled' : ''} data-do="pull" data-team="${t.id}" data-k="pull${t.id}" aria-label="${label}, ${esc(t.name)}">${label}</button>`;
      return `<li class="card ${t.id === drew ? 'drew' : ''}" ${teamStyle(t)}>
        <div class="cardTop"><span class="name">${esc(t.name)}</span><span class="score">${score}</span></div>
        <p class="meta">Plats ${place}${phone ? ', mobil ansluten' : ''}</p>
        ${body}</li>`;
    }).join('')}</ul>`);
  }

  function renderNet(online = net.online()) {
    $('net').className = 'net ' + (online ? 'ok' : 'bad');
    $('net').textContent = online ? 'Redo för mobiler' : 'Ingen kontakt med mobilerna. Du kan fortfarande spela härifrån.';
    if (online) broadcast();
  }

  // ---- Knappar ----

  const actions = {
    level: d => G.gotoLevel(g, Number(d.level)),
    song: d => G.gotoSong(g, Number(d.song)),
    nextRound: () => nextRound(),
    skip: () => { if (G.isUntouched(G.currentSong(g))) nextRound(); },
    retry: () => nextRound(),
    play: () => play(),
    more: () => { G.gotoLevel(g, g.level + 1); play(); },
    playAll: () => play(0, G.PREVIEW_LENGTH),
    stop: () => stopClip(),
    judge: d => G.judge(g, d.level, d.result),
    noAnswer: () => G.answer(g, G.currentPull(g)?.team, g.song, g.level, ''),
    finish: () => {
      G.finishSong(g);
      if (kind === 'clip') play(0, G.PREVIEW_LENGTH);
    },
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
      if (ownQuestions) nextRound();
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
    if (d.do === 'finish' && G.isOpen(G.currentSong(g)) && !G.allAnswered(g) && !confirm('Alla har inte svarat. Visa svaret ändå?')) return;
    if (d.do === 'song') stopClip();
    actions[d.do](d);
    changed();
  });

  function nextRound() {
    if (kind === 'bandle') G.startBandle(g);
    else if (kind === 'emoji') nextEmoji();
    else nextClip();
  }

  function usedIds() {
    return store.get(USED_KEYS[kind]) ?? [];
  }

  function markUsed(id) {
    const used = usedIds();
    store.set(USED_KEYS[kind], used.includes(id) ? [id] : [...used, id]); // alla är använda, börja om
  }

  function nextEmoji() {
    const q = pickUnused(QUESTIONS, usedIds(), x => x.emojis);
    if (G.startEmoji(g, q)) markUsed(q.emojis);
  }

  /** Hämtar nästa låt. Låtar som inte hittas hoppas över. */
  async function nextClip() {
    if (fetching === 'loading') return;
    stopClip();
    fetching = 'loading';
    clipState = '';
    render();
    try {
      for (let i = 0; i < CLIP_TRIES; i++) {
        const id = s => `${s.title} ${s.artist}`;
        const song = pickUnused(SONGS, usedIds(), id);
        const found = await findClip(song);
        markUsed(id(song));
        if (!found) continue;
        G.startClip(g, { ...song, ...found });
        loadClip(G.currentSong(g).preview ?? found.preview);
        fetching = null;
        return changed();
      }
    } catch { /* ingen tjänst svarar */ }
    fetching = 'error';
    render();
  }

  /** Spelar så mycket som nivån tillåter, eller en egen bit. */
  function play(from, length) {
    const song = G.currentSong(g);
    playClip(song.preview, from ?? song.start, length ?? song.seconds[g.level], state => {
      clipState = state === 'stopped' ? '' : state;
      renderStage();
    });
  }

  root.addEventListener('submit', e => {
    const teamId = e.target.dataset.answer;
    if (teamId) {
      e.preventDefault();
      if (G.answerOpen(g, teamId, G.questionId(G.currentSong(g)), e.target.elements.answer.value)) changed();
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

  $('clipLevels')?.addEventListener('submit', e => {
    e.preventDefault();
    const secondsList = G.parseSeconds(e.target.elements.seconds.value);
    const pointsList = G.parsePoints(e.target.elements.points.value);
    const error = !secondsList ? 'Skriv stigande tider med mellanslag emellan, högst 25 sekunder. Till exempel 0,5 1 2 5 10.'
      : !pointsList ? 'Skriv heltal med mellanslag emellan, till exempel 10 8 6 4 2.'
        : secondsList.length !== pointsList.length ? `Det är ${secondsList.length} tider men ${pointsList.length} poäng. Det ska vara lika många.` : '';
    $('clipHint').classList.toggle('error', Boolean(error));
    $('clipHint').textContent = error || 'Sparat. Gäller från nästa låt.';
    if (error) return;
    G.setClipLevels(g, pointsList, secondsList);
    changed();
  });

  $('once')?.addEventListener('change', e => { g.oncePerSong = e.target.checked; changed(); });
  $('sound')?.addEventListener('change', e => { muted = !e.target.checked; store.set('bandle-controller.muted', muted); });

  setInterval(renderTeams, 4000); // märker när en mobil försvunnit
  keepAwake();
  store.set(KEYS[kind], g);
  renderNet(false);
  render();
  if (kind === 'clip') {
    if (G.isQuiz(G.currentSong(g))) loadClip(G.currentSong(g).preview);
    else nextClip();
  }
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
