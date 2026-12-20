# Miel en su chupete: guía de montaje

Los planos ya están renderizados. Faltan la voz y el montaje final, que se hacen en el chat del Project.

## Contenido del paquete

| Carpeta / fichero | Qué es |
|---|---|
| `planos/plano_01.mp4 … plano_13.mp4` | CGI 720×1280 a 30 fps. Cada plano lleva 1 s extra al final para ajustarlo a la voz. |
| `efectos/latido.wav`, `efectos/click.wav` | Sonidos sintetizados por código (`sintetizar_efectos.py`). `efectos.json` guarda los instantes de cada latido. |
| `recursos/` | Fuentes Inter (OFL) y el título de la portada con ⚠️ ya dibujado. |
| `montar.py` | Hace todo el montaje con un solo comando. |
| `locucion.txt`, `guion.md`, `datos.md`, `meta.json` | Material del encargo. `montar.py` usa `locucion.txt` como texto oficial de los subtítulos. |

## Pasos

1. Genera la voz de Carmen con el texto exacto de `locucion.txt` y guárdala como `locucion.mp3` en esta carpeta.
2. Instala lo necesario (una vez): `pip install faster-whisper numpy pillow`. También hace falta `ffmpeg`.
3. Ejecuta `python3 montar.py locucion.mp3`.
4. Mira la tabla de planos que imprime y la línea final de cada MP4: debe decir **OK** (−14 LUFS y pico ≤ −1,5 dBTP).

El resultado queda en `salida/`:

| Fichero | Qué es |
|---|---|
| `miel_chupete.mp4` | Versión pesada, 720×1280. |
| `miel_chupete_ligero.mp4` | Versión ligera, menos de 10 MB. |
| `portada.jpg` y `portada_1080.jpg` | Portada «MIEL EN SU CHUPETE ⚠️». |
| `palabras.json` y `plan.json` | Tiempos de cada palabra y de cada plano, por si hay que revisar algo. |

Si no hay faster-whisper, `--sin-whisper` reparte las palabras de forma aproximada. Sirve solo para pruebas, no para publicar. Si ya tienes los tiempos de las palabras (lista JSON con `w`, `s` y `e` en segundos), usa `--tiempos fichero.json`.

## Qué hace montar.py

**Tiempos**
- faster-whisper (modelo `small`, español) saca el tiempo de cada palabra. Después los casa con el texto de `locucion.txt`, así que los subtítulos salen con la ortografía del guion aunque whisper se equivoque.

**Planos**
- Cada plano empieza en el inicio de su frase:

| Plano | Frase |
|---|---|
| 1 | «Le pones miel» |
| 2 | «Se calma» |
| 3 | «Antes del año» |
| 4 | «Puede llevar esporas» |
| 5 | «Pero al principio» |
| 6 | «Después llora flojito» |
| 7 | «Si en tu casa» |
| 8 | «Y no se queda» |
| 9 | «y puede llegar a los músculos» |
| 10 | «Hay bebés que» |
| 11 | «Esta noche no» |
| 12 | «Pero quizá ya» |
| 13 | «Envíaselo» |

- Si la frase dura más que el plano, se ralentiza como mucho 1,3× y después se congela el último fotograma. Si dura menos, se recorta.
- Plano 13: el envío está en el **fotograma 96** de `plano_13.mp4` (3,17 s). El plano se coloca para que ese fotograma caiga en «Envíaselo». Si para eso tendría que empezar antes de 1,5 s del plano 12, empieza más adentro del clip.

**Subtítulos**
- Arriba, centrados en y≈250 de 1920 (167 px en 720×1280).
- Franja negra al 50 %, 4–6 palabras por bloque (algún bloque llega a 7), máximo 2 líneas.
- La palabra que suena va en blanco y el resto en gris claro.
- Llevan un recuadro miel las claves: respirar, ni una gota, veneno, caca, toda la vida, máquina, llorar.

**Rótulo del plano 3**
- «ANTES DE LOS 12 MESES: NADA DE MIEL», en un recuadro rojo. Entra con un pequeño rebote 0,3 s después de empezar el plano.

**Efectos**
- Latido en el plano 9, en el mismo instante que el corazón animado. Se va espaciando y apagando.
- Click en el instante del envío.
- Planos 11 y 12 sin efectos: solo voz.

**Mezcla y salida**
- Sin música. loudnorm a −14 LUFS en dos pasadas y limitador con margen para que el AAC no pase de −1,5 dBTP.
- Versión pesada: x264 CRF 17 con AAC a 192 kbps.
- Versión ligera: dos pasadas ajustadas a unos 9,3 MB, con AAC a 64 kbps.
- La duración máxima es 50 s; si se pasa, el script avisa.

## Cambios rápidos

Todo está arriba de `montar.py`:
- `ANCLAS` (frase de cada plano), `CLAVES`, `ROTULO_P3` y `MAX_ESTIRAR`.
- Ganancias de los efectos: `* 0.55` (latido) y `* 0.45` (click) en `mezcla()`.

## Prueba hecha

Prueba final con los 13 planos definitivos y un audio de relleno (ráfagas con el ritmo de las palabras, `--sin-whisper`):
- El relleno dura 57,6 s, más que la voz real, así que el script avisó de que pasaba de 50 s. Con la voz de Carmen (≈45 s) no debería pasar.
- Versión pesada: 14,0 MB, −14,0 LUFS, pico −2,5 dBTP: OK.
- Versión ligera: 9,2 MB, −14,0 LUFS, pico −2,3 dBTP: OK.
- Comprobado en fotogramas (`prueba/montaje_prueba.jpg`):
  - subtítulos arriba;
  - recuadro en las claves;
  - rótulo del plano 3;
  - cada plano entra en su frase;
  - el plano 13 hace el envío en «Envíaselo».
- **Falta por probar:** los tiempos de whisper con la voz real de Carmen. Al montarla, mira la tabla de planos: si algún plano sale muy estirado o congelado, ajusta su frase en `ANCLAS`.

## Datos de los planos

| Plano | Fotogramas | Duración (con 1 s extra) |
|---|---|---|
| 1 | 90 | 3 s |
| 2 | 150 | 5 s |
| 3 | 120 | 4 s |
| 4 | 120 | 4 s (gota con lupa hasta el fotograma 54; después, cuerpo translúcido) |
| 5 | 120 | 4 s |
| 6 | 120 | 4 s |
| 7 | 150 | 5 s |
| 8 | 150 | 5 s |
| 9 | 120 | 4 s |
| 10 | 120 | 4 s |
| 11 | 150 | 5 s |
| 12 | 120 | 4 s |
| 13 | 210 | 7 s; envío en el fotograma 96, «Enviado ✓✓» desde el 124 |

Todos se renderizaron en Blender Cycles: 720×1280, 32 muestras, desenfoque de movimiento y personas MakeHuman CC0. Están en H.264 CRF 16.
