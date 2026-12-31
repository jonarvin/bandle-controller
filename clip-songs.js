// Låtarna i Snutten: [titel, artist]. Lägg gärna till egna rader.
// Ljudet hämtas från Apple eller Deezer när låten spelas. Hittas den inte där hoppas den över.

export const SONGS = [
  // Svenska
  ['Sommartider', 'Gyllene Tider'], ['Gå & fiska!', 'Gyllene Tider'], ['När vi två blir en', 'Gyllene Tider'],
  ['Öppna landskap', 'Ulf Lundell'], ['Främling', 'Carola'], ['Fångad av en stormvind', 'Carola'],
  ['Sol, vind och vatten', 'Ted Gärdestad'], ['Jag vill ha en egen måne', 'Ted Gärdestad'],
  ['Dansa pausa', 'Panetoz'], ['Boten Anna', 'Basshunter'], ['Sommaren är kort', 'Tomas Ledin'],
  ['Vem tänder stjärnorna', 'Eva Dahlgren'], ['Vandraren', 'Nordman'], ['Bada nakna', 'Samir & Viktor'],
  ['Kom igen Lena!', 'Håkan Hellström'], ['Känn ingen sorg för mig Göteborg', 'Håkan Hellström'],
  ['Du är snart där', 'Håkan Hellström'], ['Utan dina andetag', 'Kent'], ['Dom andra', 'Kent'], ['Mannen i den vita hatten', 'Kent'],
  ['Ingenting', 'Kent'], ['Oh Boy', 'Miss Li'], ['Komplicerad', 'Miss Li'],
  ['Guldet blev till sand', 'Peter Jöback'], ['Jag kommer', 'Veronica Maggio'],
  ['Måndagsbarn', 'Veronica Maggio'], ['Välkommen in', 'Veronica Maggio'], ['Rosa himmel', 'Molly Sandén'],
  ['Flickorna på TV2', 'Gyllene Tider'], ['Staten och kapitalet', 'Ebba Grön'],
  ['Svennebanan', 'Promoe'], ['Leende guldbruna ögon', 'Vikingarna'],

  // Svenska artister på engelska
  ['Dancing Queen', 'ABBA'], ['Mamma Mia', 'ABBA'], ['Waterloo', 'ABBA'], ['Gimme! Gimme! Gimme! (A Man After Midnight)', 'ABBA'],
  ['Take a Chance on Me', 'ABBA'], ['The Final Countdown', 'Europe'], ['The Look', 'Roxette'], ['Listen to Your Heart', 'Roxette'],
  ['It Must Have Been Love', 'Roxette'], ['All That She Wants', 'Ace of Base'], ['The Sign', 'Ace of Base'],
  ['Euphoria', 'Loreen'], ['Tattoo', 'Loreen'], ['Heroes', 'Måns Zelmerlöw'], ['Dancing On My Own', 'Robyn'], ['Show Me Love', 'Robyn'],
  ['Wake Me Up', 'Avicii'], ['Levels', 'Avicii'], ['Hey Brother', 'Avicii'], ["Don't You Worry Child", 'Swedish House Mafia'],
  ['Lovefool', 'The Cardigans'], ['Hooked on a Feeling', 'Blue Swede'], ['Cotton Eye Joe', 'Rednex'], ['Young Folks', 'Peter Bjorn and John'],

  // Internationella
  ['Billie Jean', 'Michael Jackson'], ['Beat It', 'Michael Jackson'], ['Thriller', 'Michael Jackson'],
  ['Bohemian Rhapsody', 'Queen'], ["Don't Stop Me Now", 'Queen'], ['Another One Bites the Dust', 'Queen'], ['I Want to Break Free', 'Queen'],
  ['Eye of the Tiger', 'Survivor'], ['Africa', 'Toto'], ['Take On Me', 'a-ha'], ['Livin\' On a Prayer', 'Bon Jovi'], ["Sweet Child O' Mine", "Guns N' Roses"],
  ['Smells Like Teen Spirit', 'Nirvana'], ['Wonderwall', 'Oasis'], ['Hotel California', 'Eagles'], ['Piano Man', 'Billy Joel'],
  ['Purple Rain', 'Prince'], ['Like a Prayer', 'Madonna'], ['Girls Just Want to Have Fun', 'Cyndi Lauper'], ['Total Eclipse of the Heart', 'Bonnie Tyler'],
  ['Never Gonna Give You Up', 'Rick Astley'], ['Sweet Dreams (Are Made of This)', 'Eurythmics'], ['Every Breath You Take', 'The Police'],
  ['Highway to Hell', 'AC/DC'], ['Thunderstruck', 'AC/DC'], ['Seven Nation Army', 'The White Stripes'], ['Mr. Brightside', 'The Killers'],
  ['Zombie', 'The Cranberries'], ['Wannabe', 'Spice Girls'], ['...Baby One More Time', 'Britney Spears'], ['Toxic', 'Britney Spears'],
  ['I Want It That Way', 'Backstreet Boys'], ['Believe', 'Cher'], ['Barbie Girl', 'Aqua'], ['Hey Ya!', 'OutKast'], ['Lose Yourself', 'Eminem'],
  ['Crazy in Love', 'Beyoncé'], ['Umbrella', 'Rihanna'], ['Poker Face', 'Lady Gaga'], ['Bad Romance', 'Lady Gaga'], ['Rolling in the Deep', 'Adele'],
  ['Viva la Vida', 'Coldplay'], ['Yellow', 'Coldplay'], ['Get Lucky', 'Daft Punk'], ['Uptown Funk', 'Mark Ronson'], ['Happy', 'Pharrell Williams'],
  ['Shape of You', 'Ed Sheeran'], ['Shake It Off', 'Taylor Swift'], ['Blinding Lights', 'The Weeknd'], ['As It Was', 'Harry Styles'],
  ['Bad Guy', 'Billie Eilish'], ['Levitating', 'Dua Lipa'], ['Flowers', 'Miley Cyrus'], ['Mr. Blue Sky', 'Electric Light Orchestra'],
].map(([title, artist]) => ({ title, artist }));
