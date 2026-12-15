# CONTEXTO DEL PROJECT «CURIOSIDAD» (adjuntar en Conocimiento del Project)

Material de consulta para escribir y montar los Shorts del tipo `curiosidad` con el motor `randonautico71-spec/Video-imagen`. Lo que hay que hacer y en qué orden está en las **instrucciones del Project** (`INSTRUCCIONES_PROYECTO_CURIOSIDAD.md`). Con el repositorio conectado, las guías completas están en `docs/TIPO_CURIOSIDAD.md`, `docs/GUION_CURIOSIDAD.md` y `docs/PERSONAJES_CURIOSIDAD.md`.

## 1. Ficha (`config/tipos.json` → `curiosidad`)
| Parámetro | Valor |
|---|---|
| Formato | 1080×1920, 30 fps, `ss 1` |
| Duración por defecto | 45–65 s |
| Duración ampliable si se pide | 65–180 s (`duracion_ampliable_s`) |
| Voz | Carmen |
| Música | `curiosos`, −14 LUFS |
| Subtítulos | una palabra cada vez (`subtitulos: {estilo: 'palabra'}`) |
| Cierre | **sin letrero ni CTA** (`letrero_final: false`), cola de 0,8 s |
| Ligero | < 10 MB |

## 2. Guion de ejemplo (FICCIÓN inventada solo para enseñar la forma; ~150 palabras ≈ 55 s)
```
[gancho]      En Villafría está prohibido abrir tiendas los domingos… y la ferretería del pueblo vende más que nunca ese día.   ← paradoja, 0–5 s
[situación]   Imagina que es domingo. Persiana bajada, cartel de «CERRADO», y aun así una cola que da la vuelta a la manzana.
[escalada]    Así que el alcalde manda al guardia. Entonces el guardia llega, mira la cola… y se pone a la cola.
              Aun así, el alcalde no se rinde: prohíbe también las colas. Y el ferretero reparte sillas para que la gente
              «espere sentada».                                                                                  ← detalle absurdo
[pregunta]    ¿Cómo puede vender una tienda cerrada?
[giro 65-82 %] Verás, la ley prohíbe abrir tiendas, pero no prohíbe prestar herramientas… a cambio de un «donativo».
[remate]      Así que, oficialmente, en Villafría nadie ha comprado nunca un martillo en domingo.                   ← sin CTA
```
Para un vídeo real, el tema es propio y cada hecho lleva fuente en `datos.md`. Nunca se reutiliza el tema ni el guion de un vídeo de otro canal.

## 3. Cómo se escribe `escenas.js` (una llamada por párrafo)
```js
const ANA = { ficha: 'HERO', x: .3, z: .6, o: { exp: 'aburrido' } };
VE.proyecto({
  estilo: 'DARK',
  subtitulos: { estilo: 'palabra', tam: 78 },
  escenas: [
    (esc, t, ctx) => VE.cur.escena(esc, t, ctx, {
      lugar: 'oficina',                                     // ver §4
      personajes: { ana: ANA, jefe: { ficha: 'JEFE', x: -1, z: -2.5 } },
      habla: 'ana',                                         // boca con la voz; sin habla = narrador
      acciones: [                                           // ocurren cuando la voz dice la palabra
        { en: 'secreto', quien: 'ana', exp: 'sorpresa', gesto: 'manos_cabeza' },
        { en: 'jefe', quien: 'jefe', gesto: 'senala' },
        { en: 'sale', quien: 'ana', ir: [1.5, -3], dur: 2 },   // camina hasta ese punto
      ],
      amb: { /* luz propia del acto, opcional */ },
    }),
    (esc, t, ctx) => VE.cur.escena(esc, t, ctx, { lugar: 'premios', personajes: { ana: ANA }, giro: true }),   // giro: termina en primer plano
  ],
});
```
- **Planos automáticos**: un plano nuevo cada ~2,5 s (`cada`), que empieza en una palabra. Va alternando general, medio y primer plano. La **cámara viaja ~1 s** de un plano al siguiente (`transicion`), sin corte seco.
- La **1.ª escena arranca en la cara** del protagonista (el gancho) y `giro: true` termina la escena en primer plano.
- **Planos a mano**: `planos: [{plano: 'general'|'medio'|'primer', mov: 'empuje'|'alejar'|'paneo'|'subida'|'bajada'|'orbita', foco: 'ana', en: 'palabra', corte: true?}]`.
- `VE.cur.planos(ctx, def)` devuelve la lista de planos de una escena para revisarla.
- Una escena = un párrafo del guion: el número de funciones tiene que coincidir con el de párrafos.

## 4. Lugares y personajes disponibles
- **Lugares**: `oficina`, `saloon`, `neon` (calle de noche con carteles), `maquinas`, `premios` (sala de premios de lotería), `oeste` (pueblo de día), `castillo`, `barrio`, `carretera`, `taller`.
  - Para verlos: `demo/lugares.html?lugar=<nombre>&plano=general|medio|primer&mov=<tipo>&k=0..1`.
  - Un lugar nuevo para un tema se crea con `VE.cur.registrar('nombre', fn)` y las piezas de `VE.cur.piezas` (caja, cil, esf, TX, CAM, render2, gente…), siguiendo uno de `engine/estilos/curiosidad.js`.
- **Fichas**:
  - `HERO`: naranja, con cámara colgada.
  - `COMP`: azul, con gafas.
  - `POLI`: gorra y corbata.
  - `JEFE`: traje y pelo gris.
  - Se puede pasar una ficha propia: `{cuerpo: '#color', pelo: '#color', pant, acc: 'camara'|'corbata', gafas: 1, sombrero: 'gorra'|'vaquero'|'vaqueroN'}`.
- **Expresiones (`exp`)**: `aburrido` (la de reposo de las referencias), `sorpresa`, `pícaro`, `carcajada`, `preocupado`, `sospecha`.
- **Gestos (`gesto`)**: `saluda`, `senala`, `encoge`, `piensa`, `manos_cabeza`, `brazos_arriba`, `rie`. Duran ~2,4 s (`dura`).
- **Otros**: `camina: 1`, `giro: -1..1` (cabeza de tres cuartos), `brazoI`/`brazoD`, `esc` (tamaño).

## 5. Montaje que imita a las referencias (resumen)
| Momento | Plano | Acción |
|---|---|---|
| Gancho | primer plano de la cara + empuje | expresión de sorpresa o de cansancio |
| Situación | general o aéreo que sitúa + paneo | el protagonista entra o camina |
| Escalada | medio y primer plano alternos | un gesto por paso, el detalle absurdo bien visible |
| Pregunta | primer plano | `sospecha` o `preocupado` |
| Giro | **primer plano + empuje** (`giro: true`) | cambio de cara con la palabra clave |
| Remate | general que se aleja | se acaba en la última palabra; **ni letrero ni CTA** |

- **Luz por acto**: una paleta por escena (`amb`) y un tono distinto para el giro.
- **Carteles y pantallas** siempre dentro del mundo.
