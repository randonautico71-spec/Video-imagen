# TIPO CURIOSIDAD — Short de historia con giro: personajes 2D sencillos en un mundo 3D

Estilo de un canal nuevo (de @randonautico o aparte; decide el usuario). Referencia: el canal de YouTube `@ricksclips3000` («Ricks Clips») y un Short suyo que pasó el usuario (45 s, 720×1280). **Se copia la manera de construir el vídeo, no sus textos ni sus temas.**
Diseño de los personajes y del mundo: `docs/PERSONAJES_CURIOSIDAD.md`. **Para un Project de claude.ai**: `chat/INSTRUCCIONES_PROYECTO_CURIOSIDAD.md` (instrucciones) y `chat/CONTEXTO_PROYECTO_CURIOSIDAD.md` (conocimiento). Motor: `engine/estilos/curiosidad.js` (`VE.cur`, lugares y cámara) + `engine/estilos/bichos.js` (`VE.bicho`, personajes). Revisión de lugares: `demo/lugares.html?lugar=…&plano=…&mov=…&k=…`.

## 0. Qué está verificado y qué no
- **Visto directamente** (página pública del canal, nov-dic 2026): 45 Shorts con título y vistas. Formato = curiosidad real (historia, ciencia, psicología, economía) contada como historia con paradoja. Títulos «Why…», «How…», «The … That …»; vistas altas 15–36 M en los de objeto/persona/lugar concreto (*The Ancient Jar That Warned an Empire*, *Why Perfect Railroads Don't Work*, *The Job Nobody Wants in Japan*), bajas (175–660 K) en los abstractos (*The Science Behind Slot Machines*, *Every Memory Has a Price*). Los últimos títulos son clips de humor aparte: **no** se copian.
- **Visto en el Short de referencia** (18 fotogramas): personajes 2D de cabeza de huevo y cuerpo de alubia en lugares 3D con luz, cámara siempre en movimiento, subtítulo de una palabra. Estructura narrativa deducida de sus subtítulos (§2).
- **Medido** (dic. 2026): 9 Shorts que pasó el usuario, transcritos y analizados (`docs/GUION_CURIOSIDAD.md`). **Sigue sin haber**: suscriptores y duración de los demás ~35 Shorts del canal (la página de cada vídeo pide sesión).

## 1. Ficha (tipo `curiosidad` de `config/tipos.json`; el usuario puede cambiarla)
| | |
|---|---|
| Formato | vertical 1080×1920, 30 fps, `ss 1` (el 3D ya sale nítido; coste por fotograma pendiente de medir en un render real) |
| Duración | **45–65 s** por defecto (medido en 9 Shorts del canal de referencia; media 56 s; con Carmen ≈ 130–185 palabras). Más largo **solo si el usuario lo pide** (hasta 180 s, `duracion_ampliable_s`), con la misma estructura y proporciones |
| Voz | Carmen (ElevenLabs, peninsular), como el resto de shorts (`docs/TIPO_SHORT.md` §4, `estimate_only` primero, `generations_count = 1`) |
| Música | `curiosos`, −14 LUFS (no cambiarla sin que lo pida) |
| Subtítulos | **una palabra cada vez**, grandes, centrados (§5) |
| Cierre | **sin CTA ni letrero** (las referencias no lo llevan): el vídeo acaba en el remate (`letrero_final: false`, cola 0,8 s) |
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

## 4. El motor (construido, dic. 2026)
- **Lugares** (`VE.cur.lugares()`): `oficina`, `saloon`, `neon`, `maquinas`, `premios`, `oeste`, `castillo`, `barrio`, `carretera`, `taller` y los demás de `demo/lugares.html`. Cada uno trae personajes de ejemplo; en el vídeo se pasan los propios.
- **`VE.cur.lugar(esc, nombre, t, o)`** dibuja el lugar en 3D con los personajes dentro (con oclusión: se esconden tras los objetos) y devuelve `{cam}`. Opciones `o`:
  - `plano`: `'general'` | `'medio'` | `'primer'` (cara para el giro). `foco: [x, y, z]` (por defecto, el primer personaje).
  - `mov: {tipo, k}`: `'empuje'` | `'alejar'` | `'paneo'` | `'subida'` | `'bajada'` | `'orbita'`, con `k = ctx.p` (0→1 a lo largo de la escena) y `cant` opcional. `camara: {pos, mira, fov}` para fijarla a mano.
  - `personajes: [{x, z, y?, esc?, o: opciones de VE.bicho}]`: `exp`, `gesto` + `tg`, `habla: ctx.voz(ctx.tg)`, `camina` + `ph`, `sombrero`, `brazoI`/`brazoD`… (`PERSONAJES_CURIOSIDAD.md`). Fichas listas en `VE.cur.piezas` (`HERO`, `COMP`, `POLI`, `JEFE`; `bicho(ficha, extra)` las combina).
  - `objetos: [nodos VE.vol]` añadidos al lugar; `amb: {...}` cambia la luz; `tinta`, `enfoque: false` (todo nítido).
- **Director automático: `VE.cur.escena(esc, t, ctx, def)`**: la forma normal de escribir `escenas.js` (una escena = un párrafo), declarada en vez de programada:
  - `lugar`, `personajes: {nombre: {ficha: 'HERO'|'COMP'|'POLI'|'JEFE' u objeto, x, z, o}}`, `habla: 'nombre'` (boca con la voz; sin él, narrador).
  - `acciones: [{en: 'palabra' (n) o t, quien, exp | gesto (dura) | ir: [x, z] (dur, camina solo) | camina | giro}]`: pasan cuando la voz dice esa palabra.
  - Planos automáticos: un plano nuevo cada ~2,5 s (`cada`) que empieza en una palabra; **sin corte seco**: la cámara viaja ~1 s del plano anterior al nuevo (`transicion`; `corte: true` en un plano = corte seco), rotando general / medio / primer con movimiento de cámara y foco en los personajes; la 1.ª escena arranca en la cara (gancho); `giro: true` cierra la escena en primer plano del protagonista. Para fijarlos: `planos: [{plano, mov, foco: 'nombre', en: 'palabra', lugar}]`. `VE.cur.planos(ctx, def)` devuelve la lista para revisarla.
- **Lugar propio de un vídeo**: `VE.cur.registrar('nombre', fn)` con las piezas de `VE.cur.piezas` (caja, cil, esf, TX, CAM, render2, gente…), copiando la forma de un lugar de `curiosidad.js`.
- **Subtítulo de una palabra**: `subtitulos: {estilo: 'palabra', tam, y, clave: ['palabra del giro']}` en `escenas.js`; lo pinta el runner con `VE.cur.subtitulo` (§5).
- **Cierre**: ninguno. Este tipo **no lleva CTA ni letrero** (decisión del usuario: igual que las referencias). `VE.ed.cierre` solo si el usuario lo pide para un vídeo concreto.
- Falta (mejoras, no bloquean): acciones de coger objeto y sentarse; medir el coste real de render por fotograma.

## 5. Subtítulos
Una palabra cada vez (como en la referencia; `VE.cur.subtitulo`), centrada, tipografía Fredoka 700, ~4 % del alto (`tam` 78), entra con un pequeño salto, trazo oscuro grueso para legibilidad sobre cualquier luz, a ~72 % de la altura (`y`; zonas seguras estimadas, sin verificar). Sin palabra resaltada de color, como en las referencias (`clave` existe, amarillo `#ffd54a`, solo si el usuario lo pide).

## 6. Flujo de producción
1. `python3 pipeline/vid.py nuevo <tema> --tipo curiosidad` (crea `escenas.js` con la plantilla de `VE.cur`: gancho en primer plano, desarrollo, giro y letrero).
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
