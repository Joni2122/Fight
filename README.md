# SKYBOUND — Flight & Exploration

Browserbasiertes 3D-Spiel mit Three.js. Der Schwerpunkt liegt auf friedlichem Fliegen, Fahren und Erkunden in Ego-Perspektive.

## Welt

Die Karte ist ein zusammenhängendes Gebiet von etwa 7,2 × 7,2 Kilometern. Sie wird vollständig beim Start aufgebaut und nicht in endlosen Terrain-Chunks nachgeladen. Die Landschaft besitzt mehrere ausgeprägte Bergketten, steile Gipfel, Täler, Wälder, Wiesen, Felder, einen Fluss und einen Park.

Die Stadt wird aus einzelnen 3D-Gebäudemodellen aufgebaut: Wohnhäuser, Reihenhäuser, Geschäfte, Hotels und höhere Wohn- bzw. Bürogebäude. Jedes Gebäude erhält einen eigenen Standort und eigene Kollisionen. Die verwendeten GLB-Modelle stammen aus einem CC0-Modellpaket; falls ein Modell nicht geladen werden kann, bleibt ein prozedurales Ersatzmodell sichtbar.

Bäume werden einzeln im Gelände platziert. Es wird kein komplettes Waldstück in die Karte kopiert. Der Fluss besitzt eine animierte Wasseroberfläche; beim Durchqueren wird die Spielfigur in einen langsamen Schwimm-/Auftriebsmodus versetzt. Der Flughafen besitzt Rollfeld, Taxiwege, Terminal, Hangars und Tower. Straßen sind verbunden und werden von Fahrverkehr genutzt.

## Steuerung

| Taste | Funktion |
|---|---|
| Maus / Touch-Wischen | In Ego-Perspektive umsehen; im Flug die Fluglage steuern |
| W / S | Zu Fuß vorwärts / rückwärts; im Auto Gas / Rückwärts |
| A / D | Zu Fuß seitwärts; im Auto lenken |
| Pfeiltasten | Zu Fuß drehen bzw. im Flug steuern |
| R / F | Flugzeugschub erhöhen / verringern |
| Shift | Zusätzlicher Schub im Flug / schneller laufen |
| Q / E | Seitenruder; E interagiert am Boden |
| Space | Im Flug abspringen; im Absprung-Modus den Arcade-Fallschirm öffnen oder schließen |
| 1 / 2 | A320 / B737 auswählen |
| E | Aussteigen, Flugzeug oder Auto besteigen, Gebäude betreten / verlassen |
| Esc | Pause |

Im Auto: W/S fahren, A/D lenken und E zum Aussteigen. Zum Aussteigen muss das Auto stehen.

## Start

Das Repository über GitHub Pages veröffentlichen: Settings → Pages → Deploy from a branch → main / root. Die Seite muss über HTTP/HTTPS geladen werden; index.html nicht direkt als lokale Datei öffnen.

## 3D-Modelle und Quellen

- A320 und B737: [amvlab/aircraft-models](https://github.com/amvlab/aircraft-models), GLB ohne Logo, Creative Commons Attribution 4.0.
- Stadtgebäude und Pflanzen: [kayquer/kit-cidade-lowpoly](https://github.com/kayquer/kit-cidade-lowpoly), GLB-Modelle, Lizenz CC0 1.0.
- Einzelne Baum-Varianten: [InnerScene City Tree](https://www.innerscene.com/library/low-poly-city-tree-80877d8e) und [InnerScene Pine Tree](https://www.innerscene.com/library/low-poly-nature-conical-pine-tree-6bfffc05), CC0. Bei Ladefehlern bleiben eigene prozedurale Einzelbäume als Ersatz sichtbar.
- Die begehbare Bäckerei und das Haus besitzen eigene Innenräume.
- Fahrzeuge, Wasser, Terrain, Straßen, Bahnstrecke und Parkelemente werden im Spiel zusammengesetzt.

## Technischer Stand

Die Welt ist ein handgebauter Prototyp mit fester Grenze und einer zusammenhängenden Terrain-Geometrie. Die Gehsteuerung verwendet eine Ego-Kamera, getrennte Vorwärts-/Rückwärts- und Seitwärtsbewegung sowie Kollisionen mit Gebäuden, Bäumen und Fahrzeugen. Wasseroberfläche und Schwimmbewegung werden simuliert. Die Flugzeugtriebwerke besitzen animierte Fan-Rotoren. Die Flugbewegung folgt dem Flugzeug-Nasenvektor.

Die Weltmodelle werden asynchron geladen. Ein erfolgreicher JavaScript-Syntaxcheck prüft nur den Quelltext und garantiert nicht, dass sämtliche externen Modelle oder alle Interaktionen auf jedem Gerät fehlerfrei laufen. Desktop- und Handy-Browsertests bleiben nach Veröffentlichung erforderlich. Es gibt keinen Kampfmodus.
