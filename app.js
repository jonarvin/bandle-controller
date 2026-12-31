import { startHost, savedGame } from './host.js';
import { startPlayer } from './player.js';
import { GAMES, esc } from './ui.js';

const root = document.getElementById('app');

function route() {
  const code = location.hash.match(/^#spel=([a-z]{4})$/i)?.[1].toUpperCase();
  if (code) return startPlayer(root, code);
  if (location.hash === '#emoji') return startHost(root, 'emoji');
  if (location.hash === '#clip') return startHost(root, 'clip');
  if (location.hash === '#bandle' || location.hash === '#styr') return startHost(root, 'bandle');
  startPage();
}

function startPage() {
  const card = (kind, icon, text) => {
    const saved = savedGame(kind);
    return `<section class="panel" data-game="${kind}">
        <p class="gameIcon" aria-hidden="true">${icon}</p>
        <h2>${GAMES[kind]}</h2>
        <p>${text}</p>
        <a class="btn primary" href="#${kind}">${saved ? `Fortsätt spel ${esc(saved.code)}` : 'Starta nytt spel'}</a>
      </section>`;
  };
  root.innerHTML = `
    <div class="start">
      <section>
        <h1>Tre musikspel för lag</h1>
        <p class="lead">En styr spelet från datorn, och lagen svarar på mobilen.</p>
      </section>
      <section class="panel">
        <h2>Gå med i ett spel</h2>
        <form id="join" class="inline">
          <input name="code" class="codeInput" maxlength="4" pattern="[A-Za-z]{4}" title="Fyra bokstäver" placeholder="Kod" aria-label="Spelets kod" autocomplete="off" autocapitalize="characters" required>
          <button class="btn primary">Gå med</button>
        </form>
      </section>
      ${card('bandle', '🚨', 'Lyssna på Bandle och dra i bromsen. Ett lag kan dra per nivå, och ju tidigare ni drar desto mer är svaret värt.')}
      ${card('emoji', '💃👑', 'Lista ut låttiteln bakom emojisarna. Alla lag svarar på varje fråga.')}
      ${card('clip', '🎧', 'Känn igen låten på en halv sekund och dra före de andra. Ju mer ni behöver höra, desto färre poäng.')}
    </div>`;
  root.querySelector('#join').addEventListener('submit', e => {
    e.preventDefault();
    location.hash = `spel=${e.target.elements.code.value.toUpperCase()}`;
  });
}

// Varje vy har egna anslutningar och timers, så börja om från en ren sida vid byte.
addEventListener('hashchange', () => location.reload());
route();
