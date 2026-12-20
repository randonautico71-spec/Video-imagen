# Blender + MPFB: CGI realista con personas (Cycles en CPU)

Herramientas para vídeos de CGI realista: bebés y adultos de MakeHuman (CC0) con pose, gestos, ropa y pelo, decorados (casas, cocina, hospital) y render final por tramos reanudables. Se usó en el short «Miel en su chupete»: 13 planos, 1740 fotogramas a 720×1280.

## Instalación (una vez por contenedor)

```bash
bash kit-animaciones-3d/blender_mpfb/instalar.sh
export MH_ASSETS=~/mh/assets   # si cambiaste MH, apunta a $MH/assets
```

El script instala:
- `bpy` 5.3.1 en `~/.venv-bpy`;
- la extensión MPFB 2.0.18;
- los paquetes CC0 de MakeHuman en `~/mh/assets` (≈1,5 GB).

Necesita red a pypi.org, extensions.blender.org y files2.makehumancommunity.org. Si el venv está en otra ruta, `hoja.sh` lo toma de la variable `BPY_PYTHON`.

## Ficheros

| Fichero | Qué hace |
|---|---|
| `humanos.py` | Personas y utilidades de escena (detalle debajo). |
| `decorados.py` | Cocina, mesa con mantel, cazo e hilo de miel animado, cambiador, hospital (cuna térmica, monitor con ECG animado, respirador, tubo), teléfono con pantalla animada desde una secuencia PNG, avión de papel, lupa, esporas. |
| `still.py` | Un fotograma de control. |
| `hoja.sh` | Hoja de contactos: un fotograma por plano. |
| `medidas.py` | Cajas envolventes de las mallas ya posadas, para comprobar sin renderizar que nada atraviesa nada. |
| `render_tramo.py` | Render final por tramos con presupuesto de tiempo. |
| `codificar_planos.sh` | `plano_NN.mp4` de cada plano terminado. |
| `tex/` | Iris de bebé y la camiseta `casualsuit06` sin logotipos (derivados de texturas CC0). |
| `ejemplos/miel_chupete/` | Las 13 escenas del short, la pantalla de chat (`ui_chat.py`), los efectos sintetizados y `montar.py`. |

### Qué hay en `humanos.py`

| Grupo | Funciones |
|---|---|
| Personas | `crear_bebe`, `crear_adulto`, `gesto` (expresiones con pestañas y cejas), `apuntar` / `rot_local` (pose), `ik` (manos que siguen a un objeto), `suelo_bebe` (apoya el cuerpo posado sobre un colchón), `punto_boca`, `tenir` / `cambiar_textura` (ropa y pelo) |
| Materiales | `tela_punto`, `madera`, `tarima` |
| Escenario | `cuarto` (con ventana y cielo emisivo), `cuna`, `mesilla`, `movil` |
| Objetos | `crear_chupete`, `crear_tarro`, `miel_mat` |
| Render | `camara`, `luz_area`, `mundo`, `cycles` |

## Escenas de un vídeo nuevo

Un fichero `escenas.py` (mira el ejemplo) con:
- `FPS` y `DUR = {plano: segundos}`, con 1 s extra al final para ajustar a la voz;
- `rango(n)`;
- `PLANOS = {n: funcion}`. Cada función construye y anima su plano desde el fotograma 1 y deja una cámara activa.

En el ejemplo, `cam_mov` es la forma recomendada de mover la cámara: posición con keyframes y orientación con «Track To» a un vacío.

```bash
PY=~/.venv-bpy/bin/python; K=kit-animaciones-3d/blender_mpfb
$PY $K/still.py -- escenas.py 1 45 360 16 control.png              # fotograma de control
bash $K/hoja.sh escenas.py hoja 1:50 2:110 3:60                      # hoja de contactos (plano:fotograma)
$PY $K/medidas.py -- escenas.py 10 10 bebe cubeta                    # ¿cabe el bebé en la cuna?
timeout 540 $PY $K/render_tramo.py -- escenas.py render 532          # un tramo (≤ 9 min); repetir hasta «hechos N/N»
bash $K/codificar_planos.sh render planos                            # MP4 de cada plano terminado
```

`render_tramo.py` toma por defecto 32 muestras y 720 px. Escribe cada PNG de forma atómica y retoma donde se quedó aunque se corte el proceso. Los cambios de cámara por marcadores de la línea de tiempo se aplican por fotograma.

## Tiempos medidos

720×1280, 32 muestras, 4 CPU:

| Escena | s/fotograma |
|---|---|
| Cocina, cuerpo translúcido | 30–45 |
| Cuarto con cuna o adultos | 60–90 |
| Macro de la gota a través de la lupa | 100–150 |

Plan: 1740 fotogramas son unas 36 h. Si pasa de 6 h, ofrece al usuario menos muestras, 540 px escalado o 15 fps interpolado (la calidad apenas cambia).

## Lecciones (no repetirlas)

**MPFB**
- Activa la extensión en cada script: `addon_utils.enable('bl_ext.user_default.mpfb', default_set=True)`. `humanos.limpiar()` ya lo hace.
- Hornea los targets (`TargetService.bake_targets`) **antes** de rig, pelo y ropa.
- Rig por defecto: `spine01` es el pecho (ahí cuelga la clavícula) y `spine05` la cintura. Los objetos que sujetan las manos van a la altura de `spine01`, no de `spine04`.
- El lado `.L` está en +X con el personaje mirando a −Y. Si giras al personaje, **cada mano va al objeto de su lado**: cruzar el brazo por delante del cuerpo con IK queda dislocado.

**Bebé**
- Las caras de bebé dan miedo con maquillaje, mejillas hinchadas o boca fruncida. Usa la piel `blindsaypatten_uniform_skin_texture`, quita las pestañas inferiores y sube el tamaño de los ojos. Con `piel_rosada` el tono va dentro del grupo de nodos de la piel.
- Tumbado de cara a la cámara: si solo se ve la coronilla a contraluz, la piel parece marrón. Gira al bebé o añade un relleno de luz.

**Choques**
- Comprueba con `medidas.py` que el cuerpo posado cabe en la cuna o incubadora. En la cuna térmica, la cabeza y las manos atravesaban el metacrilato.

**Cámara**
- Usa «Track To» a un vacío; los ángulos Euler con keyframes se desvían.
- `clip_start = 0.002`: con el valor por defecto (0,1 m) desaparecen los planos macro.
- En un acercamiento usa `dof.focus_object` en el objeto. Una distancia de foco con keyframes no sigue a una cámara que se mueve con curvas.

**Ropa**
- Algunas texturas CC0 llevan logotipos («MAKEHUMAN»): usa `tex/casualsuit06_liso.png` o tíñelas.
- Un tono de ropa parecido a la piel hace que el personaje parezca desnudo.
- Ponles zapatos.

**Noche**
- Apaga lámpara y cielo con `apagar()` (en el ejemplo) y baja la exposición. Solo con luces el cuarto sigue claro.

**Antes de aprobar**
- Mira a tamaño completo un fotograma de **cada** plano: a 360 px los defectos no se ven.
