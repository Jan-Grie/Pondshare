# Markenassets erzeugen

Die Dateien in `public/brand/`, `public/favicon.*` und `public/apple-touch-icon.png`
sind erzeugt, nicht von Hand gezeichnet. Grundlage ist der Pondshare-Styleguide,
Colorway Moor, Version 1.0.

## Konstruktion des Bildzeichens

| Mass            | Wert                       |
| --------------- | -------------------------- |
| Raster          | 64 x 64 Einheiten          |
| Eckradius Teich | 17                         |
| Ufer (Rand)     | 6,5 - bleibt immer geschlossen |
| Mittelpunkt     | 25 / 39                    |
| Tropfen         | Radius 6                   |
| Wellenringe     | Radius 15 und 27, Staerke 5,5 |

Die Wasserformen werden auf die um das Ufer eingerueckte Teichform beschnitten.
Dadurch enden die Wellen am Ufer, der Rand bleibt rundum geschlossen.

Die Kleinfassung ab 32 px ersetzt die zwei Ringe durch einen: Tropfen Radius 7,
Ring Radius 18, Staerke 7.

## Lockup

Bildzeichenhoehe 1,25 em, mittig auf die Versalhoehe gestellt. Abstand zum
Schriftzug 0,35 der Bildzeichenhoehe. Der Schriftzug ist Instrument Sans
SemiBold 600 mit -2,5 % Laufweite - er wird nicht nachgebaut, sondern aus der
Schriftdatei in Konturen gezogen.

## Neu erzeugen

```bash
python3 -m venv venv && ./venv/bin/pip install fonttools brotli pillow numpy
./venv/bin/python wordmark.py   # Konturen aus public/fonts/ -> wordmark.json
./venv/bin/python brand.py      # schreibt nach public/
```

`wordmark.json` ist mit eingecheckt, `brand.py` laeuft damit auch ohne fonttools.
