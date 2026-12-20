# Kit de animaciones 3D por código

Carpeta autónoma para añadir a **cualquier proyecto**: 13 estilos animados (Canvas 2D en Chromium) y animales 3D por SDF / ray marching (Node en CPU). Todo es código, sin GPU, sin imágenes ni modelos externos. El vídeo sale vertical a 1080×1920 y 30 fps, con letrero final y audio opcionales.

![catálogo](catalogo.jpg)

## Instalación en un proyecto

```bash
cp -r kit-animaciones-3d /ruta/al/proyecto/
cd /ruta/al/proyecto && bash kit-animaciones-3d/instalar.sh
```

El instalador:
- copia la skill `animaciones-3d` a `.claude/skills/`;
- añade a `CLAUDE.md` la regla **«antes de decidir el tipo de animación, pregunta al usuario qué tipo quiere»**;
- comprueba que estén `node` (18 o superior), `ffmpeg` y Playwright con Chromium. Si falta Playwright: `npm i -D playwright && npx playwright install chromium`. Con un Chromium ya instalado basta `CHROME_PATH=/ruta/chromium`.

Con eso, cuando pidas una animación, Claude te preguntará primero la familia y luego el estilo, con el catálogo delante.

## Temas detallados (5 temas × 14 estilos)

`leon`, `planeta`, `ciudad`, `persona`, `oceano` (ballena jorobada y tiburón blanco en el fondo marino) `delfin` (delfín mular en el mismo fondo marino) y `trafico` (ciudad y autopista con atasco y gráficos de velocidad, de noche o de día con `--dia`; estilos realista (acabado CGI rápido; `--exacto` para CGI por ray marching, muy lento), lowpoly, info, toon, paper, pixel, dither, ascii y wire), modelados con máximo detalle, en cualquiera de los estilos `pixel voxel iso lowpoly wire toon paper galaxy dither ascii info realista clay fieltro`:

**Móvil en la mano (CGI por ray marching, `temas/movil/`)**: móvil de 7,1 × 14,7 cm con marco metálico, cristal y pantalla que muestra clips; mano derecha con falanges, nudillos, pliegues, uñas y pulgar con cinemática inversa cuya yema toca el cristal al deslizar (los dedos se apoyan en el canto, fuera de la pantalla); planos de sofá nocturno con la persona, reloj de pared, cenital con la tira infinita del scroll y botón «Siguiente página», y cara reflejada en el cristal. `node temas/movil/render.cjs <toma|todas> <carpeta>` (reanudable, un fotograma por núcleo, suavizado adaptativo; 36–80 s por fotograma y hilo a 720×1280) y clips papercraft para la pantalla con `node temas/movil/clips.cjs <carpeta>` (13 escenas en `temas/movil/papel.js`: ballena, león, volcán, cohete, cascada, ciudad, gato, surf, aurora, tren, fuegos, colibrí, tormenta).

**Rotonda al atardecer (CGI de tráfico por ray marching, `temas/rotonda/`)**: rotonda de dos carriles y 4 salidas (antihoraria, carril de 3,2 m), sol bajo dorado a ~11° con sombras largas exactas de los edificios (la sombra fija del suelo se calcula una vez sin rejilla y se guarda en celdas de 10 cm interpoladas), edificios de 4–6 plantas con ventanas encendidas, farolas que se encienden, árboles, palmera en la isleta, señales, semáforo y peatones; coches de 4,2 m con cabina hueca, conductor que gira la cabeza, intermitentes, faros y retrovisor que refleja. Choque entre carriles con comprobación numérica de solapes (cajas orientadas, `solapes()`), líneas de luz con la trayectoria, coche «fantasma», X roja, carril resaltado y flechas pintadas que se encienden. 7 planos definidos en `TOMAS` (cada uno con `MARGEN` de 1,5 s): `node temas/rotonda/render.cjs <toma|todas> <carpeta> --w 720 --h 1280 --fps 30 --hilos $(nproc)` (reanudable; `AA=0` sin suavizado; `--stills t1,t2` en tiempo absoluto; `TOMA=pN` fuerza el plano). Coste medido a 720×1280 con AA=0: 30–70 s por fotograma y hilo (el POV interior y la órbita aérea son los más caros), ≈7,5 h para 62 s de planos en 4 CPU. Grading `dorado` en el render.

**Consumo y velocidad (CGI de tráfico diurno por ray marching, `temas/consumo_velocidad/`)**: autovía de 3 carriles de 3,5 m con arcenes de 2,5 m, líneas discontinuas, bandas sonoras, hitos cada 50 m, campos en parcelas y filas de encinas y chopos para el paralaje; mañana temprano con sol bajo y sombras largas. Reutilizables: el turismo compacto de `temas/reventon/coche.js` en tres colores (rojo, amarillo, azul) con depósito translúcido en corte junto al eje trasero (`deposito`: nivel 0..1) y conductor visible por la ventanilla bajada (`conductor`); pórtico de meta con un panel por carril y cifras de 7 segmentos que se encienden (`P.portico = {z, on, textos}`); botella de 1 l transparente con líquido ámbar (`botella(x, z, {y, nivel})`); barras 3D con degradado (`barra`); líneas de corriente y capas de aire frente al morro (`plan.js`: `lineasDe`, `capasDe`); cámara aérea que sube con la separación de los coches (`seguir`). Física simple y comprobable (x = v·t, time-lapse con un factor único). 12 planos en `plan.js` (`PLANOS`, con márgenes y momentos clave): `node render.cjs --stills n:τ,… --salida DIR --w 720 --ss 2` · `--plano N --fotogramas DIR --max-min 8 --calidad Q.json` (reanudable) · `--plano N --tramos DIR --clip pNN.mp4` · `--comprobar` (ruedas sobre el suelo, solapes entre coches, botellas). Coste medido a 720×1280 en 4 CPU: ≈4,7 s por fotograma con ss 2, ≈2,5–3,5 s con ss 1,5 y ≈1,5 s con ss 1; 12 planos (2 080 fotogramas) en ≈2 h 40 min.

```bash
node kit-animaciones-3d/bin/tema.cjs ciudad toon salida/ciudad.png
node kit-animaciones-3d/bin/tema.cjs planeta realista salida/planeta.mp4 --seg 8 --w 540 --h 960
```

| Ruta | Qué es |
|---|---|
| `temas/<tema>/modelo.js` | Modelo y entorno (malla para motor3d) |
| `temas/<tema>/estilos.js` | Los 11 estilos de malla para ese tema |
| `temas/<tema>/realista.js` | Escena SDF con texturas procedurales (sombras suaves, oclusión) |
| `temas/persona/sdf_persona.js`, `cabeza.js` | Persona y cabeza esculpidas como volumen SDF |
| `temas/persona/mallador.js`, `voxeles.js` | Convierten el volumen en malla (*surface nets*) y en vóxeles → `temas/persona/generado/` (se crean solos la primera vez) |
| `temas/oceano/animales_hd.js` | Versión de alto detalle para `realista`: ballena con la boca abierta (barbas, lengua, bolsa de la garganta con pliegues) y tiburón con la boca abierta (encías, dos filas de dientes, narinas, poros). Primeros planos: `TOMA=ballena` o `TOMA=tiburon` delante del comando |
| `temas/oceano/animales.js`, `mallador.js` | Ballena jorobada y tiburón blanco esculpidos como SDF; el mallador genera mallas y vóxeles en `temas/oceano/generado/` (solo, la primera vez, ~15 s) |
| `temas/<tema>/clay.js`, `temas/clay/` | **13 · Claymotion**: el tema en plastilina (bultos de modelado, huellas dactilares, vetas de color, luz de estudio). En vídeo va a 12 imágenes/s como el stop-motion y las huellas «hierven» un poco en cada imagen; `arcilla.js` es el material y `figuras.js` los personajes (león, ballena, tiburón, persona, cohete, palmera, acacia). **14 · Fieltro** usa las mismas escenas con material de lana afieltrada (fibras, pelusa en los bordes, sin brillo) |
| `bin/tema.cjs` | Fotograma o vídeo de cualquier tema y estilo |
| `catalogos/tema_*.jpg` | Hoja de los 12 estilos de cada tema (para enseñarla al preguntar) |
| `bin/fotograma_sdf.cjs` | Fotograma SDF con suavizado 2× repartido entre núcleos |

En vídeo, la cámara orbita despacio (`--orbita`, rad/s), el león camina, el planeta rota con el cohete en órbita, la gente de la ciudad avanza y en el océano nadan la ballena y el tiburón, se mecen las algas y se mueven las cáusticas.

## 15 · Muñecos (2.5D explicativo)
Personajes propios para vídeos explicativos, con acciones, planos de 3–6 s y transiciones: guía en [`munecos/README.md`](munecos/README.md), catálogo `catalogos/munecos.jpg`.

## Transiciones entre estilos

```bash
node kit-animaciones-3d/bin/transicion.cjs leon toon realista salida/leon.mp4 --seg 6 --cambio 3 --dur 1 --tipo pincel
node kit-animaciones-3d/bin/transicion.cjs a.mp4 b.mp4 salida/union.mp4 --cambio 4 --tipo circulo [--sincro]
```
Renderiza el tema en los dos estilos y pasa del uno al otro sin cortar el movimiento. Tipos: `fundido barrido cortina circulo pixeles radial disolver pincel`.
En el cambio se ve el mismo instante en los dos estilos; el encuadre coincide cuando los dos estilos usan la misma cámara (realista y la mayoría de los de malla; algunos, como pixel o iso, tienen su propia composición, y clay/fieltro su propio plató).

## Usar los clips en vídeos con voz
- **CREATOR IMAGINE**: componente `video` del timeline.
- **Video-imagen**: `VE.clip(esc, 'nombre', t, {...})` dentro de `escenas.js` (el MP4 en `proyectos/<tema>/clips/`), con subtítulos y grafismos encima.

## Temas nuevos
Los 5 temas son los que vienen hechos, no un límite: para cualquier otro tema se escribe su escena con las técnicas del estilo elegido (skill, paso 4). En plastilina y fieltro, `temas/clay/arcilla.js` (material) y `temas/clay/figuras.js` (personajes) se reutilizan: una escena nueva es un `temas/<tema>/clay.js` con `crearEscena({ escena, colores, camara })`.

## Uso directo

```bash
# Estilos (pixel voxel iso lowpoly wire toon paper galaxy dither ascii info sdf planet)
node kit-animaciones-3d/bin/estilo.cjs wire salida/stills --stills 0,2,4
node kit-animaciones-3d/bin/estilo.cjs wire salida/wire.mp4 --seg 8 --letrero @randonautico --letrero-s 5 --audio musica.wav

# Animales SDF (bosque, sabana o un fichero de escena propio)
node kit-animaciones-3d/bin/sdf.cjs sabana salida/stills --stills 0,3,6
node kit-animaciones-3d/bin/sdf.cjs sabana salida/sabana.mp4 --seg 10 --letrero @randonautico --letrero-s 7
```

| Opción | Qué hace |
|---|---|
| `--stills t1,t2` | Solo fotogramas PNG (mirarlos antes de renderizar) |
| `--seg`, `--fps` | Duración (por defecto 8 s en los estilos y 10 s en SDF) y fotogramas por segundo (30) |
| `--letrero @handle`, `--letrero-s` | Tarjeta «SIGUE A @handle» con fundido desde ese segundo |
| `--audio fichero` | Audio normalizado a −14 LUFS con entrada y salida suaves. El kit no compone música. |
| `--hilos` | Procesos en paralelo (por defecto, todos los núcleos) |
| `--extra a.js,b.js` | (estilos) carga escenas propias `ESC.nombre = (ctx, t) => {…}` |
| `--w`, `--h` | (SDF) resolución interna, por defecto 540×960, escalada con lanczos |

## Coste medido (contenedor de 4 CPU)

| Tipo | Por fotograma | 8–10 s de vídeo |
|---|---|---|
| Estilos ligeros (dither, iso, info, pixel, voxel, wire, ascii, lowpoly) | 0,05–0,1 s | menos de 1 min |
| toon, paper, galaxy, planet | 0,2–0,25 s | 1–2 min |
| Gotas SDF (`sdf`) | ~1,2 s | ~4 min |
| Animales SDF (`bosque`, `sabana`) a 540×960 | ~3–3,5 s | 15–20 min |

## Contenido

| Ruta | Qué es |
|---|---|
| `estilos/motor3d.js` | Mini motor 3D: cámara (perspectiva / ortográfica), caras con sombreado plano o toon, cajas, esferas, tornos, ruido, cuantizado de paleta |
| `estilos/escenasA.js`, `escenasB.js` | Las 13 demos animadas (`ESC.<estilo>(ctx, t)`) y `renderStyle(nombre, t)` |
| `sdf/motor.js` | Ray marching, cuadrúpedos paramétricos (ciervo, zorro, jirafa, cebra, guepardo) con marcha por cinemática inversa, sombras suaves, oclusión |
| `sdf/escenas/` | `bosque.js` (SDF) y `sabana.js` (texturas procedurales) |
| `bin/` | `estilo.cjs`, `sdf.cjs` y `comun.cjs` (letrero, audio, ffmpeg) |
| `claude/skills/animaciones-3d/SKILL.md` | Instrucciones para Claude: preguntar el tipo, generar y adaptar al tema |
| `CLAUDE_BLOQUE.md` | Bloque de reglas que el instalador añade a `CLAUDE.md` |
| `blender_mpfb/` | CGI realista con personas en Blender Cycles (MPFB + MakeHuman CC0): bebés, adultos, decorados y render por tramos; ver su README |

Notas:
- Las demos son ejemplos: para cada vídeo se escribe una escena propia con las técnicas del estilo. Cómo hacerlo está en la skill.
- En `info`, las barras y la tarta usan valores de ejemplo, no datos reales.
