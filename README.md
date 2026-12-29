# Bandlebromsen

Spela Bandle i lag, i På spåret-stil: ett lag kan dra per nivå, och rätt svar ger nivåns poäng.

## Så funkar det

1. Spelledaren öppnar sidan, väljer **Starta nytt spel** och lägger till lagen.
2. Lagen skannar QR-koden eller skriver koden, och väljer sitt lag. Lag utan mobil går också bra: spelledaren kan dra åt dem.
3. Första laget som drar låser nivån för alla andra och skriver sitt svar på mobilen. Svaret går inte att ändra, och nästa nivå öppnas först när det är inlämnat.
4. Efter sista nivån, eller när alla lag har dragit, klickar spelledaren **Rätta låten**. Först då visas svaren, och spelledaren klickar **Rätt** eller **Fel** på vart och ett. Rättningen går att ändra i efterhand.

### Emojiquiz

Innan någon dragit i en låt, eller när den är rättad, kan spelledaren byta till **Emojiquiz**. Alla lag ser samma emojis och skriver vilken låttitel de visar. När spelledaren klickar **Visa svaret** föreslår sidan en rättning som tål småfel i stavningen, och spelledaren kan ändra den. Rätt svar ger 2 poäng till varje lag som kan det. Poängen räknas ihop med Bandle.

Frågorna finns i `emoji-songs.js`, en rad per låt. Använda frågor kommer inte igen i samma webbläsare förrän alla har varit med.

### Inställningar

I Bandle är standardpoängen 10, 8, 6, 4, 2, och varje lag får dra en gång per låt. Poängen, även för emojiquizet, går att ändra under Inställningar.

Spelledarens flik måste vara öppen under spelet, eftersom den avgör vem som drog först. Den får ligga i bakgrunden medan Bandle spelas i en annan flik. Spelet sparas i webbläsaren och överlever en omladdning.

## Publicera

Sidan är helt statisk och behöver inget byggsteg. På GitHub: Settings → Pages → Deploy from a branch → `main` och `/ (root)`.

## Utveckla

```sh
npm start   # http://localhost:8080
npm test    # spelreglerna
```

| Fil | Innehåll |
| --- | --- |
| `game.js` | Spelregler och poäng, utan DOM eller nätverk |
| `emoji-songs.js` | Emojifrågorna och rättningen av dem |
| `host.js` / `player.js` | Spelledarens och lagets vy |
| `net.js` | Kopplingen mellan dem |
| `vendor/` | MQTT.js och qrcode-generator (MIT) |

Mobilerna kopplas ihop via de öppna MQTT-tjänsterna hos HiveMQ och EMQX. De är gratis och kräver inget konto, men har ingen garanterad drift och är inte privata. Skriv alltså inget känsligt i lagnamnen.
