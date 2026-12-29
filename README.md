# Bandlebromsen

Spela Bandle i lag, i På spåret-stil: ett lag kan dra per nivå, och rätt svar ger nivåns poäng.

## Så funkar det

1. Spelledaren öppnar sidan, väljer **Starta nytt spel** och lägger till lagen.
2. Lagen skannar QR-koden eller skriver koden, och väljer sitt lag. Lag utan mobil går också bra: spelledaren kan dra åt dem.
3. Första laget som drar låser nivån för alla andra.
4. Spelledaren klickar **Rätt** eller **Fel** och går vidare till nästa nivå eller låt. Rättningen kan göras när som helst och ändras i efterhand.

Standardpoängen är 10, 8, 6, 4, 2, 1, och varje lag får dra en gång per låt. Båda går att ändra under Inställningar.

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
| `host.js` / `player.js` | Spelledarens och lagets vy |
| `net.js` | Kopplingen mellan dem |
| `vendor/` | MQTT.js och qrcode-generator (MIT) |

Mobilerna kopplas ihop via de öppna MQTT-tjänsterna hos HiveMQ och EMQX. De är gratis och kräver inget konto, men har ingen garanterad drift och är inte privata. Skriv alltså inget känsligt i lagnamnen.
