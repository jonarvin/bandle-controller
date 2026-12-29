import { startHost, savedGame } from './host.js';
import { startPlayer } from './player.js';
import { esc } from './ui.js';

const root = document.getElementById('app');

function route() {
  const code = location.hash.match(/^#spel=([a-z]{4})$/i)?.[1].toUpperCase();
  if (code) return startPlayer(root, code);
  if (location.hash === '#styr') return startHost(root);
  startPage();
}

function startPage() {
  const saved = savedGame();
  root.innerHTML = `
    <div class="start">
      <section>
        <h1>Vem drar i bromsen först?</h1>
        <p class="lead">Spela Bandle och emojiquiz i lag. I Bandle kan ett lag dra per nivå, och ju tidigare ni drar desto mer är svaret värt.</p>
      </section>
      <section class="panel">
        <h2>Gå med i ett spel</h2>
        <form id="join" class="inline">
          <input name="code" class="codeInput" maxlength="4" pattern="[A-Za-z]{4}" title="Fyra bokstäver" placeholder="Kod" aria-label="Spelets kod" autocomplete="off" autocapitalize="characters" required>
          <button class="btn primary">Gå med</button>
        </form>
      </section>
      <section class="panel">
        <h2>Styr ett spel</h2>
        <p>Registrera lagen, byt nivå och rätta svaren. Gör det helst på en dator.</p>
        <a class="btn ${saved ? 'primary' : ''}" href="#styr">${saved ? `Fortsätt spel ${esc(saved.code)}` : 'Starta nytt spel'}</a>
      </section>
    </div>`;
  root.querySelector('#join').addEventListener('submit', e => {
    e.preventDefault();
    location.hash = `spel=${e.target.elements.code.value.toUpperCase()}`;
  });
}

// Varje vy har egna anslutningar och timers, så börja om från en ren sida vid byte.
addEventListener('hashchange', () => location.reload());
route();
