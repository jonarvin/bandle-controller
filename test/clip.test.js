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

/** Spelar igenom låten utan att någon drar. */
function play(g) {
  G.gotoLevel(g, G.currentSong(g).points.length - 1);
  G.finishSong(g);
}

test('bara ett lag per nivå, och poängen beror på hur mycket som hörts', () => {
  const g = setup();
  G.startClip(g, SONG);
  assert.equal(G.pull(g, 'a'), true);
  assert.equal(G.pull(g, 'b'), false);
  G.gotoLevel(g, 1);
  assert.equal(g.level, 0, 'väntar på svaret');
  G.answer(g, 'a', 0, 0, 'Mamma Mia');
  G.gotoLevel(g, 2);
  assert.equal(G.blockedReason(g, 'a'), 'used');
  assert.equal(G.canFinish(g), false);
  G.pull(g, 'b');
  G.answer(g, 'b', 0, 2, 'waterlo');
  G.gotoLevel(g, 3);
  G.pull(g, 'c');
  G.answer(g, 'c', 0, 3, '');
  assert.equal(G.canFinish(g), true, 'alla lag har dragit');
  G.finishSong(g);
  assert.deepEqual(['a', 'b', 'c'].map(t => G.score(g, t)), [0, 6, 0]);
});

test('sparad låt där alla fick svara avslutas', () => {
  const g = setup();
  G.startClip(g, SONG);
  G.currentSong(g).pulls = { a: { team: 'a', points: 8, answer: 'Waterloo', result: null } };
  G.upgrade(g);
  assert.equal(G.currentSong(g).done, true);
  assert.equal(G.score(g, 'a'), 8);
});

test('det går inte att backa till en kortare snutt', () => {
  const g = setup();
  G.startClip(g, SONG);
  play(g);
  G.startClip(g, SONG);
  G.gotoLevel(g, 2);
  G.gotoLevel(g, 0);
  assert.equal(g.level, 2);
  G.gotoSong(g, 0);
  G.gotoSong(g, 1);
  assert.equal(g.level, 2);
});

test('ingen kan dra innan första låten hämtats', () => {
  const g = setup();
  assert.equal(G.pull(g, 'a'), false);
  G.startClip(g, SONG);
  assert.equal(g.songs.length, 1);
  assert.equal(G.pull(g, 'a'), true);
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
  play(g);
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
