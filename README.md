# SKYBOUND — Flight & Exploration

SKYBOUND ist ein ziviles 3D-Erkundungsspiel im Browser auf Basis von Three.js. Du kannst Passagierflugzeuge steuern, landen, aussteigen, die Umgebung zu Fuß erkunden, Häuser und Geschäfte betreten, Autos fahren und – sofern in den Kartendaten eine verbundene Strecke mit Bahnhof vorhanden ist – einen Zug steuern. Es gibt keinen Kampfmodus.

## Reale Kartengrundlage

Die Spielkarte verwendet einen echten Kartenausschnitt aus dem Raum Esslingen/Neckartal und Stuttgart. Straßenverläufe, Gebäudegrundrisse, Wälder, Wiesen, Gewässer, Bahnlinien, Bahnhöfe, Haltestellen und Flughafenflächen werden aus OpenStreetMap übernommen. Die Kartendaten werden beim Start über Overpass geladen.

Das Höhenmodell wird aus Terrarium-Höhentiles von Mapzen/AWS aufgebaut. Darauf werden Gelände, Wälder, einzelne 3D-Bäume, Gras, Wasser, Straßen, Schienen, Tunnel, Gebäude und Flughafenobjekte dargestellt. OSM-Gebäude werden anhand ihrer echten Grundrisse aufgebaut; ausgewählte Häuser, Geschäfte, Büros und Stationen erhalten zusätzliche 3D-Modelle und Innenräume.

**Kartendaten:** © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), lizenziert unter [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/).

**Höhendaten:** Terrarium elevation tiles, © Mapzen. Die Daten werden über [AWS Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) geladen.

Die reale Karte benötigt beim Start eine Internetverbindung. Wenn Overpass nicht erreichbar ist oder die Abfrage fehlschlägt, lädt das Spiel eine lokale Ersatzkarte.

## Steuerung

| Taste | Funktion |
|---|---|
| Maus / Touch-Wischen | Umsehen; im Flug Fluglage steuern |
| W / S | Zu Fuß vor/zurück; im Auto Gas/Rückwärts; im Zug beschleunigen/bremsen |
| A / D | Zu Fuß seitwärts; im Auto lenken |
| Pfeiltasten | Im Flug steuern / zu Fuß drehen |
| R / F | Flugzeugschub erhöhen/verringern |
| Shift | Zusatzschub / schneller laufen |
| Space | Zu Fuß springen; im Flug abspringen; im Fallschirm öffnen/schließen |
| E | Türen, Innenräume und Autos benutzen; Zug am Bahnhof verlassen |
| F (zu Fuß) | Geparktes Flugzeug besteigen |
| V | Auto an die nächste Straße rufen |
| T | An einem Bahnhof in den Zug einsteigen |
| 1 / 2 | A320 / B737 auswählen |
| Esc | Pause |
| R nach Crash | Neu starten |

Flugzeuge prüfen ihre Flugbahn auf Kollisionen mit Gebäuden, Bäumen und Flughafenanlagen. Geländekontakt außerhalb des Rollfelds sowie Wasserkontakt lösen einen Crash aus. Zu Fuß werden Gebäude und Bäume blockiert; im Fluss kann geschwommen werden. Autos werden durch Gebäude und Wasser gestoppt und auf das Straßennetz begrenzt.

## 3D-Modelle und Lizenzen

- A320/B737: [amvlab/aircraft-models](https://github.com/amvlab/aircraft-models), CC BY 4.0.
- Häuser, Bäume, Zäune und Pflanzkübel: Kenney City Kit Suburban, CC0 1.0.
- Wohnhäuser, Apartments, Geschäfte, Büros, Autos, Busse, Bahnhöfe und Haltestellen: [kayquer/kit-cidade-lowpoly](https://github.com/kayquer/kit-cidade-lowpoly), CC0 1.0.
- Der Zug selbst wird als lokales Three.js-Ersatzmodell aufgebaut; Bahnhöfe und Bus-Haltestellen verwenden lokale GLB-Modelle.
- Originale Lizenzdateien liegen unter `assets/licenses/`.

## Technischer Stand

Die Welt ist ein Browser-Prototyp und kein vollständiger kommerzieller Open-World-Titel. Syntaxprüfung und GitHub-Pages-Build testen den Quelltext und die Veröffentlichung, ersetzen aber keinen visuellen Gameplay-Test auf Desktop und Mobilgeräten. Die Kartendaten werden live von externen Diensten geladen; bei deren Ausfall wird die Ersatzkarte verwendet.
