import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../game.js';

function setup(...names) {
  const g = G.newGame('bandle', 'TEST');
  names.forEach(n => G.addTeam(g, n, n));
  return g;
}

/** Drar och lämnar in ett svar direkt. */
function draw(g, team, text = 'svar') {
  return G.pull(g, team) && G.answer(g, team, g.song, g.level, text);
}

test('bara ett lag kan dra per nivå', () => {
  const g = setup('A', 'B');
  assert.equal(G.pull(g, 'A'), true);
  assert.equal(G.pull(g, 'B'), false);
  assert.equal(G.currentPull(g).team, 'A');
  G.answer(g, 'A', 0, 0, 'svar');
  G.gotoLevel(g, 1);
  assert.equal(G.pull(g, 'B'), true);
});

test('ett sent tryck räknas inte på nästa nivå eller låt', () => {
  const g = setup('A');
  G.gotoLevel(g, 1);
  assert.equal(G.pull(g, 'A', 0, 0), false);
  G.gotoSong(g, 1);
  assert.equal(G.pull(g, 'A', 0, 0), false);
  assert.equal(G.pull(g, 'A', 1, 0), true);
});

test('ett drag per låt kan stängas av', () => {
  const g = setup('A');
  draw(g, 'A');
  G.gotoLevel(g, 1);
  assert.equal(G.blockedReason(g, 'A'), 'used');
  g.oncePerSong = false;
  assert.equal(G.pull(g, 'A'), true);
});

test('rätt ger nivåns poäng, och rättningen går att ändra', () => {
  const g = setup('A', 'B');
  G.gotoLevel(g, 2);
  draw(g, 'A');
  assert.equal(G.score(g, 'A'), 0);
  G.judge(g, 2, 'right');
  assert.equal(G.score(g, 'A'), 6);
  G.judge(g, 2, 'wrong');
  assert.equal(G.score(g, 'A'), 0);
  G.judge(g, 2, 'wrong');
  assert.equal(G.currentPull(g).result, null);
  G.judge(g, 2, 'right');
  G.undoPull(g, 2);
  assert.equal(G.score(g, 'A'), 0);
});

test('två lag kan få poäng på olika nivåer i samma låt', () => {
  const g = setup('A', 'B');
  draw(g, 'A');
  G.gotoLevel(g, 3);
  draw(g, 'B');
  G.judge(g, 0, 'right');
  G.judge(g, 3, 'right');
  assert.deepEqual(G.standings(g).map(t => [t.id, t.score, t.place]), [['A', 10, 1], ['B', 4, 2]]);
});

test('delad placering', () => {
  const g = setup('A', 'B', 'C');
  G.adjustScore(g, 'C', -1);
  assert.deepEqual(G.standings(g).map(t => t.place), [1, 1, 3]);
});

test('ändrade poäng rör inte en påbörjad låt', () => {
  const g = setup('A');
  draw(g, 'A');
  G.judge(g, 0, 'right');
  G.setPoints(g, [5, 3]);
  assert.equal(G.score(g, 'A'), 10);
  assert.equal(G.currentSong(g).points.length, 5);
  G.gotoSong(g, 1);
  assert.deepEqual(G.currentSong(g).points, [5, 3]);
});

test('färre nivåer flyttar tillbaka en öppen låt till sista nivån', () => {
  const g = setup('A');
  G.gotoLevel(g, 4);
  G.setPoints(g, [5, 3]);
  assert.equal(g.level, 1);
});

test('lagnamn måste vara unika och inte tomma', () => {
  const g = setup('Loket');
  assert.equal(G.addTeam(g, '  loket '), false);
  assert.equal(G.addTeam(g, '   '), false);
  assert.equal(G.addTeam(g, 'Vagnen', 'v'), true);
  assert.equal(G.renameTeam(g, 'v', 'LOKET'), false);
  assert.equal(G.renameTeam(g, 'v', 'VAGNEN'), true);
});

test('borttaget lag frigör sina nivåer', () => {
  const g = setup('A', 'B');
  draw(g, 'A');
  G.removeTeam(g, 'A');
  assert.equal(G.pull(g, 'B'), true);
});

test('gå tillbaka till en tidigare låt', () => {
  const g = setup('A');
  G.gotoLevel(g, 2);
  draw(g, 'A');
  G.gotoSong(g, 1);
  assert.equal(g.level, 0);
  G.gotoSong(g, 0);
  assert.equal(g.level, 2);
  assert.equal(g.songs.length, 2);
  G.gotoSong(g, 5);
  assert.equal(g.song, 0);
});

test('poänglista tolkas', () => {
  assert.deepEqual(G.parsePoints('10, 8 6;4'), [10, 8, 6, 4]);
  assert.equal(G.parsePoints('10, x'), null);
  assert.equal(G.parsePoints(''), null);
  assert.equal(G.parsePoints('-3'), null);
});

test('nollställning behåller lagen', () => {
  const g = setup('A');
  draw(g, 'A');
  G.judge(g, 0, 'right');
  G.adjustScore(g, 'A', 3);
  G.restart(g);
  assert.equal(g.teams.length, 1);
  assert.equal(G.score(g, 'A'), 0);
});

test('nivån väntar tills laget svarat, och svaret går inte att ändra', () => {
  const g = setup('A', 'B');
  G.pull(g, 'A');
  G.gotoLevel(g, 1);
  assert.equal(g.level, 0);
  assert.equal(G.answer(g, 'B', 0, 0, 'Fel lag'), false);
  assert.equal(G.answer(g, 'A', 0, 0, '  Dancing   Queen '), true);
  assert.equal(G.answer(g, 'A', 0, 0, 'Waterloo'), false);
  assert.equal(G.currentPull(g).answer, 'Dancing Queen');
  G.gotoLevel(g, 1);
  assert.equal(g.level, 1);
});

test('låten rättas först efter sista nivån eller när alla lag dragit', () => {
  const g = setup('A', 'B');
  draw(g, 'A');
  assert.equal(G.canFinish(g), false);
  G.gotoLevel(g, 4);
  assert.equal(G.canFinish(g), true);
  G.gotoLevel(g, 1);
  draw(g, 'B', '');
  assert.equal(G.canFinish(g), true);
  G.finishSong(g);
  assert.equal(G.blockedReason(g, 'A'), 'done');
  assert.equal(G.currentSong(g).pulls[1].result, 'wrong');
  assert.equal(G.allJudged(G.currentSong(g)), false);
});

test('mobilerna får inte se svaren förrän låten rättas', () => {
  const g = setup('A');
  G.pull(g, 'A');
  assert.equal(G.publicView(g).songs[0].pulls[0].answer, null);
  G.answer(g, 'A', 0, 0, 'Hemligt');
  assert.ok(!JSON.stringify(G.publicView(g)).includes('Hemligt'));
  G.finishSong(g);
  assert.ok(JSON.stringify(G.publicView(g)).includes('Hemligt'));
});

test('sparade spel från innan svaren fanns går att fortsätta', () => {
  const g = setup('A');
  g.songs = [{ points: [10], pulls: { 0: { team: 'A', points: 10, result: 'right' } } }, { points: [10, 8], pulls: {} }];
  g.song = 1;
  G.upgrade(g);
  assert.deepEqual(g.songs.map(s => s.done), [true, false]);
  G.gotoSong(g, 0);
  G.gotoSong(g, 1);
  assert.equal(g.song, 1);
  assert.equal(G.score(g, 'A'), 10);
});
