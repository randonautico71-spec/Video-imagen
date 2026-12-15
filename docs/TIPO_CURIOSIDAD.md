# TIPO CURIOSIDAD — Short de historia con giro: personajes 2D sencillos en un mundo 3D

Estilo de un canal nuevo (de @randonautico o aparte; decide el usuario). Referencia: el canal de YouTube `@ricksclips3000` («Ricks Clips») y un Short suyo que pasó el usuario (45 s, 720×1280). **Se copia la manera de construir el vídeo, no sus textos ni sus temas.**
Diseño de los personajes y del mundo: `docs/PERSONAJES_CURIOSIDAD.md`. Prototipo de imagen: `demo/estilo_ref.html` (revisión, no es un vídeo).

## 0. Qué está verificado y qué no
- **Visto directamente** (página pública del canal, nov-dic 2026): 45 Shorts con título y vistas. Formato = curiosidad real (historia, ciencia, psicología, economía) contada como historia con paradoja. Títulos «Why…», «How…», «The … That …»; vistas altas 15–36 M en los de objeto/persona/lugar concreto (*The Ancient Jar That Warned an Empire*, *Why Perfect Railroads Don't Work*, *The Job Nobody Wants in Japan*), bajas (175–660 K) en los abstractos (*The Science Behind Slot Machines*, *Every Memory Has a Price*). Los últimos títulos son clips de humor aparte: **no** se copian.
- **Visto en el Short de referencia** (18 fotogramas): personajes 2D de cabeza de huevo y cuerpo de alubia en lugares 3D con luz, cámara siempre en movimiento, subtítulo de una palabra. Estructura narrativa deducida de sus subtítulos (§2).
- **Medido** (dic. 2026): 9 Shorts que pasó el usuario, transcritos y analizados (`docs/GUION_CURIOSIDAD.md`). **Sigue sin haber**: suscriptores y duración de los demás ~35 Shorts del canal (la página de cada vídeo pide sesión).

## 1. Ficha (propuesta; el usuario decide)
| | |
|---|---|
| Formato | vertical 1080×1920, 30 fps |
| Duración | **45–65 s** (medido en 9 Shorts del canal de referencia: 45–65 s; media 56 s). `config/tipos.json` fija SHORT en 60–90 s: **pendiente de que el usuario elija** y, si es tipo nuevo, añadir `curiosidad` ahí |
| Voz | Carmen (ElevenLabs, peninsular), como el resto de shorts (`docs/TIPO_SHORT.md` §4, `estimate_only` primero, `generations_count = 1`) |
| Música | `curiosos`, −14 LUFS (no cambiarla sin que lo pida) |
| Subtítulos | **una palabra cada vez**, grandes, centrados (§5) |
| Cierre | letrero `SIGUE A @randonautico` (o el del canal nuevo si el usuario lo define) |
| Entrega | MP4 pesado + ligero < 10 MB |

## 2. Guion: historia con giro — fórmula medida en `docs/GUION_CURIOSIDAD.md`
**Léelo antes de escribir.** Resumen de lo medido en 9 Shorts del canal (45–65 s, ~223 palabras/min en inglés): gancho de una frase (paradoja, escena en marcha o regla con excepción) → «Imagina…» y situación → escalada con humor «So / Then / Still» → pregunta o contradicción → **giro «You see,…» entre el 65 % y el 82 % de la duración** (el mecanismo real en una frase) → remate irónico o moral, sin llamada a la acción hablada.
`GUION_RETENCION.md` es para divulgación en 2.ª persona sobre el cuerpo del espectador; este tipo es de historia (3.ª persona, o «imagina que eres…»). Revisar con `python3 pipeline/revisar_guion.py` y **mirar, no obedecer a ciegas** sus avisos de 2.ª persona.
- **Título del Short** = promesa de paradoja: «Por qué…», «Cómo…», «El [objeto/persona/lugar] que…». Preferir objeto, persona o lugar concretos (lo que marca la diferencia de vistas en el canal).

### NO ALUCINES (regla del usuario, no se reabre)
- Cada hecho con fuente primaria en `proyectos/<tema>/datos.md` (V / V* / S / E / X). Mito, leyenda o suposición: la narración dice que lo es («se cuenta que…», «dicen que…»).
- Los **diálogos y gestos de los personajes son ilustración**: no se inventan citas de personas reales presentadas como textuales. Un personaje que «habla» dice lo que se sabe que ocurrió o va en voz del narrador.
- Nunca copiar el guion, el orden de escenas ni las frases de un vídeo de otro canal: se usa la **estructura**, el tema y su investigación son propios. Si el tema coincide con uno del canal de referencia, contarlo desde otra fuente y otro ángulo.

## 3. Imagen: personajes 2D sobre un mundo 3D
- **Mundo 3D** con `VE.vol` (`engine/volumen/`): calles, interiores, vistas aéreas con volumen, luz y niebla; ambiente por escena (`noche`, `atardecer`, `estudio`, o uno propio). Texturas pintadas por código con `V.textura(...)` (ventanas, alfombras, carteles). Cámara con `V.camara` en movimiento continuo.
- **Personajes 2D** dibujados en `esc.ctx` encima del 3D y **anclados con `V.proyectar`** al punto 3D del suelo; el tamaño sale de `V.escalaPantalla` (se hacen pequeños al alejarse). Sombra de contacto y reflejo de la luz del lugar bajo cada uno. Diseño y expresiones: `PERSONAJES_CURIOSIDAD.md`.
- **Luz de neón / carteles**: degradados con composición aditiva (`'lighter'`); **nunca** `ctx.filter` ni `shadowBlur` por fotograma (sin GPU, regla de CLAUDE.md).
- **Cámara y ritmo**: un plano nuevo cada **2–4 s** (corte o travelling), un cambio de lugar cada ~8–12 s; planos aéreos para situar, plano medio para la acción, primer plano de cara para el giro. Nada queda quieto: la cámara se mueve siempre, los personajes respiran o caminan.
- **Sin** fuentes a pie de imagen, sin chips HOOK/PUPA/QUIZ, sin estilos Pollín ni pizarra. Carteles dentro del mundo (p. ej. un letrero de neón) sí, en el idioma del lugar o en el del vídeo.

## 4. Pendiente de construir en el motor (hoy solo hay prototipo)
Lo que existe: `demo/estilo_ref.html` (callejón nocturno 3D, 4 personajes, neón, subtítulo palabra a palabra). Faltan, en este orden:
1. **Oclusión**: los personajes se dibujan tras renderizar todo, así que no se esconden tras objetos 3D. Solución: renderizar el mundo en dos capas (lejos / cerca del personaje) y dibujar el personaje entre ambas.
2. **Módulo `engine/estilos/bichos.js`** (nombre provisorio): `VE.bicho.dibujar(esc, p, opciones)` con la ficha de `PERSONAJES_CURIOSIDAD.md` (cuerpos, pelo, accesorios, expresiones, acciones), sacado de `bicho()` del prototipo.
3. **Acciones**: caminar, parar, girarse, señalar, coger objeto, sentarse, reaccionar. Gestos de cara (sorpresa, duda, sonrisa, ojos en blanco).
4. **Lugares pintados** por tema (se crean para cada vídeo con piezas de `VE.vol`; ver `docs/GUIA_IMAGEN.md`).
5. **Subtítulos de una palabra** con la API del motor (`ctx.palabra`) en vez del temporizador del prototipo.
6. **Escenas `escenas.js`** y registro del tipo `curiosidad` en `config/tipos.json` cuando el usuario fije duración.

## 5. Subtítulos
Una palabra cada vez (como en la referencia), centrada, tipografía Fredoka 700, ~3,5 % del alto, trazo oscuro grueso para legibilidad sobre cualquier luz, a ~70–80 % de la altura (dentro de la zona segura; zonas estimadas, sin verificar). Sin palabra resaltada de color salvo la clave del giro.

## 6. Flujo de producción
1. `python3 pipeline/vid.py nuevo <tema> --tipo short` (hasta que exista el tipo `curiosidad`).
2. Investigar y escribir `datos.md` (niveles V/V*/S/E/X) → `guion.md` (1 párrafo = 1 escena) → `revisar_guion.py`.
3. `estimar` → voz Carmen (ver `TIPO_SHORT.md`) → `escenas.js` (mundo + personajes + cámara por párrafo) → `musica` → `mezcla`.
4. `qa --stills t1,t2,…` uno por escena y **mirar las imágenes** (contraste de subtítulos, personaje dentro del plano, nada recortado).
5. `render` (pesado + ligero). **No renderizar vídeos de prueba salvo petición del usuario**; validar con linter, medidas y fotogramas.
6. No subir `proyectos/*` a git (regla del usuario).

## 7. Antes de dar un vídeo por bueno
- [ ] Gancho en ≤ 3 s y giro con una sola frase.
- [ ] Cada dato en `datos.md` con fuente; mitos dichos como mitos.
- [ ] Un plano nuevo cada 2–4 s; cámara en movimiento.
- [ ] Personajes legibles (contorno oscuro, tamaño coherente con la distancia, sombra).
- [ ] Subtítulos legibles en todas las luces; dentro de la zona segura.
- [ ] Letrero final y MP4 ligero < 10 MB.
