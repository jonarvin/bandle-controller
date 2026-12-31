// Hittar en låts 30 sekunder långa förhandslyssning, först hos Apple och annars hos Deezer.
// Ingen av dem kräver nyckel. Apple nekar ibland anrop om det blir många, därför finns reserven.
import { sameTitle, sameArtist } from './answers.js';

const TIMEOUT = 6000;
const RETRY_AFTER = 700;
const UNWANTED = /\b(live|karaoke|remix|instrumental|cover|tribute|sped up|slowed|acoustic|medley|mix)\b/i;

/** Tar bara emot adresser som hör till tjänsten själv. */
const from = domains => url => (new RegExp(`^https://([a-z0-9-]+\\.)*(${domains})/`, 'i').test(url ?? '') ? url : '');
const apple = from('apple\\.com|mzstatic\\.com');
const deezer = from('deezer\\.com|dzcdn\\.net');

const SOURCES = [
  {
    name: 'Apple Music',
    url: term => `https://itunes.apple.com/search?${new URLSearchParams({ term, country: 'SE', media: 'music', entity: 'song', limit: '25' })}`,
    read: data => data.results?.map(r => ({
      title: r.trackName, artist: r.artistName, album: r.collectionName,
      preview: apple(r.previewUrl), link: apple(r.trackViewUrl), artwork: apple(r.artworkUrl100).replace('100x100', '300x300'),
    })),
  },
  {
    name: 'Deezer',
    url: term => `https://api.deezer.com/search?${new URLSearchParams({ q: term, limit: '25', output: 'jsonp' })}`,
    read: data => data.data?.map(r => ({
      title: r.title, artist: r.artist?.name, album: r.album?.title,
      preview: deezer(r.preview), link: deezer(r.link), artwork: deezer(r.album?.cover_medium),
    })),
  },
];

/** Båda tillåter anrop från andra sidor genom JSONP, alltså ett script som kallar på en funktion. */
function jsonp(url) {
  return new Promise((resolve, reject) => {
    const name = 'clip_' + Math.random().toString(36).slice(2);
    const script = document.createElement('script');
    const finish = (settle, value) => {
      clearTimeout(timer);
      window[name] = () => {}; // ett sent svar ska inte ge fel
      script.remove();
      settle(value);
    };
    const timer = setTimeout(() => finish(reject, new Error('timeout')), TIMEOUT);
    window[name] = data => finish(resolve, data);
    script.onerror = () => finish(reject, new Error('network'));
    script.src = `${url}&callback=${name}`;
    document.head.append(script);
  });
}

async function search(source, term) {
  const attempt = async () => {
    const results = source.read(await jsonp(source.url(term)));
    if (!results) throw new Error('unexpected answer');
    return results;
  };
  try {
    return await attempt();
  } catch {
    await new Promise(resolve => setTimeout(resolve, RETRY_AFTER));
    return attempt();
  }
}

/** Rätt inspelning av låten, helst inte från en livesamling eller liknande. */
export function bestMatch(results, { title, artist }) {
  const hits = results.filter(r => r.preview && sameTitle(r.title, title) && sameArtist(r.artist, artist) && !UNWANTED.test(r.title));
  return hits.find(r => !UNWANTED.test(r.album ?? '')) ?? hits[0] ?? null;
}

/** Ger { preview, artwork, link, source }, eller null om låten inte finns. Kastar fel om ingen tjänst svarar. */
export async function findClip(song) {
  let answered = false;
  for (const source of SOURCES) {
    try {
      const hit = bestMatch(await search(source, `${song.title} ${song.artist}`), song);
      answered = true;
      if (hit) return { preview: hit.preview, artwork: hit.artwork, link: hit.link, source: source.name };
    } catch { /* prova nästa tjänst */ }
  }
  if (!answered) throw new Error('no source answered');
  return null;
}
