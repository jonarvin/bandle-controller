import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../game.js';
import { SONGS } from '../clip-songs.js';
import { bestMatch } from '../find-clip.js';

const SONG = { title: 'Waterloo', artist: 'ABBA', preview: 'https://audio-ssl.itunes.apple.com/hemlig.m4a', artwork: 'https://is1-ssl.mzstatic.com/omslag.jpg', link: 'https://music.apple.com/x' };

function setup() {
  const g = G.newGame('clip', 'TEST');
  for (const id of ['a', 'b', 'c']) G.addTeam(g, id, id);
  return g;
}

test('poängen beror på hur mycket laget hört när det svarade', () => {
  const g = setup();
  G.startClip(g, SONG);
  const id = G.currentSong(g).id;
  G.answerQuiz(g, 'a', id, 'waterlo');
  G.gotoLevel(g, 1);
  G.gotoLevel(g, 3);
  G.answerQuiz(g, 'b', id, 'ABBA Waterloo');
  G.answerQuiz(g, 'c', id, 'Mamma Mia');
  assert.equal(G.answerQuiz(g, 'a', id, 'Waterloo'), false);
  G.finishSong(g);
  assert.deepEqual(['a', 'b', 'c'].map(t => G.score(g, t)), [10, 4, 0]);
});

test('det går inte att backa till en kortare snutt', () => {
  const g = setup();
  G.startClip(g, SONG);
  G.finishSong(g);
  G.startClip(g, SONG);
  G.gotoLevel(g, 2);
  G.gotoLevel(g, 0);
  assert.equal(g.level, 2);
  G.gotoSong(g, 0);
  G.gotoSong(g, 1);
  assert.equal(g.level, 2);
});

test('ingen kan dra, inte ens innan första låten hämtats', () => {
  const g = setup();
  assert.equal(G.pull(g, 'a'), false);
  G.startClip(g, SONG);
  assert.equal(g.songs.length, 1);
  assert.equal(G.pull(g, 'a'), false);
});

test('mobilerna får inte veta låten i förväg', () => {
  const g = setup();
  G.startClip(g, SONG);
  assert.ok(!/Waterloo|ABBA|hemlig|omslag|music\.apple/.test(JSON.stringify(G.publicView(g))));
});

test('tider tolkas med komma eller punkt och måste stiga', () => {
  assert.deepEqual(G.parseSeconds('0,5  1 2'), [0.5, 1, 2]);
  assert.deepEqual(G.parseSeconds('0.5, 1, 2.25'), [0.5, 1, 2.25]);
  for (const bad of ['', '2 1', '0 1', '1 26', '1 x']) assert.equal(G.parseSeconds(bad), null, bad);
});

test('nya nivåer gäller från nästa låt', () => {
  const g = setup();
  G.startClip(g, SONG);
  G.setClipLevels(g, [3, 1], [1, 4]);
  assert.equal(G.currentSong(g).points.length, 5);
  G.finishSong(g);
  G.startClip(g, SONG);
  assert.deepEqual([G.currentSong(g).points, G.currentSong(g).seconds], [[3, 1], [1, 4]]);
});

test('rätt inspelning väljs ur sökresultatet', () => {
  const r = (title, artist, preview, album = 'Album') => ({ title, artist, album, preview });
  const pick = (song, ...results) => bestMatch(results, song)?.preview;
  assert.equal(pick(SONG, r('Waterloo (Karaoke)', 'ABBA', '1'), r('Waterloo', 'Coverbandet', '2'), r('Waterloo (Live)', 'ABBA', '3'),
    r('Waterloo', 'ABBA', '4', 'Live at Wembley'), r('Waterloo - Remastered', 'ABBA', '5')), '5');
  assert.equal(pick({ title: 'Uptown Funk', artist: 'Mark Ronson' }, r('Uptown Funk (feat. Bruno Mars)', 'Mark Ronson', '1')), '1');
  assert.equal(pick(SONG, r('Waterloo', 'ABBA', '')), undefined);
});

test('låtlistan har inga dubbletter', () => {
  assert.equal(new Set(SONGS.map(s => `${s.title} ${s.artist}`)).size, SONGS.length);
});
