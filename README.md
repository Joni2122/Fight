# SKYBOUND — Flight & Exploration

Browserbasiertes 3D-Spiel mit Three.js. Das Spiel konzentriert sich auf friedliches Fliegen, Fahren und Erkunden.

## Welt

Die Karte ist jetzt ein festes, zusammenhängendes Gebiet von etwa 7,2 × 7,2 Kilometern. Sie wird vollständig beim Start aufgebaut und nicht mehr in endlosen Terrain-Chunks nachgeladen. Dadurch bleibt der Boden auch beim Aussteigen und weiten Laufen vorhanden.

Enthalten sind ein Flughafen mit Rollfeld und Hangars, eine Stadt mit unterschiedlich gestalteten niedrigen und mittelhohen Gebäuden, mehrere Wohngebiete, einzelne platzierte Bäume in festgelegten Waldgebieten, offene Wiesen, ein Feld, ein Fluss, ein Park, Straßen, eine Eisenbahnstrecke und ein Bahnhof.

## Steuerung

| Taste | Funktion |
|---|---|
| Maus | Fluglage steuern / zu Fuß umsehen |
| R / F | Schub erhöhen / verringern |
| Shift | Zusätzlicher Schub im Flug / schneller laufen |
| W / S | Flugzeugnase / zu Fuß vorwärts und rückwärts |
| A / D | Rollen / zu Fuß drehen / Auto lenken |
| Q / E | Seitenruder; E interagiert am Boden |
| 1 / 2 | A320 / B737 auswählen |
| E | Aussteigen, Flugzeug oder Auto besteigen, Gebäude betreten / verlassen |
| Esc | Pause |

Im Auto: W/S fahren, A/D lenken und E zum Aussteigen. Zum Aussteigen muss das Auto stehen.

## Start

Das Repository über GitHub Pages veröffentlichen: Settings → Pages → Deploy from a branch → main / root. Die Seite muss über HTTP/HTTPS geladen werden; index.html nicht direkt als lokale Datei öffnen.

## 3D-Modelle und Quellen

- A320 und B737: [amvlab/aircraft-models](https://github.com/amvlab/aircraft-models), GLB ohne Logo, Creative Commons Attribution 4.0.
- Spielercharakter, Fahrzeuge, Stadtgebäude, Wälder und Landschaft werden in diesem Projekt aus einzelnen 3D-Geometrien zusammengesetzt. Bäume werden innerhalb festgelegter Waldgebiete individuell positioniert; es wird kein fertiges Waldstück als Ganzes in die Karte kopiert.
- Bäckerei und Haus haben eigene begehbare Innenräume.

## Technischer Stand

Die Welt ist ein handgebauter Prototyp mit fester Grenze und einer zusammenhängenden Terrain-Geometrie. Flugbewegung enthält Schub, Luftwiderstand, Auftrieb und Schwerkraft. Zu Fuß gibt es Höhenanpassung und Kollisionen mit Gebäuden, Bäumen und Autos. Autos können bestiegen, gesteuert und wieder verlassen werden.

Die Karte enthält pro Gebäude eine eigene Modellgruppe, eine prozedurale Bodentextur, aufgewertete Baumkronen, einen Tower und umlaufenden KI-Verkehr. Flugbewegung folgt dem tatsächlichen Flugzeug-Nasenvektor; ein Fallschirm erlaubt den Absprung in ausreichender Höhe. Die Änderungen müssen nach Veröffentlichung zusätzlich auf Desktop und Mobilgeräten visuell getestet werden. Ein erfolgreicher Quelltext-Check allein garantiert nicht, dass alle Modelle und Interaktionen auf jedem Gerät fehlerfrei laufen. Es gibt keinen Kampfmodus.
