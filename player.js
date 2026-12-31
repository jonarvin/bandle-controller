// Lagets vy på mobilen. Visar en kopia av spelledarens läge och skickar drag.
import * as G from './game.js';
import { connect } from './net.js';
import { showGame, roundName, esc, points, setHTML, teamStyle, trackHTML, answerHTML, promptHTML, solutionHTML, standingsHTML, pulledTeam, store, keepAwake } from './ui.js';

const POLL = 4000;        // hör av oss så att spelledaren vet att vi är kvar
const HOST_SILENT = 10000;
const RESEND = 600;
const GIVE_UP = 10000;

export function startPlayer(root, code) {
  const key = `bandle-controller.team.${code}`;
  const answerKey = `bandle-controller.answer.${code}`;
  let g = null;
  let me = store.get(key);   // { id, name }
  let joined = false;        // har spelledaren bekräftat laget?
  let pending = null;        // { id, song, level, since }
  let sent = store.get(answerKey); // lagets senaste svar: { song, level, text } eller { song, q, text }
  let formFor = null;                // vilken fråga svarsrutan gäller
  let notice = '';
  let lastHeard = 0;

  root.innerHTML = `
    <div class="player">
      <p id="net" class="net" role="status"></p>
      <div id="top"></div>
      <section id="pick" hidden>
        <h1 id="who">Vilket lag är ni?</h1>
        <div id="pickList"></div>
        <form id="newTeam" class="inline">
          <input name="name" maxlength="24" placeholder="Nytt lag" aria-label="Namn på nytt lag" autocomplete="off" required>
          <button class="btn primary">Gå med</button>
        </form>
      </section>
      <section id="play" hidden>
        <div id="question"></div>
        <button type="button" id="brake" class="brake"><span class="rod"></span><span class="handle"></span></button>
        <form id="answer" class="answerForm" hidden>
          <label for="answerInput">Vilken låt är det?</label>
          <input id="answerInput" name="answer" maxlength="${G.ANSWER_MAX}" autocomplete="off" autocapitalize="sentences" enterkeyhint="send" required>
          <button class="btn primary">Lämna in svaret</button>
          <p class="hint">Svaret går inte att ändra efteråt.</p>
        </form>
        <p id="message" class="message" role="status"></p>
      </section>
      <div id="review"></div>
      <div id="table"></div>
    </div>`;
  const $ = id => root.querySelector('#' + id);

  const net = connect(code, 'team', { onMessage: receive, onStatus: () => { hello(); render(); } });

  function hello() {
    if (g?.ended) return;
    if (me && !joined) net.send({ t: 'join', team: me.id, name: me.name });
    else net.send({ t: 'hi', team: me?.id });
  }

  function receive(m) {
    if (m.t !== 'state' || !m.g || !Array.isArray(m.g.songs) || !Array.isArray(m.g.teams)) return;
    lastHeard = Date.now();
    if (g && m.g.rev < g.rev) return; // ett äldre läge som kom sent
    g = m.g;
    showGame(g.kind);
    if (g.kind !== 'bandle') {
      $('who').textContent = 'Vem spelar?';
      const input = root.querySelector('#newTeam input');
      input.placeholder = 'Nytt lag eller ny spelare';
      input.setAttribute('aria-label', 'Namn på lag eller spelare');
    }
    if (me) {
      const team = G.teamById(g, me.id) ?? (joined ? null : G.teamByName(g, me.name));
      if (team) {
        joined = true;
        me = { id: team.id, name: team.name };
        store.set(key, me);
      } else if (joined) { // spelledaren tog bort laget
        me = null;
        joined = false;
        store.remove(key);
      }
    }
    if (sent && !stillCounts(sent)) forgetAnswer();
    if (pending) {
      const moved = pending.song !== g.song || pending.level !== g.level || G.currentSong(g).done;
      const winner = pulledTeam(g);
      if (winner?.id === me?.id && !moved) navigator.vibrate?.(200);
      if (moved && !winner) notice = 'Spelet hann gå vidare innan ni drog.';
      if (moved || winner) pending = null;
    }
    render();
  }

  function sendPull() {
    net.send({ t: 'pull', team: me.id, id: pending.id, song: pending.song, level: pending.level });
  }

  function forgetAnswer() {
    sent = null;
    store.remove(answerKey);
  }

  /** Falskt om draget ångrades eller om svaret inte hann fram till frågan. */
  function stillCounts({ song, level, q }) {
    const round = g.songs[song];
    if (!round || !me || G.questionId(round) !== q) return false;
    if (G.isQuiz(round)) return !round.done || Boolean(round.pulls[me.id]);
    return round.pulls[level]?.team === me.id;
  }

  /** Skickar svaret igen tills spelledaren har det. */
  function sendAnswer() {
    const round = sent && me && g?.songs[sent.song];
    if (!round) return;
    if (G.isQuiz(round)) {
      if (!round.done && !round.pulls[me.id]) net.send({ t: 'quiz', team: me.id, ...sent });
    } else if (round.pulls[sent.level]?.answer === null) {
      net.send({ t: 'answer', team: me.id, ...sent });
    }
  }

  /** Visar svarsrutan för en viss fråga, eller döljer den med null. */
  function showForm(question) {
    if (formFor === question) return;
    formFor = question;
    $('answer').hidden = !question;
    $('answer').reset();
    if (question) $('answerInput').focus();
  }

  function pull() {
    if (!g || !me || !joined || pending || G.blockedReason(g, me.id)) return;
    notice = '';
    pending = { id: G.randomId(), song: g.song, level: g.level, since: Date.now() };
    sendPull();
    render();
  }

  function render() {
    const connected = Date.now() - lastHeard < HOST_SILENT;
    $('net').className = 'net ' + (connected || g?.ended ? 'ok' : 'bad');
    $('net').textContent = g?.ended ? 'Spelet är slut' : connected ? `Spel ${code}` : g ? 'Tappade kontakten med spelledaren, försöker igen' : `Söker efter spel ${code}`;

    const playing = Boolean(g && me && joined && !g.ended);
    const done = playing && G.currentSong(g).done;
    $('pick').hidden = !g || Boolean(me) || g.ended;
    $('play').hidden = !playing || done;
    setHTML($('review'), done ? reviewHTML() : '');
    setHTML($('table'), !g?.teams.length ? '' : `<h2>${g.ended ? 'Slutställning' : 'Ställning'}</h2>${standingsHTML(g, me?.id)}`);
    if (!g) {
      return setHTML($('top'), `<p class="wait">Stämmer koden? Spelledaren måste ha sin sida öppen.</p><p><a href="#">Skriv en annan kod</a></p>`);
    }
    if (!playing) {
      setHTML($('top'), '');
      return setHTML($('pickList'), `<ul class="picks">${g.teams.map(t => `<li><button type="button" class="btn" ${teamStyle(t)} data-pick="${esc(t.id)}" data-k="${esc(t.id)}">${esc(t.name)}</button></li>`).join('')}</ul>`);
    }

    const team = G.teamById(g, me.id);
    const waiting = g.kind !== 'bandle' && !G.isQuiz(G.currentSong(g)); // ingen fråga ännu
    const worth = G.currentSong(g).points[g.level];
    setHTML($('top'), `
      <div class="head" ${teamStyle(team)}><h1 class="teamName">${esc(team.name)}</h1><button type="button" class="btn quiet" data-switch data-k="switch">${g.kind === 'bandle' ? 'Byt lag' : 'Byt'}</button></div>
      ${waiting || G.currentSong(g).kind === 'emoji' ? '' : trackHTML(g, false)}
      <p class="level">${roundName(g, g.song)}<strong>${waiting ? '' : done ? 'Rättning' : points(worth)}</strong></p>`);
    if (done) return showForm(null);
    if (waiting) {
      showForm(null);
      setHTML($('question'), '');
      $('brake').hidden = true;
      $('message').textContent = 'Snart kommer första låten';
      return;
    }
    if (G.isQuiz(G.currentSong(g))) return renderQuestion(G.currentSong(g));
    setHTML($('question'), '');

    const winner = pulledTeam(g);
    const reason = G.blockedReason(g, me.id);
    const answeredHere = sent?.song === g.song && sent.level === g.level;
    const mustAnswer = winner?.id === me.id && G.awaitingAnswer(g) && !answeredHere;
    const myAnswer = sent?.song === g.song ? `Ert svar: ${sent.text}` : '';
    let state = 'ready', label = 'Dra', message = notice;
    if (winner?.id === me.id) {
      state = 'mine';
      label = 'Ni drog';
      message = mustAnswer ? '' : G.awaitingAnswer(g) ? 'Skickar svaret…' : myAnswer || 'Svaret är inlämnat';
    } else if (winner) {
      state = 'locked';
      label = 'Låst';
      message = `${winner.name} drog på den här nivån`;
    } else if (reason === 'used') {
      state = 'locked';
      label = 'Låst';
      message = myAnswer || 'Ni har redan dragit i den här låten';
    } else if (pending) {
      state = 'pending';
      label = 'Drar…';
      message = '';
    }
    showForm(mustAnswer ? `${g.song}-${g.level}` : null);
    const brake = $('brake');
    brake.hidden = mustAnswer;
    brake.className = `brake ${state}`;
    brake.disabled = state !== 'ready';
    brake.style.setProperty('--team', /^#[0-9a-f]{6}$/i.test(team.color) ? team.color : '#fff');
    brake.querySelector('.handle').textContent = label;
    $('message').textContent = message;
  }

  function renderQuestion(song) {
    const arrived = song.pulls[me.id];
    const mine = sent?.song === g.song ? sent.text : null;
    setHTML($('question'), promptHTML(song, g.level));
    $('brake').hidden = true;
    showForm(arrived || mine ? null : G.questionId(song));
    const worth = song.kind === 'clip' && arrived ? `, för ${points(arrived.points)}` : '';
    $('message').textContent = arrived ? (mine ? `Ert svar: ${mine}${worth}` : `Svaret är inlämnat${worth}`) : mine ? 'Skickar svaret…' : '';
  }

  function reviewHTML() {
    const song = G.currentSong(g);
    const pulls = Object.values(song.pulls);
    const solution = G.isQuiz(song) ? solutionHTML(song) : '';
    if (!pulls.length) return `${solution}<p class="empty">${solution ? 'Ingen svarade.' : 'Inget lag drog i den här låten.'}</p>`;
    const verdict = p => (p.result === 'right' ? `Rätt, +${esc(p.points)}` : p.result === 'wrong' ? 'Fel' : '');
    return `${solution}<ul class="answers">${pulls.map(p => `<li ${teamStyle(G.teamById(g, p.team))}>${answerHTML(g, p)}
      ${verdict(p) ? `<span class="verdict ${esc(p.result)}">${verdict(p)}</span>` : ''}</li>`).join('')}</ul>`;
  }

  $('answer').addEventListener('submit', e => {
    e.preventDefault();
    const text = e.target.elements.answer.value.trim();
    if (!text) return;
    const song = G.currentSong(g);
    sent = G.isQuiz(song) ? { song: g.song, q: G.questionId(song), text } : { song: g.song, level: g.level, text };
    store.set(answerKey, sent);
    document.activeElement?.blur();
    sendAnswer();
    render();
  });

  // Reagera när fingret går ner, inte när det släpps. Klick finns kvar för tangentbord.
  $('brake').addEventListener('pointerdown', e => { if (e.button === 0) pull(); });
  $('brake').addEventListener('click', pull);

  root.addEventListener('click', e => {
    const pick = e.target.closest('[data-pick]');
    if (pick) {
      const team = G.teamById(g, pick.dataset.pick);
      if (team) join({ id: team.id, name: team.name });
    } else if (e.target.closest('[data-switch]')) {
      me = null;
      joined = false;
      pending = null;
      notice = '';
      store.remove(key);
      forgetAnswer();
      render();
    }
  });

  $('newTeam').addEventListener('submit', e => {
    e.preventDefault();
    const name = G.cleanName(e.target.elements.name.value);
    if (!name) return;
    e.target.reset();
    join(G.teamByName(g, name) ?? { id: G.randomId(), name });
  });

  function join(team) {
    me = { id: team.id, name: team.name };
    joined = Boolean(G.teamById(g, me.id));
    store.set(key, me);
    hello();
    render();
  }

  const timers = [
    setInterval(() => { hello(); render(); }, POLL),
    setInterval(() => {
      sendAnswer();
      if (!pending) return;
      if (Date.now() - pending.since < GIVE_UP) return sendPull();
      pending = null;
      notice = 'Fick inget svar från spelledaren. Försök igen.';
      render();
    }, RESEND),
  ];
  keepAwake();
  render();

  return () => { timers.forEach(clearInterval); net.close(); };
}
