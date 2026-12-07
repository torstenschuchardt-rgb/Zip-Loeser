# Zip-Löser (LinkedIn)

Tampermonkey-Userscript für das LinkedIn-Spiel **Zip**. Liest das Spielfeld aus (Zahlen und Wände), löst es per Backtracking und blendet den Pfad als Overlay über dem Feld ein.

**Ausführliche Erklärung und Bedienungsanleitung:** https://torstenschuchardt-rgb.github.io/Zip-Loeser/

## Installation

1. Tampermonkey im Browser installieren.
2. [Script installieren](https://github.com/torstenschuchardt-rgb/Zip-Loeser/raw/main/zip-loeser.user.js), Tampermonkey öffnet die Installationsseite.
3. https://www.linkedin.com/games/zip aufrufen.

## Bedienung

- Das Feld wird nach dem Laden automatisch einmal gelöst.
- **Lösen** oder **Alt+Z**: neu auslesen und lösen.
- **Ein/Aus**: Overlay ein- oder ausblenden.
- Erkannte Wände werden rot gestrichelt markiert. Wenn keine Lösung gefunden wird, liegt es meist an der Wanderkennung (Details in der Konsole unter `[Zip-Löser]`).

## Solver

DFS vom Feld 1 aus, Zahlen müssen in Reihenfolge besucht werden, jedes Feld genau einmal. Beschleunigt durch Paritätscheck (Schachbrettfärbung), Grad-Check für freie Felder, Zusammenhangsprüfung und Warnsdorff-artige Sortierung der Kandidaten.
