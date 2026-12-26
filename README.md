# SKYBOUND — Open World Flight & Life

Browserbasiertes 3D-Spiel mit Three.js. Der Schwerpunkt liegt jetzt auf friedlichem Fliegen und Erkunden statt auf Kampf.

## Spielidee

- In einem Passagierflugzeug starten, über Hügel und Gebirge fliegen und auf einem Flughafen landen.
- Am Boden aussteigen, als Pilot zu Fuß laufen und die Stadt erkunden.
- Eine Bäckerei mit Innenraum, Verkaufstheke, Brot, Gebäck und aufschwingender Tür betreten.
- Ein kleines Haus mit Wohnbereich betreten.
- Bahnhof, Eisenbahnstrecke, Brücke, Autos, Bäume und weitere Gebäude entdecken.
- A320 und B737 als auswählbare 3D-Flugzeugmodelle.

## Steuerung

| Taste | Funktion |
|---|---|
| Maus | Fluglage steuern / zu Fuß umsehen |
| R / F | Schub erhöhen / verringern |
| Shift | Boost im Flug / schneller laufen |
| W / S | Nase steuern / zu Fuß vorwärts und rückwärts |
| A / D | Rollen / zu Fuß drehen |
| Q / E | Seitenruder; E interagiert am Boden |
| 1 / 2 | A320 / B737 auswählen |
| E | Aussteigen, Flugzeug besteigen, Gebäude betreten oder verlassen |
| Esc | Maus freigeben / Pause |

## Start

Das Repository über GitHub Pages veröffentlichen: Settings → Pages → Deploy from a branch → main / root. Die Seite muss über HTTP/HTTPS geladen werden; index.html nicht direkt als lokale Datei öffnen.

## 3D-Assets und Lizenzen

- Flugzeuge A320 und B737: [amvlab/aircraft-models](https://github.com/amvlab/aircraft-models), GLB ohne Logo, Creative Commons Attribution 4.0.
- Häuser, Laden, Flughafen, Bahnhof, Schienen, Brücke, Wald und Autos: [kayquer/kit-cidade-lowpoly](https://github.com/kayquer/kit-cidade-lowpoly), PBR-GLB-Varianten und CC0 1.0.
- Der Spielercharakter sowie die begehbaren Innenräume der Bäckerei und des Hauses werden in diesem Projekt prozedural erzeugt.

Die vollständigen Hinweise und Links stehen zusätzlich in assets/CREDITS.md.

## Technischer Stand

Dies ist ein ausgebauter Prototyp, noch kein fertiges AAA-Spiel. Das Gelände wird prozedural erzeugt und in Chunks nachgeladen. Die Stadt enthält prozedurale Gebäude und ausgewählte echte GLB-Modelle. Die Bäckerei und das Haus besitzen begehbare Innenräume und einfache Interaktionen. Der Charakter hat eine einfache prozedurale Laufanimation.

Die Flugphysik ist Arcade-orientiert. Die Modelle werden beim Laden einzeln abgefangen; wenn ein Asset nicht lädt, bleiben prozedurale Ersatzobjekte und die begehbaren Räume verfügbar. Es gibt keinen Kampfmodus.
