import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../game.js';
import { QUESTIONS, pickQuestion, isRight } from '../emoji-songs.js';

const Q = { emojis: '💃👑', title: 'Dancing Queen', artist: 'ABBA', hint: 'Engelsk titel, 2 ord' };

function setup() {
  const g = G.newGame('TEST');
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
  assert.equal(G.answerEmoji(g, 'a', '🧟', 'Zombie'), false);
  assert.equal(G.answerEmoji(g, 'a', Q.emojis, 'dancing quen'), true);
  assert.equal(G.answerEmoji(g, 'a', Q.emojis, 'Waterloo'), false);
  assert.equal(G.allAnswered(g), false);
  assert.equal(G.answerEmoji(g, 'b', Q.emojis, 'Waterloo'), true);
  assert.equal(G.allAnswered(g), true);
  G.finishSong(g);
  assert.deepEqual([G.score(g, 'a'), G.score(g, 'b')], [2, 0]);
  G.judge(g, 'b', 'right');
  assert.equal(G.score(g, 'b'), 2);
});

test('mobilerna får varken titel eller svar i förväg', () => {
  const g = setup();
  G.answerEmoji(g, 'a', Q.emojis, 'Hemligt');
  const before = JSON.stringify(G.publicView(g));
  assert.ok(!/Dancing|ABBA|Hemligt/.test(before));
  assert.ok(before.includes(Q.emojis));
  G.finishSong(g);
  assert.match(JSON.stringify(G.publicView(g)), /Dancing Queen/);
});

test('byte mellan Bandle och emojiquiz', () => {
  const g = setup();
  G.startBandle(g);
  assert.equal(g.songs.length, 1);
  G.pull(g, 'a');
  assert.equal(G.startEmoji(g, Q), false);
  G.answer(g, 'a', 0, 0, 'x');
  G.gotoLevel(g, 4);
  G.finishSong(g);
  assert.equal(G.startEmoji(g, Q), false);
  G.judge(g, 0, 'right');
  assert.equal(G.startEmoji(g, Q), true);
  assert.equal(g.songs.length, 2);
  G.setPoints(g, [5, 3]);
  assert.deepEqual(G.currentSong(g).points, [2]);
  G.setEmojiPoints(g, 4);
  G.answerEmoji(g, 'a', Q.emojis, 'Dancing Queen');
  G.finishSong(g);
  assert.equal(G.score(g, 'a'), 14);
  G.gotoSong(g, 0);
  G.gotoSong(g, 1);
  assert.equal(g.level, 0);
});

test('använda frågor kommer inte igen förrän alla är slut', () => {
  const all = QUESTIONS.map(q => q.emojis);
  assert.equal(pickQuestion(all.slice(1)).emojis, all[0]);
  assert.ok(pickQuestion(all));
});
