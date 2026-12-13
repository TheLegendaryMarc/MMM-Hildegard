# MMM-Hildegard

Ein [MagicMirror²](https://magicmirror.builders/)-Modul, in dem **Hildegard**, eine schwarz-weiße Tuxedo-Katze in Pixel-Art, auf deinem Spiegel lebt.
Sie läuft herum, spielt, putzt sich, streckt sich, gähnt und schläft. Sie springt und klettert auf die anderen Module und macht es sich oben drauf gemütlich.
Per Touchscreen spielst du mit ihr mit einer Spielangel.

![Hildegard schläft auf einem Modul](docs/preview.png)

![Posen](docs/poses.png)

## Was sie kann

- **Kommt von draußen**: Hildegard taucht nie einfach auf. Beim Start läuft sie einmal vom Bildschirmrand herein. Danach bleibt sie immer ganz im Bild: kein Pixel von ihr ragt über den Rand, auch nicht beim Strecken, Springen, Klettern oder wenn sie Spielzeug trägt.
- **Tagesrhythmus wie eine echte Katze**: aktiv in der Dämmerung (morgens um 6–7 und abends um 19–20 Uhr), mittags und nachts viel Schlaf, und gegen 3 Uhr nachts gibt es manchmal einen kurzen Zoomies-Anfall. Was sie tut, wird zufällig gewürfelt, aber nach Tageszeit gewichtet.
- **Verhalten**: Laufen, Rennen, Herumschauen, Sitzen, Putzen (Pfote lecken, Gesicht waschen), Gähnen, Strecken, Dösen im „Brotlaib“, Zusammengerollt schlafen mit Atmen und Zzz, Ohrenzucken, Blinzeln, Schwanzzucken, Zoomies.
- **Gangarten**: Gehen, Trab und Galopp, je nach Tempo. Die Beine werden von der zurückgelegten Strecke angetrieben (ein Bild pro Pixel), darum stehen die Pfoten am Boden fest und rutschen nicht: je schneller sie läuft, desto schneller die Schritte. Sie läuft sanft an und bremst vor dem Ziel ab.
- **Module als Möbel**: Sie erkennt die Kästen der anderen Module, springt darauf, klettert an ihren Seiten und am Bildschirmrand hoch, schläft gern oben drauf und springt wieder herunter. Verschwindet ein Modul, fällt sie (und landet auf den Pfoten).
- **Kopfdrehen**: Hildegard dreht den Kopf. Er hat fünf Ansichten (frontal, dreiviertel und Profil, jeweils zu beiden Seiten) und dreht sich immer Schritt für Schritt hindurch, nie ruckartig. Beim Laufen, Rennen, Springen, Klettern, Lauern und Fressen sieht man sie im Profil. Im Sitzen schaut sie sich um, mal zu dir, mal über die Schulter. Der Spielangel, gejagtem Spielzeug und Schmetterlingen folgt sie mit Kopf und Augen. Vor dem Umdrehen schaut sie erst zurück, beim Putzen der Flanke dreht sie den Kopf nach hinten.

![Kopfansichten](docs/heads.png)

- **Spielangel**: Mit dem Finger irgendwo über den Bildschirm ziehen, und an der Schnur baumelt eine Feder. Hildegard lauert, wackelt mit dem Po, springt und haut danach. Kurz tippen lässt die Angel ein paar Sekunden an der Stelle hängen.
- **Spielzeugkiste** (unten rechts, dezent): Wollknäuel, Aufziehmaus, Laserpunkt, Schmetterling und ein Leckerli (Fisch). Sie findet aber auch von selbst mal ein Spielzeug.
- **Kratzbaum** (optional, `catTree: true`): ein schlichter Pixel-Kratzbaum mit Sisal-Stamm, drei grauen Etagen und einem baumelnden Pompon. Hildegard kratzt am Stamm, klettert hoch, haut nach dem Pompon, tobt zwischen den Etagen herum und schläft gern ganz oben.
- **Keine Endlosschleifen**: Jede Handlung wird aus Varianten zusammengewürfelt, mit zufälligen Dauern und Tempi. Sitzen (von vorn, von der Seite, als Brotlaib), Putzen (Pfote, Gesicht, Brust, Flanke, Ohr kratzen mit dem Hinterbein), Gähnen, Strecken wie eine echte Katze (Vorderstrecken mit Po hoch, langen Vorderbeinen und Gähnen, dann nach vorn herauslaufen ins Hinterstrecken mit zitterndem, weit nach hinten gestrecktem Hinterbein; oder Katzenbuckel), Schlafen (eingerollt, ausgestreckt, Brotlaib, mit Umdrehen im Schlaf), Milchtritt, Schnuppern, Langsam-Blinzeln. Auch Schwanzbewegung, Blinzeln und Schrittlänge variieren ständig.
- **Spielzeug wegtragen**: Hildegard nimmt das Wollknäuel oder die erlegte Aufziehmaus ins Maul und trägt es weg: auf ein Modul, in eine Ecke oder in ihr Lieblingsversteck. Die Maus baumelt dabei im Maul, auch beim Springen und Klettern. Am Ziel legt sie die Beute ab und schaut dich stolz an. Wird sie unterwegs abgelenkt, lässt sie das Spielzeug fallen.
- **Streicheln**: Auf Hildegard tippen, dann gibt es Herzchen und Schnurren. Im Schlaf zuckt sie nur mit dem Ohr.
- **Füttern** (standardmäßig aus, einschalten mit `feeding: true`): Unten auf dem Boden steht ihr Napf. Antippen, und ein Messbecher kippt Trockenfutter hinein. Hildegard hört das, kommt angelaufen (je hungriger, desto schneller, und auch aus dem Schlaf), steckt den Kopf in den Napf und frisst Happen für Happen, hebt zwischendurch kauend den Kopf und schaut sich um. Danach tritt sie zurück, leckt sich das Maul und putzt sich das Gesicht. Nach einer großen Mahlzeit gibt es oft ein Verdauungsnickerchen.
- **Hunger**: Sie wird mit der Zeit hungrig, am schnellsten um ihre Essenszeiten (Standard 7 und 18 Uhr). Ist sie hungrig und der Napf leer, setzt sie sich daneben und miaut dich an. Ist sie satt, schnuppert sie nur kurz oder frisst ein paar Happen und lässt den Rest für später. Hunger und Napfinhalt bleiben über einen Neustart erhalten.

## Installation

```bash
cd ~/MagicMirror/modules
git clone https://github.com/TheLegendaryMarc/MMM-Hildegard.git
```

Keine Abhängigkeiten, kein `npm install` nötig.

In `config/config.js`:

```js
{
	module: "MMM-Hildegard",
	config: {
		// alles optional, siehe unten
	}
},
```

Eine `position` braucht das Modul nicht: Hildegard bekommt eine eigene, durchsichtige Ebene über dem ganzen Bildschirm. Klicks und Berührungen gehen trotzdem an die Module darunter.

## Einstellungen

| Option | Standard | Bedeutung |
| --- | --- | --- |
| `scale` | `4` | Größe eines Pixels in Bildschirmpixeln. 4 ergibt eine Katze von etwa 130 px. Bei 4K eher 6–8. |
| `fps` | `60` | Bildrate. Auf langsamer Hardware `30`. |
| `smoothTransitions` | `true` | Weiche Übergänge zwischen den Posen: Zwischenbilder beim Hinsetzen, Hinlegen, Strecken und Aufstehen, ein gerastertes Überblenden, sanftes Umdrehen, Kopfdrehen in Zwischenschritten und Blinzeln. `false` = harte Wechsel wie früher. |
| `sleepiness` | `1` | Mehr als 1 = schläft länger, weniger als 1 = kürzer. |
| `energy` | `1` | Mehr als 1 = insgesamt aktiver. |
| `toyBox` | `true` | Spielzeugkiste mit Touch-Knöpfen anzeigen. |
| `toyBoxPosition` | `"bottom_right"` | `bottom_right`, `bottom_left`, `bottom_center`, `top_right`, `top_left`. |
| `toyBoxCollapsed` | `true` | Spielzeug versteckt sich hinter einem kleinen Katzenkopf-Knopf und klappt per Tippen auf. `false` zeigt alle Knöpfe dauerhaft. |
| `toyBoxAutoClose` | `8000` | Millisekunden ohne Tippen, bis die Kiste wieder zuklappt (`0` = nie). |
| `autoToys` | `true` | Sie holt sich ab und zu selbst ein Spielzeug. |
| `randomToys` | `true` | Spielzeug wird zu zufälligen Zeiten ins Bild geworfen. |
| `randomToyInterval` | `[5, 20]` | Minuten zwischen zwei zufälligen Spielzeugen (min, max). |
| `randomToyTypes` | alle | Welche Spielzeuge: `"ball"`, `"mouse"`, `"laser"`, `"butterfly"`, `"treat"`. |
| `catTree` | `false` | Kratzbaum anzeigen: `true` (links), `"left"`, `"right"`, `"center"` oder ein Objekt mit den Einstellungen unten. Steht er rechts, die Spielzeugkiste mit `toyBoxPosition` nach links legen. |
| `rod` | `true` | Spielangel per Ziehen: der Faden hängt direkt am Finger, ohne Stab. Schaltet auf der Seite das Wischen/Scrollen per Touch ab. |
| `rodLength` | `110` | Schnurlänge (bei `scale: 4`). |
| `rodLinger` | `5` | Sekunden, die die Angel nach dem Loslassen noch hängt. |
| `petting` | `true` | Streicheln per Tippen. |
| `climbModules` | `true` | An Modulseiten hochklettern. |
| `climbWalls` | `true` | Am Bildschirmrand hochklettern, um hohe Module zu erreichen. |
| `jumpHeight` | `75 × scale` | Wie hoch sie springen kann (px). |
| `jumpDistance` | `90 × scale` | Wie weit sie springen kann (px). |
| `floorOffset` | `0` | Abstand des „Bodens“ zum unteren Bildschirmrand (px). |
| `ignoreModules` | `[]` | Modulnamen, auf die sie nicht darf, z. B. `["MMM-Wallpaper"]`. |
| `minPlatformWidth` | `30 × scale` | Schmalere Module ignoriert sie. |
| `colors` | `{}` | Farben überschreiben, siehe unten. |
| `showName` | `false` | Namen unter der Katze anzeigen. |
| `zIndex` | `1000` | Ebene der Katze. |
| `feeding` | `false` | Futternapf anzeigen; Antippen füllt ihn. Standardmäßig aus. |
| `bowlPosition` | `null` | Wo der Napf steht, 0 (links) bis 1 (rechts). Standard: weg von der Spielzeugkiste. |
| `mealTimes` | `[7, 18]` | Essenszeiten (Stunden). Um diese Zeiten wird sie schneller hungrig und wartet am Napf. |
| `hungerHours` | `8` | Ungefähr so viele Stunden nach dem Fressen ist sie wieder richtig hungrig. |
| `rememberHunger` | `true` | Hunger und Napfinhalt im Browser speichern. |
| `debug` | `false` | Zeigt die erkannten Flächen und Tageszeit-Aktivität. |
| `debugHour` | `null` | Uhrzeit vortäuschen (0–24), zum Testen. |
| `timeScale` | `1` | Zeitraffer für Schlaf- und Sitzdauern, zum Testen. |

### Kratzbaum einstellen

```js
catTree: {
	position: "right",   // "left", "right" oder "center"
	x: "70%",            // genaue Stelle des Stamms: px (300), Prozent ("70%") oder Anteil (0.7)
	offset: 0,           // zusätzlich um so viele px verschieben (negativ = nach links)
	height: 0.5,         // Höhe: Anteil der Bildschirmhöhe (0.5) oder px (400)
	levels: 4,           // Anzahl Etagen inkl. Liegefläche oben (1–6)
	width: 1.2,          // Breite der Etagen (0.5–2.5)
	reach: "left",       // in welche Richtung die Etagen ragen (Standard: zur Bildschirmmitte)
	bottom: 0,           // Abstand über dem Boden: px oder Anteil der Bildschirmhöhe
	pompom: true,        // baumelnder Pompon oben
	colors: {            // Farben, einzeln überschreibbar
		board: "#8c8c8c", boardShade: "#6e6e6e",
		sisal: "#cdbd9c", sisalDark: "#bfae8c", outline: "#3a3a3a"
	}
}
```

Alles ist optional. `x` hat Vorrang vor `position`; `position` bestimmt dann nur den Standard für `reach`. Der Baum bleibt immer ganz im Bild. Damit Hildegard zwischen zwei Etagen sitzen kann, gibt es nur so viele Etagen, wie in die Höhe passen. Die alte Schreibweise `{ side: "left", x: 300, height: 0.45 }` funktioniert weiter.

### Farben anpassen

Die Pixel-Art benutzt eine Palette. Jeder Eintrag kann über `colors` ersetzt werden:

```js
colors: {
	K: "#050505", // schwarzes Fell
	k: "#1c1c23", // leichter Glanz auf dem schwarzen Fell
	W: "#f4f4f4", // weißes Fell
	w: "#c4c4ce", // weißes Fell im Schatten (hintere Beine)
	P: "#e9a3b3", // Ohren innen
	N: "#f2a2b2", // Nase
	E: "#a8c95a", // Augen (grün)
	O: "#8d8d9c"  // Umriss, damit sie auf schwarzem Hintergrund sichtbar bleibt
}
```

## Benachrichtigungen

Andere Module (oder z. B. MMM-Remote-Control) können sie steuern:

| Notification | Payload | Wirkung |
| --- | --- | --- |
| `HILDEGARD_TOY` | `"ball"`, `"mouse"`, `"laser"`, `"butterfly"`, `"treat"` | Spielzeug ins Bild werfen |
| `HILDEGARD_SLEEP` | – | Sie legt sich sofort schlafen |
| `HILDEGARD_WAKE` | – | Aufwecken |
| `HILDEGARD_FEED` | – | Napf füllen |
| `USER_PRESENCE` | `true` | Wird jemand erkannt, wacht sie manchmal auf |

## Demo ohne MagicMirror

`demo/index.html` im Browser öffnen. Dort gibt es Fake-Module, einen Uhrzeit-Regler und einen Zeitraffer.
URL-Parameter: `?hour=19&speed=5&debug=1&scale=4&tree=left` (`tree=right`, `tree=center` oder `tree=0` für ohne Kratzbaum; dazu `treex=40%25`, `treeh=0.6`, `levels=4`, `pompom=0`).

## Raspberry Pi 4

Hildegard ist für den Pi 4 gebaut:

- Kein Vollbild-Canvas. Katze und Spielzeug sind kleine Elemente, die per CSS-`transform` bewegt werden und von der GPU zusammengesetzt werden.
- Die Katze wird nur neu gezeichnet, wenn sich ihr Pixelbild wirklich ändert, und Bilder werden zwischengespeichert.
- Modulpositionen werden nur einmal pro Sekunde gemessen.
- Die weichen Übergänge kosten fast nichts: Zwischenbilder kommen aus demselben Cache, und das Überblenden mischt nur die 38 × 30 Pixel des Sprites per Raster (keine Transparenz, keine Filter).
- Bei 6-facher CPU-Drosselung im Browser braucht ein Frame im Schnitt rund 1,2 ms JavaScript.

Falls es trotzdem ruckelt: `fps: 30` setzen und sicherstellen, dass Electron mit GPU-Beschleunigung läuft.

## Aufbau

- `MMM-Hildegard.js`: das MagicMirror-Modul (startet die Engine nach `DOM_OBJECTS_CREATED`)
- `hildegard/sprites.js`: die Pixel-Art, aus Einzelteilen (Kopf, Körper, Beine, prozeduraler Schwanz) zusammengesetzt
- `hildegard/engine.js`: Welt, Wegfindung über die Module, Verhalten, Spielzeug, Spielangel
- `hildegard/feeding.js`: Futternapf, Hunger, Fressen und Maul lecken
- `MMM-Hildegard.css`: Ebenen und Spielzeugkiste
