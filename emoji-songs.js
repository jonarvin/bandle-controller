// Frågorna i emojiquizet: [emojis, titel, artist]. Lägg gärna till egna rader.
// Titlar rättas utan hänsyn till skiljetecken, stora bokstäver och det som står i parentes.

const SWEDISH = [
  ['☀️⏰', 'Sommartider', 'Gyllene Tider'],
  ['👧👧📺2️⃣', 'Flickorna på TV2', 'Gyllene Tider'],
  ['🚶🎣', 'Gå & fiska!', 'Gyllene Tider'],
  ['👑🏖️', 'Kung av sand', 'Gyllene Tider'],
  ['👐🏞️', 'Öppna landskap', 'Ulf Lundell'],
  ['⛓️🌪️', 'Fångad av en stormvind', 'Carola'],
  ['🚶‍♂️🎒', 'Vandraren', 'Nordman'],
  ['🧸', 'Teddybjörnen Fredriksson', 'Lasse Berghagen'],
  ['☁️😇🔵', 'Himlen är oskyldigt blå', 'Ted Gärdestad'],
  ['☀️💨💧', 'Sol, vind och vatten', 'Ted Gärdestad'],
  ['🙋🎁🌙', 'Jag vill ha en egen måne', 'Ted Gärdestad'],
  ['💃⏸️', 'Dansa pausa', 'Panetoz'],
  ['🍌🔌', 'Banankontakt', 'Electric Banana Band'],
  ['🤖👩', 'Boten Anna', 'Basshunter'],
  ['😊🟤👀', 'Leende guldbruna ögon', 'Vikingarna'],
  ['🏖️🤏', 'Sommaren är kort', 'Tomas Ledin'],
  ['❓🔥⭐', 'Vem tänder stjärnorna', 'Eva Dahlgren'],
  ['😇🛏️🚪', 'Ängeln i rummet', 'Eva Dahlgren'],
  ['🔓🚪', 'Öppna din dörr', 'Tommy Nilsson'],
  ['💨🤫📛', 'När vindarna viskar mitt namn', 'Roger Pontare'],
  ['🥇➡️🏖️', 'Guldet blev till sand', 'Peter Jöback'],
  ['⚪🐑🐑', 'Bä, bä, vita lamm', 'barnvisa'],
  ['🤏🐸🐸', 'Små grodorna', 'midsommarvisa'],
  ['😉🤏⭐', 'Blinka lilla stjärna', 'barnvisa'],
  ['🕷️🧵🌧️', 'Imse vimse spindel', 'barnvisa'],
  ['🐿️🪑🌲', 'Ekorrn satt i granen', 'barnvisa'],
  ['👩👦🐻🫐', 'Mors lilla Olle', 'barnvisa'],
  ['👋🎅🎅', 'Hej tomtegubbar', 'julvisa'],
  ['3️⃣🍪👨', 'Tre pepparkaksgubbar', 'julvisa'],
  ['👀👩💋🎅', 'Jag såg mamma kyssa tomten', 'julvisa'],
  ['👉👧🐒🐴', 'Här kommer Pippi Långstrump', 'Pippi Långstrump'],
  ['🏴‍☠️👨', 'Sjörövar-Fabbe', 'Pippi Långstrump'],
  ['🐺🎵', 'Vargsången', 'Ronja Rövardotter'],
];

const ENGLISH = [
  ['💃👑', 'Dancing Queen', 'ABBA'],
  ['💰💰💰', 'Money, Money, Money', 'ABBA'],
  ['🙏🎶', 'Thank You for the Music', 'ABBA'],
  ['🆘', 'SOS', 'ABBA'],
  ['🏁3️⃣2️⃣1️⃣', 'The Final Countdown', 'Europe'],
  ['🦸🦸', 'Heroes', 'Måns Zelmerlöw'],
  ['🟣🌧️', 'Purple Rain', 'Prince'],
  ['🕊️😭', 'When Doves Cry', 'Prince'],
  ['💍🔥', 'Ring of Fire', 'Johnny Cash'],
  ['👁️🐯', 'Eye of the Tiger', 'Survivor'],
  ['☂️', 'Umbrella', 'Rihanna'],
  ['🎆', 'Firework', 'Katy Perry'],
  ['🦁🔊', 'Roar', 'Katy Perry'],
  ['🚀👨', 'Rocket Man', 'Elton John'],
  ['🐊🪨', 'Crocodile Rock', 'Elton John'],
  ['🎹👨', 'Piano Man', 'Billy Joel'],
  ['🟡🌊🚢', 'Yellow Submarine', 'The Beatles'],
  ['👧☁️💎', 'Lucy in the Sky with Diamonds', 'The Beatles'],
  ['👉☀️', 'Here Comes the Sun', 'The Beatles'],
  ['🚶☀️', 'Walking on Sunshine', 'Katrina and the Waves'],
  ['🤤🐺', 'Hungry Like the Wolf', 'Duran Duran'],
  ['🌃🤒', 'Night Fever', 'Bee Gees'],
  ['🕺🌕', 'Dancing in the Moonlight', 'Toploader'],
  ['🛣️😈🔥', 'Highway to Hell', 'AC/DC'],
  ['🪜☁️😇', 'Stairway to Heaven', 'Led Zeppelin'],
  ['🍬👶⛏️', "Sweet Child O' Mine", "Guns N' Roses"],
  ['🏨🌴', 'Hotel California', 'Eagles'],
  ['☝️🧱', 'Another Brick in the Wall', 'Pink Floyd'],
  ['👻🚫', 'Ghostbusters', 'Ray Parker Jr.'],
  ['🧟', 'Zombie', 'The Cranberries'],
  ['🌧️👨👨👨', "It's Raining Men", 'The Weather Girls'],
  ['🧊🧊👶', 'Ice Ice Baby', 'Vanilla Ice'],
  ['💋🌹', 'Kiss from a Rose', 'Seal'],
  ['🔙⚫', 'Back to Black', 'Amy Winehouse'],
  ['🚫👩🚫😭', 'No Woman, No Cry', 'Bob Marley'],
  ['🦁😴🌙', 'The Lion Sleeps Tonight', 'The Tokens'],
  ['🕶️🌃', 'Sunglasses at Night', 'Corey Hart'],
  ['💔🏨', 'Heartbreak Hotel', 'Elvis Presley'],
  ['😈🥸', "(You're the) Devil in Disguise", 'Elvis Presley'],
  ['🔵👞', 'Blue Suede Shoes', 'Elvis Presley'],
  ['🔴🔴🍷', 'Red Red Wine', 'UB40'],
  ['💨🌊', 'Smoke on the Water', 'Deep Purple'],
  ['🌉😟🌊', 'Bridge over Troubled Water', 'Simon & Garfunkel'],
  ['🍉🍬', 'Watermelon Sugar', 'Harry Styles'],
  ['🧨', 'Dynamite', 'BTS'],
  ['👨🪞', 'Man in the Mirror', 'Michael Jackson'],
  ['🏠🌅', 'House of the Rising Sun', 'The Animals'],
  ['👧👧🎉', 'Girls Just Want to Have Fun', 'Cyndi Lauper'],
  ['🏃⬆️⛰️', 'Running Up That Hill', 'Kate Bush'],
  ['🥶🧊', 'Cold as Ice', 'Foreigner'],
  ['☣️', 'Toxic', 'Britney Spears'],
  ['🃏😐', 'Poker Face', 'Lady Gaga'],
  ['📞🤷', 'Call Me Maybe', 'Carly Rae Jepsen'],
  ['🏎️💨', 'Fast Car', 'Tracy Chapman'],
  ['🔥⬇️🏠', 'Burning Down the House', 'Talking Heads'],
  ['🏠🛣️🌾', 'Take Me Home, Country Roads', 'John Denver'],
  ['👎🌕⬆️', 'Bad Moon Rising', 'Creedence Clearwater Revival'],
  ['🎨⚫', 'Paint It Black', 'The Rolling Stones'],
  ['🚲🏁', 'Bicycle Race', 'Queen'],
  ['🛣️💔💤', 'Boulevard of Broken Dreams', 'Green Day'],
  ['🟡', 'Yellow', 'Coldplay'],
  ['⭐👨', 'Starman', 'David Bowie'],
  ['👶🦈', 'Baby Shark', 'Pinkfong'],
  ['❓🐶🚪', 'Who Let the Dogs Out', 'Baha Men'],
  ['✈️🌙', 'Fly Me to the Moon', 'Frank Sinatra'],
  ['👋', 'Hello', 'Adele'],
];

const withoutParens = title => title.replace(/\(.*?\)/g, ' ').trim();

const question = language => ([emojis, title, artist]) => {
  const words = withoutParens(title).split(/\s+/).filter(w => /[\p{L}\p{N}]/u.test(w)).length;
  return { emojis, title, artist, hint: `${language} titel, ${words} ord` };
};

export const QUESTIONS = [...SWEDISH.map(question('Svensk')), ...ENGLISH.map(question('Engelsk'))];

/** Slumpar en fråga som inte är använd. Är alla använda får vilken som helst komma igen. */
export function pickQuestion(used) {
  const fresh = QUESTIONS.filter(q => !used.includes(q.emojis));
  const pool = fresh.length ? fresh : QUESTIONS;
  return pool[Math.floor(Math.random() * pool.length)];
}

// ---- Rättning ----

const normalize = text => String(text).toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
  .replace(/['’]/g, '').replace(/&/g, ' and ')
  .split(/[^\p{L}\p{N}]+/u).filter(w => w && !['and', 'och', 'the'].includes(w)).join('');

function distance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return row[b.length];
}

/** Förslag på rättning: tål småfel i stavningen och att artisten står med. */
export function isRight(answer, title, artist) {
  const given = normalize(answer);
  const by = normalize(artist);
  return [title, withoutParens(title)].map(normalize).some(t => {
    const slack = t.length < 5 ? 0 : t.length < 9 ? 1 : 2;
    return [t, t + by, by + t].some(right => distance(given, right) <= slack);
  });
}
