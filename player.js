// Lagets vy på mobilen. Visar en kopia av spelledarens läge och skickar drag.
import * as G from './game.js';
import { connect } from './net.js';
import { esc, points, setHTML, teamStyle, trackHTML, standingsHTML, pulledTeam, store, keepAwake } from './ui.js';

const POLL = 4000;        // hör av oss så att spelledaren vet att vi är kvar
const HOST_SILENT = 10000;
const RESEND = 600;
const GIVE_UP = 10000;

export function startPlayer(root, code) {
  const key = `bandle-controller.team.${code}`;
  let g = null;
  let me = store.get(key);   // { id, name }
  let joined = false;        // har spelledaren bekräftat laget?
  let pending = null;        // { id, song, level, since }
  let notice = '';
  let lastHeard = 0;

  root.innerHTML = `
    <div class="player">
      <p id="net" class="net" role="status"></p>
      <div id="top"></div>
      <section id="pick" hidden>
        <h1>Vilket lag är ni?</h1>
        <div id="pickList"></div>
        <form id="newTeam" class="inline">
          <input name="name" maxlength="24" placeholder="Nytt lag" aria-label="Namn på nytt lag" autocomplete="off" required>
          <button class="btn primary">Gå med</button>
        </form>
      </section>
      <section id="play" hidden>
        <button type="button" id="brake" class="brake"><span class="rod"></span><span class="handle"></span></button>
        <p id="message" class="message" role="status"></p>
      </section>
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
    if (pending) {
      const moved = pending.song !== g.song || pending.level !== g.level;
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
    $('pick').hidden = !g || Boolean(me) || g.ended;
    $('play').hidden = !playing;
    setHTML($('table'), !g?.teams.length ? '' : `<h2>${g.ended ? 'Slutställning' : 'Ställning'}</h2>${standingsHTML(g, me?.id)}`);
    if (!g) {
      return setHTML($('top'), `<p class="wait">Stämmer koden? Spelledaren måste ha sin sida öppen.</p><p><a href="#">Skriv en annan kod</a></p>`);
    }
    if (!playing) {
      setHTML($('top'), '');
      return setHTML($('pickList'), `<ul class="picks">${g.teams.map(t => `<li><button type="button" class="btn" ${teamStyle(t)} data-pick="${esc(t.id)}" data-k="${esc(t.id)}">${esc(t.name)}</button></li>`).join('')}</ul>`);
    }

    const team = G.teamById(g, me.id);
    const worth = G.currentSong(g).points[g.level];
    setHTML($('top'), `
      <div class="head" ${teamStyle(team)}><h1 class="teamName">${esc(team.name)}</h1><button type="button" class="btn quiet" data-switch data-k="switch">Byt lag</button></div>
      ${trackHTML(g, false)}
      <p class="level">Låt ${g.song + 1}<strong>${points(worth)}</strong></p>`);

    const winner = pulledTeam(g);
    const reason = G.blockedReason(g, me.id);
    const result = G.currentPull(g)?.result;
    let state = 'ready', label = 'Dra', message = notice;
    if (winner?.id === me.id) {
      state = 'mine';
      label = 'Ni drog';
      message = result === 'right' ? `Rätt! ${points(worth)}` : result === 'wrong' ? 'Fel svar' : 'Ge ert svar till spelledaren';
    } else if (winner) {
      state = 'locked';
      label = 'Låst';
      message = `${winner.name} drog på den här nivån`;
    } else if (reason === 'used') {
      state = 'locked';
      label = 'Låst';
      message = 'Ni har redan dragit i den här låten';
    } else if (pending) {
      state = 'pending';
      label = 'Drar…';
      message = '';
    }
    const brake = $('brake');
    brake.className = `brake ${state}`;
    brake.disabled = state !== 'ready';
    brake.style.setProperty('--team', /^#[0-9a-f]{6}$/i.test(team.color) ? team.color : '#fff');
    brake.querySelector('.handle').textContent = label;
    $('message').textContent = message;
  }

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
