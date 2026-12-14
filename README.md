# MMM-Hildegard

Ein [MagicMirror²](https://magicmirror.builders/)-Modul, in dem **Hildegard**, eine schwarz-weiße Tuxedo-Katze in Pixel-Art, auf deinem Spiegel lebt.
Sie läuft herum, spielt, putzt sich, streckt sich, gähnt und schläft. Sie springt und klettert auf die anderen Module und macht es sich oben drauf gemütlich.
Per Touchscreen spielst du mit ihr mit einer Spielangel.

![Hildegard schläft auf einem Modul](docs/preview.png)

![Posen](docs/poses.png)

## Was sie kann

- **Kommt von draußen**: Hildegard taucht nie einfach auf. Beim Start läuft sie einmal vom Bildschirmrand herein. Danach bleibt sie immer ganz im Bild: kein Pixel von ihr ragt über den Rand, auch nicht beim Strecken, Springen, Klettern oder wenn sie Spielzeug trägt.
- **Tagesrhythmus wie eine echte Katze**: aktiv in der Dämmerung (morgens um 6–7 und abends um 19–20 Uhr), mittags und nachts viel Schlaf, und gegen 3 Uhr nachts gibt es manchmal einen kurzen Zoomies-Anfall. Was sie tut, wird zufällig gewürfelt, aber nach Tageszeit gewichtet.
- **Verhalten**: Laufen, Rennen, Herumschauen, Sitzen, Putzen (Pfote lecken, Gesicht waschen), Gähnen, Strecken, Rolle und auf dem Rücken liegen, Dösen im „Brotlaib“, Zusammengerollt schlafen mit Atmen und Zzz, Ohrenzucken, Blinzeln, Schwanzzucken, Zoomies.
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
- **Katzenmöbel von Meow Prime**: Über dem Katzenknopf der Spielzeugkiste klappt ein Paket-Knopf nach oben aus. Antippen, und das Meow-Prime-Shopfenster geht auf, ein Spaß-Onlineshop mit eigenem Pixel-Logo ("meow" mit Katzenohren, "prime" in Blau, darunter ein Lächeln, das in einen Katzenschwanz ausläuft): Katzenbett, Futternapf mit Nassfutter, Trinkbrunnen, Kratzsäule mit Pompon, Raschel-Tunnel und Katzengras, jeweils mit großem Bild, Name, Sternen, einem kurzen witzigen Text und dem Preis (immer 0,00 €). „Jetzt bestellen“ antippen, das Fenster schließt sich, und Meow Prime liefert es, mal mit dem Lieferwagen, mal per Hamster, Katapult, Fallschirm, Drohne oder UFO. Hildegard schaut der Lieferung zu, kommt neugierig angetrabt und probiert es gleich aus: Sie hüpft ins Bett, tritt Milch, dreht sich und schläft eingerollt (ganz still), frisst den Napf leer und leckt sich das Maul, schlabbert am Brunnen und haut nach den Blubberblasen, kratzt an der Säule und schlägt den Pompon an, wackelt mit dem Po, flitzt in den Tunnel, raschelt darin herum, späht am anderen Ende heraus und saust davon, knabbert Grashalme ab. Jedes Teil bleibt ein paar Minuten (`furnitureMinutes`), sie kommt in der Zeit immer wieder darauf zurück, danach schrumpft es weich weg. Ein grüner Punkt zeigt, was gerade da ist; nochmal bestellen verlängert. Das Fenster schließt sich nach 20 Sekunden ohne Berührung von selbst, oder mit einem Tipp daneben. Auch die Kartons der Ereignisse sind jetzt größer und tragen das Meow-Prime-Logo. Schläft sie gerade, wird sie von der Lieferung nicht geweckt. Alle 30 bis 60 Minuten kommt außerdem von selbst eine Überraschungslieferung (tagsüber, nie während sie schläft); beim Napf eher zu ihren Essenszeiten, beim Bett eher wenn sie müde ist.
- **Zufällige Ereignisse**: Alle 2 bis 4 Stunden ein kleiner Gag, 102 verschiedene, dazu Feiertage, Vollmond, Freitagnacht-Disco und ihr Geburtstag. Details unten.

## Zufällige Ereignisse

Alle 2 bis 4 Stunden (nachts seltener) passiert etwas Besonderes: lauter kleine Gags, jedes Mal ein anderer. Manche gibt es nur zu bestimmten Zeiten oder an bestimmten Tagen. Die Spielzeugkiste hat dafür auch einen eigenen Knopf (das kleine Geschenk): Antippen startet sofort ein zufälliges Ereignis.

| Nr. | Ereignis | Was passiert | Wann |
| --- | --- | --- | --- |
| 1 | Der Tischkanten-Test | Schiebt etwas Unsichtbares Pfote für Pfote über eine Modulkante, schaut hinterher, *klirr*, zufrieden. | braucht ein Modul oder den Kratzbaum |
| 2 | 3-Uhr-Zoomies | Rast dreimal quer über den Bildschirm und setzt sich hin, als wäre nichts gewesen. | vor allem 2–4 Uhr |
| 3 | Geisterjagd | Starrt lange auf eine leere Stelle, faucht, geht beleidigt weg. (Kurz war da was.) | |
| 4 | Karton-Lieferung | Ein Paket fällt herein, ein Ball springt heraus, sie ignoriert ihn und setzt sich in den Karton. | |
| 5 | Uhrzeit-Protest | Setzt sich genau vor die Uhrzeit und streckt die Zunge raus. | braucht das Uhr-Modul |
| 6 | Mini-Sitzung | Mit Krawatte und Flipchart, der Vortrag besteht nur aus „Miau“. | |
| 7 | Vogel-Fernsehen | Ein Pixelvogel fliegt vorbei, sie keckert und wackelt mit dem Po, springt aber nie. | |
| 8 | Physik-Fehler | Wird beim Eindösen an einer Kante flüssig und tropft herunter, schläft so (ganz still) und ist nach dem Aufwachen wieder fest. | |
| 9 | Diebstahl-Mission | Mit Sonnenbrille anschleichen, Socke schnappen, wegrennen. | |
| 10 | Selbstüberschätzung | Plant den großen Sprung nach ganz oben, wackelt ewig mit dem Po, nimmt dann doch die Treppe. | |
| 11 | Haarballen-Drama | Würgt lange, heraus kommt eine winzige Krone, die sie aufsetzt. | |
| 12 | Mondanbetung | Schaut nachts feierlich zum Vollmond. | nur bei echtem Vollmond, abends |
| 13 | Spiegel-Rivalin | Buckel und Fauchen vor dem Spiegel, dann verlegenes Putzen. | |
| 14 | Staubsauger-Panik | Ein Saugroboter rollt herein, sie flüchtet auf den höchsten Platz. | |
| 15 | Kalender-Kritik | Legt sich genau auf den nächsten Termin. | braucht das Kalender-Modul |
| 16 | Wetter-Beschwerde | Schaut das Wetter-Modul mit angelegten Ohren böse an. | nur wenn Regen gemeldet wird |
| 17 | Yoga-Kurs | Die Streckpose wird immer länger, bis sie zurückschnappt. | |
| 18 | Brotlaib-Modus | Wird ein perfektes Rechteck. | |
| 19 | Der Blick ins Nichts | Bleibt mitten im Schritt stehen und starrt zehn Sekunden ins Leere. | |
| 20 | Fliegenjagd | Schnappt immer daneben, beim Gähnen fliegt die Fliege von selbst hinein. | |
| 21 | Kopfstoß-Attacke | Reibt den Kopf an einer Modulkante, bis das Modul ein Stück verrutscht (es gleitet später zurück). | braucht ein Modul |
| 22 | Geheimes Treffen | Eine rote Katze schaut vom Rand herein, beide starren sich an. | |
| 23 | Fernbedienung | Tritt auf ein Modul, es blinkt. Sie war's nicht. | braucht ein Modul |
| 24 | Schwanz-Feind | Jagt den eigenen Schwanz im Kreis und fällt um. | |
| 25 | Paket-Lieferung | Ein winziger Miazon-Bote bringt ein Paket, verbeugt sich und geht. Sie stupst es an, die Klappen springen auf: ein Fisch! | |
| 26 | Kochshow | Mit Kochmütze am Topf, heraus springt eine Maus. | |
| 27 | Bürojob | Tippt wild auf einem Mini-Laptop, Kaffee daneben. | |
| 28 | Katzengedicht | „Miau. Miau. Miau.“ und eine Verbeugung. | |
| 29 | Teleport-Glitch | Flackert beim Laufen und hat plötzlich falsche Farben, schüttelt sich, wieder normal. | |
| 30 | Disco-Nacht | Discokugel, bunte Lichter, sie steht auf und tanzt die ganze lange Nummer (wie Nr. 101). | freitags um Mitternacht |
| 31 | Gravitations-Test | Schubst einen Ball über eine Modulkante und schaut ihm nach. | braucht ein Modul oder den Kratzbaum |
| 32 | Fensterplatz | Ein Sonnenstrahl wandert, sie legt sich immer genau hinein. | tagsüber |
| 33 | Pfoten-Massage | Milchtritt mit sichtbarem Schnurren. | |
| 34 | Rache-Blick | Starrt nach dem Spielen noch lange dorthin, wo die Spielangel war. | nach der Spielangel |
| 35 | Geburtstagsparty | Partyhut (den ganzen Tag), Kuchen mit Kerze, Konfetti. | an `birthday` |
| 36 | Weihnachts-Chaos | In der Weihnachtszeit stellt sie einmal einen kleinen Weihnachtsbaum auf: Ein Karton fällt herunter, sie schiebt ihn an seinen Platz, der Baum springt heraus, die Lichter gehen an. Der Baum hängt voller Kugeln und bleibt als Deko stehen, alle anderen Ereignisse laufen ganz normal weiter. Tippt man auf den Baum, fällt eine Kugel herunter und rollt weg (oft jagt sie ihr nach); fast jeden Tag schubst sie auch selbst eine herunter. Ist die letzte Kugel weg, wackelt der Baum und fällt um. Sie erschrickt, räumt ihn weg, bestellt auf ihrem Tablet bei Meow Prime einen neuen und stellt ihn wieder auf. Nach jedem Neustart des MagicMirror baut sie den Baum neu auf. Am Ende der Zeit baut sie ihn wieder ab und schiebt den Karton aus dem Bild. | 14.12. bis 6.1. (`xmasTree`) |
| 37 | Ostereier-Suche | Versteckt bunte Eier auf den Modulen und in den Ecken. | Karfreitag bis Ostermontag |
| 38 | Gespenster-Halloween | Mit Bettlaken und Augenlöchern, „Buuuh!“, schwebt kurz. | 31. Oktober |
| 39 | Schreck-Sprung | Hinter ihr liegt plötzlich eine Gurke: senkrechter Sprung. | |
| 40 | Feierabend | Zieht eine Decke über sich, das Licht dimmt kurz, sie schläft darunter. | abends |
| 41 | Astronautin | Mit Raumhelm schwebt sie schwerelos über ein Modul. | |
| 42 | Börsencrash | Das Kursdiagramm stürzt ab, sie fällt dramatisch auf den Rücken. | |
| 43 | Detektivin | Mit Hut und Lupe folgt sie Pfotenabdrücken, die zu ihr selbst führen. | |
| 44 | Bodybuilding | Stemmt eine Mini-Hantel mit einer Maus an jedem Ende. | |
| 45 | Zauberei | Zauberstab: der Ball verschwindet und taucht unter ihr wieder auf. | |
| 46 | Gitarrensolo | Luftgitarre mit Kopfnicken. | |
| 47 | Leseratte | Liest „Fisch“, Band 1, und schläft darüber ein. | |
| 48 | Pirat | Mit Augenklappe segelt sie im Karton über das untere Modul. | |
| 49 | Katzenstreik | Marschiert mit einem „Mehr Leckerli!“-Schild hin und her. | |
| 50 | Ninja | Rauchwolke, die Wolke saust zu einem anderen Modul, dort taucht sie wieder auf. | |
| 51 | Blumenduft | Eine Blume wächst, sie schnuppert, niest, die Blume ist weg. | |
| 52 | Seifenblasen | Jede Blase platzt an ihrer Nase. | |
| 53 | Wäsche-Falle | Eine Socke fällt ihr auf den Kopf, sie läuft blind rückwärts. | |
| 54 | Selfie | Mini-Handy, Blitz, verwirrtes Blinzeln. | |
| 55 | Schneemann | Baut im Schnee einen Mini-Schneemann und setzt ihm einen Ball auf den Kopf. | Dezember bis Februar |
| 56 | Picknick | Decke ausbreiten, gesittet ein Fischbrötchen essen. | |
| 57 | Wackelpudding | Sie stupst ihn an, beide wackeln im Takt. | |
| 58 | Regenschirm | Sitzt mit Mini-Schirm im Regen. | nur wenn Regen gemeldet wird |
| 59 | Eis-Kopfschmerz | Leckt am Eis, kneift die Augen zu, schüttelt den Kopf. | |
| 60 | Geist der Vergangenheit | Eine durchsichtige Baby-Hildegard rennt vorbei. | |
| 61 | Kaffeeklatsch | Trinkt vornehm aus einer winzigen Teetasse, Pfötchen abgespreizt. | lieber nachmittags |
| 62 | Ufo-Entführung | Ein Ufo hebt sie im Lichtstrahl hoch, stellt fest „nur eine Katze“ und lässt sie fallen. | lieber nachts |
| 63 | Vogelscheuche | Steht ganz still, bis ein Vogel auf ihrem Kopf landet. | |
| 64 | Zeitlupe | Ein Sprung in extremer Zeitlupe, mit flatternden Ohren. | |
| 65 | Rückwärtsgang | Läuft ein Stück und spult dann rückwärts zurück. | |
| 66 | Fitness-Tracker | Ein Schrittzähler zählt mit, bei 9.999 bleibt sie demonstrativ stehen. | |
| 67 | Malerin | Malt mit dem Schwanz ein Bild, das sich als Fisch entpuppt. | |
| 68 | Eingeschnappt | Dreht sich weg und schaut nur ab und zu über die Schulter. | |
| 69 | Schluckauf | Bei jedem „Hicks“ hüpft sie ein Stück hoch. | |
| 70 | Karaoke | Singt am Mikrofon, die Noten fliegen schief davon. | lieber abends |
| 71 | Bücherturm | Stapelt drei Bücher, setzt sich drauf, der Turm kippt langsam. | |
| 72 | Kurier-Taube | Eine Taube bringt einen Brief, sie liest ihn und frisst ihn auf. | |
| 73 | Doppelgängerin | Ein Pappaufsteller von ihr, misstrauisch beschnuppert, umgeschubst: Pappe. | |
| 74 | Fallschirm | Springt von einer Kante und schwebt am Fallschirm herunter. | |
| 75 | Ballett | Pirouette im Tutu und eine Verbeugung. | |
| 76 | Löwenmähne | Mit riesiger Mähne brüllt sie ganz leise „miep“. | |
| 77 | Gewitter | Eine Gewitterwolke blitzt, ihr Fell steht elektrisch ab. | |
| 78 | Postkarte | Eine Urlaubskarte flattert herunter, sie träumt sich hin. | |
| 79 | Gehirnjogging | Löst an der Tafel „1 + 1 = Fisch“. | |
| 80 | Kuchendiebin | Eine Staubwolke, ein Stück Kuchen fehlt, sie hat Sahne an der Nase. | |
| 81 | Roboterstaubsauger-Taxi | Steigt auf einen Saugroboter und fährt würdevoll quer übers Bild. | |
| 82 | Mittagspause | Stellt ein Schild „Bin gleich zurück“ auf und schläft direkt daneben. | mittags |
| 83 | Lichtpunkt | Jagt einen roten Laserpunkt, bis er auf ihrer eigenen Pfote landet. | |
| 84 | Fotoshooting | Drei Posen vor der Kamera, jedes Mal blitzt es. | |
| 85 | Laubhaufen | Blätter fallen zu einem Haufen, sie springt hinein, nur der Schwanz schaut raus. | nur im Herbst |
| 86 | Schneeflocken-Fang | Schnappt nach Schneeflocken, eine landet auf ihrer Nase. | nur im Winter |
| 87 | Glückskeks | Knackt einen Keks, der Zettel sagt „Du bekommst bald Fisch“. | |
| 88 | Telefonat | Eine Banane klingelt, sie nimmt ab, nickt wichtig und legt auf. | |
| 89 | Meditation | Schwebt mit geschlossenen Augen ein Stück über dem Boden, „Ommm“. | |
| 90 | Feuerwehr | Rettet mit Helm und ausfahrbarer Leiter eine Maus vom höchsten Modul. | braucht ein hohes Modul |
| 91 | Pokal | Im Scheinwerferlicht schwebt ein Pokal „Beste Katze“ herab, Konfetti. | |
| 92 | Kühlschrank-Licht | Ein kleiner Kühlschrank geht auf, sie kommt mit einer Wurst wieder raus. | |
| 93 | Wahrsagerin | Mit Turban vor der Kristallkugel, darin erscheint ein Fisch. | abends öfter |
| 94 | Sandburg | Baut eine Sandburg und setzt sich hinein wie in ein Katzenklo. | nur im Sommer |
| 95 | Synchronschwimmen | Testet das Becken mit der Pfote und springt entsetzt zurück. | |
| 96 | Kunstkritik | Ein Goldrahmen erscheint um die Uhr, sie betrachtet sie wie ein Gemälde. | braucht das Uhr-Modul |
| 97 | Pfeifkonzert | Pfeift ein Lied, ein Vogel fliegt herbei und antwortet. | |
| 98 | Drachenflug | Lässt einen Drachen steigen, die Schnur im Maul. | |
| 99 | Zeitreise | Kurz wie ein alter Stummfilm in Sepia, mit Zylinder und Monokel. | |
| 100 | Jubiläum | Ein „100“-Banner schwingt herab, sie verbeugt sich, Konfetti. | |
| 101 | Tanzfläche | Eine Discokugel schwebt herab, bunte Lichter und Strahlen kreisen, sie stellt sich auf die Hinterbeine und tanzt: Hüftschwung, Disco-Finger, Pfoten hoch, Seitschritte, Klatschen, Kicks und eine Pirouette. | jederzeit, abends öfter |
| 102 | Bohnen-Rakete | Meow Prime liefert eine Dose Bohnen. Sie frisst sie leer und leckt sich das Maul, dann rumort der Bauch. Ein kleines „pft“, sie schaut erschrocken nach hinten, und dann geht es los: Mit einer grünen Wolke und „PFFRRRT!“ schießt sie wie eine Rakete quer über den Bildschirm, mit Looping und einer Spur aus Furzwölkchen, hüpft zweimal auf und landet sicher. Kurz benommen, dann verlegen (rot werden) und am Ende ziemlich stolz. | jederzeit, nachts selten |

Hildegard bleibt dabei immer im Bild und taucht nie mitten im Bildschirm auf (beim Ninja-Trick fliegt sie sichtbar in der Rauchwolke). Im Schlaf bewegt sie sich auch bei den Ereignissen nicht. Wird sie gestört (Spielangel, Streicheln, Futter), bricht das Ereignis ab und räumt alles weg.

Regen erkennt sie am Wetter-Modul (Notification `CURRENTWEATHER_TYPE` oder die Wetter-Icons auf dem Bildschirm).

### Wetter (MMM-OpenWeatherMapForecast)

Läuft [MMM-OpenWeatherMapForecast](https://github.com/MarcLandis/MMM-OpenWeatherMapForecast), hört Hildegard auf dessen Wetterdaten (Notification `OPENWEATHER_ONE_CALL_FORECAST_WEATHER_UPDATE`; kam die vor ihr, liest sie die Daten direkt beim Modul). Nichts weiter einzustellen, die Einheiten übernimmt sie aus dem Modul.

| Wetter | Was passiert |
|---|---|
| Regen, Niesel | Regenschirm und Wetter-Beschwerde werden wahrscheinlich, mehr Nickerchen |
| Gewitter | Gewitter-Ereignis viel häufiger, Beschwerde („Donnerwetter!“), weniger toben |
| Schnee | Schneemann und Schneeflocken-Fang deutlich häufiger (auch außerhalb Dez–Feb) |
| Sonne (tagsüber) | Fensterplatz häufiger; im Alltag sucht sie sich einen Sonnenfleck auf dem Boden und räkelt sich darin |
| bewölkt, Nebel | Fensterplatz selten, mehr dösen |
| Wind / Sturm | Laubhaufen (Herbst) häufiger, bei Sturm Wetter-Beschwerde |
| kalt (gefühlt ≤ 3 °C) | schläft mehr und rollt sich eng zusammen, weniger toben, Eis selten; in der Sonne liegt sie dann besonders gern |
| heiß (≥ 26 °C) | liegt lang ausgestreckt, öfter auf dem Rücken, spielt weniger, Eis häufiger, meidet die Sonne |

Einstellungen: `weather` (`true`, `false` = Wetter ignorieren), `cold` (3), `hot` (26), `weatherUnits` (`null` = aus dem Modul).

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
| `rolling` | `true` | Ab und zu legt sie sich hin, rollt sich auf den Rücken (Bauch nach oben, Pfoten in der Luft), wackelt, strampelt oder tatzt in die Luft und rollt weiter auf die andere Seite oder zurück. Am häufigsten, wenn sie wach, aber entspannt ist. |
| `rollFrequency` | `1` | Wie oft sie sich rollt: 2 = doppelt so oft, 0.5 = halb so oft. |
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
| `furniture` | `true` | Möbel-Spalte über dem Katzenknopf (Lieferung durch Meow Prime). |
| `furnitureItems` | `["bed", "bowl", "fountain", "post", "tunnel", "grass"]` | Welche Möbel im Menü stehen. |
| `furnitureMinutes` | `5` | So viele Minuten bleibt ein geliefertes Teil. |
| `furnitureMax` | `3` | Höchstens so viele Teile gleichzeitig; sonst geht das älteste. |
| `furnitureShop` | `true` | Meow-Prime-Shopfenster statt der alten Möbel-Spalte (`false` = Spalte mit kleinen Knöpfen). |
| `furnitureShopAutoClose` | `20000` | So viele ms ohne Berührung, bis das Shopfenster zugeht (`0` = nie). |
| `randomFurniture` | `true` | Meow Prime bringt ab und zu von selbst ein zufälliges Möbelstück (nicht nachts zwischen 22 und 7 Uhr, nicht während sie schläft). |
| `randomFurnitureInterval` | `[30, 60]` | Minuten zwischen zwei Überraschungslieferungen (min, max). |
| `events` | `true` | Zufällige Ereignisse (siehe oben). `false` schaltet sie ab. |
| `eventInterval` | `[120, 240]` | Minuten zwischen zwei zufälligen Ereignissen (min, max). Nachts vergeht die Zeit dafür halb so schnell. |
| `eventButton` | `true` | Geschenk-Knopf in der Spielzeugkiste für ein zufälliges Ereignis. |
| `eventList` | `null` | Nur diese Ereignisse, als Nummer oder Name, z. B. `[2, 9, "disco"]`. `null` = alle. |
| `eventsOff` | `[]` | Diese Ereignisse nie, z. B. `[21, 23]` (die Module verschieben/blinken lassen). |
| `seasonal` | `true` | Feiertags-Ereignisse und die Weihnachtsdeko. |
| `xmasTree` | `["12-14", "01-06"]` | Von wann bis wann der Weihnachtsbaum steht (`"MM-TT"`). `false` = nie. |
| `birthday` | `null` | Hildegards Geburtstag als `"MM-TT"`, z. B. `"04-17"`: Partyhut den ganzen Tag, Kuchen und Konfetti. |
| `weather` | `true` | Auf das Wetter von MMM-OpenWeatherMapForecast reagieren (siehe oben). `cold`/`hot` setzen die Grenzen in °C. |
| `debugDate` | `null` | Datum vortäuschen (`"2026-10-31"`), zum Testen. |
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
| `HILDEGARD_EVENT` | Nummer oder Name, z. B. `30` oder `"disco"`, leer = zufällig | Ein Ereignis sofort starten |
| `HILDEGARD_FURNITURE` | `"bed"`, `"bowl"`, `"fountain"`, `"post"`, `"tunnel"`, `"grass"` | Meow Prime liefert dieses Möbelstück |
| `USER_PRESENCE` | `true` | Wird jemand erkannt, wacht sie manchmal auf |

## Demo ohne MagicMirror

`demo/index.html` im Browser öffnen. Dort gibt es Fake-Module, einen Uhrzeit-Regler und einen Zeitraffer.
URL-Parameter: `?hour=19&speed=5&debug=1&scale=4&tree=left` (`tree=right`, `tree=center` oder `tree=0` für ohne Kratzbaum; dazu `treex=40%25`, `treeh=0.6`, `levels=4`, `pompom=0`).

Rolle ansehen: `?roll=1` (oder der Knopf „Rolle machen“ im Demo-Menü).

Möbel ansehen: `?furn=bed,tunnel` lässt sie gleich liefern (`furnmin=1` für eine Minute Standzeit); im Demo-Menü gibt es dazu „Meow Prime liefern“. `?shop=1` öffnet gleich das Shopfenster.

Ereignisse ansehen: `?event=30` (oder `?event=disco`) startet das Ereignis gleich nach dem Hereinlaufen. Im Demo-Menü gibt es außerdem eine Auswahl aller Ereignisse mit Start-Knopf. Dazu passen `date=2026-10-31` (Datum vortäuschen, z. B. für Halloween, Ostern oder `date=2026-12-20` für den Aufbau des Weihnachtsbaums; im Menü gibt es „Weihnachtsbaum aufstellen“ und „abbauen“), `rain=1` (Regen vortäuschen), `weather=sun|clouds|rain|thunder|snow|fog|wind|cold|hot` (Wetter von MMM-OpenWeatherMapForecast vortäuschen, auch im Menü; dazu `temp=` und `wind=`), `sunbathe=1` (gleich ein Sonnenbad), `birthday=12-14` und `events=0` (keine zufälligen Ereignisse).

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
- `hildegard/furniture.js`: Möbel-Menü, Bett, Napf, Brunnen, Kratzsäule, Tunnel, Katzengras
- `hildegard/shop.js`: Meow-Prime-Shopfenster und das Meow-Prime-Logo
- `MMM-Hildegard.css`: Ebenen und Spielzeugkiste
