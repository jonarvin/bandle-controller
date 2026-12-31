import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../game.js';
import { QUESTIONS } from '../emoji-songs.js';
import { pickUnused, isRight } from '../answers.js';

const Q = { emojis: '💃👑', title: 'Dancing Queen', artist: 'ABBA', hint: 'Engelsk titel, 2 ord' };

function setup() {
  const g = G.newGame('emoji', 'TEST');
  G.addTeam(g, 'A', 'a');
  G.addTeam(g, 'B', 'b');
  G.startEmoji(g, Q);
  return g;
}

test('frågorna är unika och rättar bara sin egen titel', () => {
  assert.equal(new Set(QUESTIONS.map(q => q.emojis)).size, QUESTIONS.length);
  for (const q of QUESTIONS) {
    const matches = QUESTIONS.filter(other => isRight(q.title, other.title, other.artist));
    assert.deepEqual(matches.map(m => m.title), [q.title]);
  }
});

test('rättningen tål stavfel, skiljetecken och artist men inte fel låt', () => {
  const ok = (answer, title, artist = 'X') => assert.equal(isRight(answer, title, artist), true, answer);
  const no = (answer, title, artist = 'X') => assert.equal(isRight(answer, title, artist), false, answer);
  ok('dansing queen', 'Dancing Queen');
  ok('ABBA - Dancing Queen', 'Dancing Queen', 'ABBA');
  ok('ga och fiska', 'Gå & fiska!');
  ok('final countdown', 'The Final Countdown');
  ok('devil in disguise', "(You're the) Devil in Disguise");
  ok('its raining men', "It's Raining Men");
  no('Yellow Submarine', 'Yellow', 'Coldplay');
  no('Waterloo', 'Dancing Queen', 'ABBA');
  no('ABBA', 'SOS', 'ABBA');
});

test('alla lag svarar en gång var, och ingen kan dra', () => {
  const g = setup();
  assert.equal(g.songs.length, 1);
  assert.equal(G.pull(g, 'a'), false);
  assert.equal(G.answerOpen(g, 'a', '🧟', 'Zombie'), false);
  assert.equal(G.answerOpen(g, 'a', Q.emojis, 'dancing quen'), true);
  assert.equal(G.answerOpen(g, 'a', Q.emojis, 'Waterloo'), false);
  assert.equal(G.allAnswered(g), false);
  assert.equal(G.answerOpen(g, 'b', Q.emojis, 'Waterloo'), true);
  assert.equal(G.allAnswered(g), true);
  G.finishSong(g);
  assert.deepEqual([G.score(g, 'a'), G.score(g, 'b')], [2, 0]);
  G.judge(g, 'b', 'right');
  assert.equal(G.score(g, 'b'), 2);
});

test('mobilerna får varken titel eller svar i förväg', () => {
  const g = setup();
  G.answerOpen(g, 'a', Q.emojis, 'Hemligt');
  const before = JSON.stringify(G.publicView(g));
  assert.ok(!/Dancing|ABBA|Hemligt/.test(before));
  assert.ok(before.includes(Q.emojis));
  G.finishSong(g);
  assert.match(JSON.stringify(G.publicView(g)), /Dancing Queen/);
});

test('nästa fråga kommer först när den förra är rättad', () => {
  const g = setup();
  G.setEmojiPoints(g, 4);
  G.answerOpen(g, 'a', Q.emojis, 'Dancing Queen');
  assert.equal(G.startEmoji(g, Q), false);
  G.finishSong(g);
  assert.equal(G.startEmoji(g, Q), true);
  assert.equal(g.songs.length, 2);
  assert.equal(G.score(g, 'a'), 4);
  G.gotoSong(g, 0);
  assert.equal(g.level, 0);
});

test('sparade Bandle-spel med emojifrågor i sig går att fortsätta', () => {
  const g = setup();
  G.answerOpen(g, 'a', Q.emojis, 'Dancing Queen');
  G.finishSong(g);
  G.startEmoji(g, Q);
  delete g.kind;
  G.upgrade(g);
  assert.equal(g.kind, 'bandle');
  assert.equal(G.isQuiz(G.currentSong(g)), false);
  assert.equal(G.score(g, 'a'), 2);
  assert.equal(G.pull(g, 'a'), true);
});

test('använda frågor kommer inte igen förrän alla är slut', () => {
  const all = QUESTIONS.map(q => q.emojis);
  assert.equal(pickUnused(QUESTIONS, all.slice(1), q => q.emojis).emojis, all[0]);
  assert.ok(pickUnused(QUESTIONS, all, q => q.emojis));
});
