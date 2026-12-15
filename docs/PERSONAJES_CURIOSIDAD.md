# PERSONAJES del tipo CURIOSIDAD (biblia de diseño, ampliable)

Estilo: personajes **sencillos en 2D** que viven en un mundo 3D iluminado (ver `docs/TIPO_CURIOSIDAD.md`). Estas medidas salen del prototipo `demo/estilo_ref.html` (función `bicho`) y de lo visto en el Short de referencia; sirven de punto de partida y se ajustan con el usuario. Se pide al usuario aprobar el diseño antes de producir un vídeo real.

## 1. Anatomía base (unidades en «metros de escena» k; 1 = lo que mide un metro en pantalla a esa distancia)
| Pieza | Forma | Medida (prototipo) |
|---|---|---|
| Cabeza | **huevo** (elipse más alta que ancha), piel clara `#f6efe6`, contorno oscuro | radios 0,27 × 0,31 |
| Pelo | casquete sobre la parte alta de la cabeza (color propio) | radios 0,28 × 0,17 |
| Cuerpo | **alubia** (elipse vertical) con degradado lateral color→sombra | radios 0,30 × 0,40 |
| Piernas | **líneas finas** oscuras con pantalón fino, desde la cadera | largo 0,78 |
| Pies | óvalos pequeños oscuros | 0,09 × 0,04 |
| Brazos | trazos gruesos del color del cuerpo con contorno | largo 0,30 |
| Contorno | oscuro `#1a1020`, grosor ~3,5 % de k | en todas las piezas |
| Sombra | elipse en el suelo + brillo aditivo del color del lugar | radio 0,42 × 0,10 |

Siluetas legibles de lejos: cabeza grande, cuerpo de color vivo, piernas finas. Sin manos con dedos, sin nariz visible; la cara es mínima.

## 2. Cara y expresiones
Ojos = puntos oscuros pequeños; cejas = trazos finos; boca = arco. Las expresiones se hacen moviendo solo cejas, párpados y boca:
- **neutro / cansado** (párpados medio caídos, ceja plana): expresión por defecto del Short de referencia.
- **duda** (una ceja arriba, boca ladeada) · **sorpresa** (ojos grandes, boca «o») · **sonrisa pícara** (ojos cerrados en arco) · **ojos en blanco** (círculos con pupila pequeña, para el giro cómico) · **grito / alegría** (boca abierta amplia).
- Gafas, sombrero, uniforme y corbata **identifican** a los secundarios (agente, tendero, jefe). Gestos de cuerpo entero: cabeza ladeada, encogerse de hombros, señalar.

## 3. Reparto (plantilla; se rellena por vídeo)
| Rol | Cuerpo | Pelo/Accesorio | Uso |
|---|---|---|---|
| **Protagonista** | naranja `#f08a1c` / sombra `#b8560a` | pelo castaño, cámara colgada | el que descubre o recorre el lugar; el espectador lo sigue |
| **Compañero** | azul `#3b4a96` / `#232d66` | pelo negro | el que explica o duda |
| **Autoridad** | azul marino con gorra | gorra/uniforme | policía, guarda, jefe |
| **Dependiente / figurante** | morado `#7b4fb0`, rojo `#d34a4a` | variados | gente de fondo, quien ejecuta el truco |
Un mismo protagonista y un mismo color **en todos los vídeos del canal** para que sea reconocible; la ropa de los secundarios cambia con el tema. Máx. 4–5 personajes a la vez en pantalla.

## 4. Acciones (catálogo; las marcadas ✔ existen en el prototipo)
✔ caminar (ciclo de paso, rebote leve) · ✔ saludar (brazo) · ✔ ladeo de cabeza al mirar · parar y girarse · señalar · coger y entregar objeto · sentarse en taburete · correr · asustarse (salto atrás) · apilar/llevar objetos.
Regla de oro: el personaje solo hace lo que dice la frase; si la narración no lo pide, se queda en idle (respira, parpadea).

## 5. Color y luz sobre los personajes
- El personaje mantiene su color base; el lugar le añade **tinte** (rosa/morado en neón, ámbar en interior cálido) y un **reflejo** en el suelo.
- Contraste mínimo: contorno oscuro siempre, para que no se pierdan sobre fondos claros o muy iluminados.

## 6. Cámara respecto a los personajes
Primer plano (cabeza ocupa ~35 % del alto del encuadre) solo para el giro y las expresiones; plano medio para la acción; plano general o aéreo para situar. Los personajes se escalan con la distancia de la cámara, nunca con un tamaño fijo en pantalla.

## 7. Por decidir con el usuario
- Nombre y rasgos fijos del protagonista del canal; si tiene catchphrase o gesto de marca.
- Si el canal es de @randonautico o nuevo (marca, letrero, nombre).
- Paleta definitiva (¿mismo naranja del prototipo?) y si hay un animal o mascota recurrente.
- Idioma de la narración y de los carteles dentro del mundo.
