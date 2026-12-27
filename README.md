# SKYBOUND — Flight & Exploration

Browserbasiertes 3D-Erkundungsspiel mit Three.js. Der Schwerpunkt liegt auf zivilem Fliegen, Fahren, Zugverkehr und begehbaren Orten.

## Welt

Die Karte ist eine feste zusammenhängende Region von rund 7,2 × 7,2 Kilometern. Das Stadtgebiet ist in klar getrennte Viertel unterteilt. Wohn- und Geschäftsgebäude stehen auf einem geordneten Raster entlang verbundener Straßen; ausgewählte Gebäude besitzen eigene Eingänge und getrennt gestaltete Innenräume.

Das Gelände umfasst mehrere Bergzüge und schneebedeckte Höhen, Wälder, einzeln platzierte Bäume, Grasflächen, Straßen, einen eingeschnittenen Fluss und einen Park. Rollfeld und Flughafenumgebung liegen auf einem eigens eingeebneten Baugelände. Straßen und Bahntrasse werden abschnittsweise an die Terrainhöhe angepasst. Ein Zug fährt auf der Schienenstrecke; bei fehlendem externen Zugmodell bleibt ein lokales Ersatzmodell sichtbar.

## Steuerung

| Taste | Funktion |
|---|---|
| Maus / Touch-Wischen | Umsehen; im Flug Fluglage steuern |
| W / S | Zu Fuß vor/zurück; im Auto Gas/Rückwärts |
| A / D | Zu Fuß seitwärts; im Auto lenken |
| Pfeiltasten | Im Flug steuern / zu Fuß drehen |
| R / F | Flugzeugschub erhöhen/verringern |
| Shift | Zusatzschub / schneller laufen |
| Space | Zu Fuß springen; im Flug abspringen; im Fallschirm öffnen/schließen |
| E | Türen, Innenräume und Autos benutzen |
| F (zu Fuß) | Geparktes Flugzeug besteigen |
| 1 / 2 | A320 / B737 auswählen |
| Esc | Pause |
| R nach Crash | Neu starten |

Flugzeuge kollidieren entlang ihrer Flugstrecke mit Gebäuden, Bäumen und Flughafenanlagen. Geländekontakt außerhalb des Rollfelds und Wasserkontakt lösen einen Crash aus. Fahrzeuge werden durch Gebäude und Fluss gestoppt; der Spieler kann im Fluss schwimmen.

## Modelle und Lizenzen

- A320/B737: [amvlab/aircraft-models](https://github.com/amvlab/aircraft-models), CC BY 4.0.
- Häuser, Bäume, Zäune und Pflanzkübel: Kenney City Kit Suburban, CC0 1.0.
- Weitere Wohn- und Geschäftsgebäude: [kayquer/kit-cidade-lowpoly](https://github.com/kayquer/kit-cidade-lowpoly), CC0 1.0.
- Die originalen Kenney- und Kayque-Lizenzdateien liegen unter `assets/licenses/`.
- Der Zug lädt optional ein CC0-Modell nach; ein lokales Ersatzmodell bleibt verfügbar.

## Technischer Stand

Die Welt ist weiterhin ein Browser-Prototyp und kein vollständiger kommerzieller Open-World-Titel. Syntaxprüfung und GitHub-Pages-Build testen Quelltext und Veröffentlichung, ersetzen aber keinen vollständigen visuellen Gameplay-Test auf Desktop und Mobilgeräten. Es gibt keinen Kampfmodus.
