# AFEDREZ — concepto inicial de producto

**Nombre de trabajo:** AFEDREZ.  
**Bajada tentativa:** fútbol argentino, pensado casillero por casillero.  
**Formato propuesto:** juego digital de estrategia por turnos para navegador y móvil.  
**Estado:** hipótesis de diseño; las reglas deben probarse y balancearse antes de considerarlas definitivas.

## 1. Idea central

Un juego de estrategia futbolística que toma del ajedrez la lectura del espacio, la anticipación y el movimiento de piezas, pero toma del fútbol argentino sus roles, su vocabulario, sus secuencias colectivas y su cultura.

No se gana por capturar al rey. Se gana construyendo una jugada, generando una ventaja y convirtiéndola en gol.

**Principio de diseño:** que alguien que jugó al fútbol reconozca una pared, una cobertura, una salida limpia o un pase entre líneas sin tener que leer un manual de ajedrez.

## 2. Diferenciación propuesta

Los juegos existentes ya mezclan tablero, piezas, pelota, arquero, pases y remates. AFEDREZ debe diferenciarse mediante una combinación concreta:

- **Potrero 7v7 como modo inicial:** menos piezas, partidos cortos y decisiones tácticas legibles.
- **Roles del fútbol argentino:** 5, 8, enganche, lateral, extremo y 9 como identidades funcionales, no solo nombres cosméticos.
- **Reglas mixtas:** movimientos inspirados en geometrías de ajedrez, limitados y adaptados a la función futbolística.
- **Competencia determinista:** sin dados en el reglamento principal. La ventaja surge de espacio, apoyo, línea de pase, orientación y superioridad posicional.
- **Archivo federal del fútbol:** contenido cultural verificable y breve, integrado entre partidos y dentro del tutorial.

## 3. Modo principal del MVP: Potrero 7

### Tablero

Probar un campo de **9 columnas × 13 filas**, con orientación vertical, dos áreas, arcos, carriles y zonas diferenciadas. La geometría es una hipótesis inicial; Codex debe comprobar si el tamaño permite circulación, amplitud y profundidad suficientes para siete piezas por equipo.

### Equipo inicial

Siete piezas por lado:

1. Arquero.
2. Dos defensores.
3. El 5.
4. El 8.
5. Un creador (enganche o extremo, seleccionable en la formación).
6. El 9.

Las formaciones iniciales sugeridas son 2-3-1 y 3-2-1 (incluyendo al arquero en el conteo total como corresponda al motor). El nombre de la formación debe explicitar si cuenta o no al arquero; evitar ambigüedad.

### Movimientos candidatos

Son arquetipos para prototipar, no un reglamento cerrado:

| Rol | Inspiración ajedrecística | Identidad futbolística | Restricción inicial sugerida |
|---|---|---|---|
| Arquero | Rey | Defender el arco y achicar | Un paso por turno dentro del área; reglas especiales para atajar |
| Defensor central | Torre | Cerrar el camino, anticipar, cubrir | Desplazamiento recto corto; no atraviesa piezas |
| Lateral | Caballo / movimiento angular | Dar amplitud y pasar al ataque | Salto angular limitado; debe respetar ocupación y fuera de juego |
| 5 | Alfil | Equilibrar, ofrecer salida y cambiar de frente | Diagonales limitadas; puede habilitar un cambio de frente con línea despejada |
| 8 | Peón avanzado | Llegar, presionar y acompañar | Avance corto y movimiento lateral restringido |
| Enganche | Dama limitada | Recibir entre líneas y filtrar pases | Combinación recta/diagonal de alcance corto; pase filtrado especial |
| Extremo | Caballo o diagonal corta | Encara, rompe por afuera y entra en diagonal | Movimiento de gambeta; limitado por defensores y banda |
| 9 | Peón/promoción adaptada | Fijar centrales, atacar el área y definir | Avance hacia el arco; recibe bonificación posicional para rematar, no para moverse sin límite |

La plantilla 7v7 no puede contener todos esos roles simultáneamente. El prototipo debe seleccionar siete perfiles y permitir que el rol creador sea enganche o extremo. El lateral puede ser uno de los dos defensores según la formación.

## 4. Acciones esenciales

El motor debe ofrecer inicialmente estas acciones:

- **Conducir:** mover al jugador que tiene la pelota siguiendo su perfil de movimiento.
- **Pasar:** transferir la pelota a un compañero por una línea válida. La ruta puede ser bloqueada o interceptada según la posición rival.
- **Pared:** pase y devolución en dos acciones consecutivas, si el rival no corta la secuencia.
- **Gambeta:** superar una marca usando una ruta permitida; debe ofrecer respuesta defensiva y no ser un salto gratuito.
- **Presionar / recuperar:** ocupar una casilla o ruta de pase que amenace la posesión. La recuperación debe depender de reglas visibles y deterministas.
- **Rematar:** enviar la pelota a una de las casillas válidas del arco. El arquero y la ocupación de la línea de tiro determinan si hay gol o atajada.

### Reglas de fútbol a evaluar

- **Fuera de juego:** al momento del pase hacia adelante, evaluar la posición del receptor respecto de la pelota y del último defensor relevante. Hay que definirlo de forma pedagógica y consistente para el tablero.
- **Faltas:** en el MVP, evitar una simulación compleja de infracciones. Empezar con una regla clara de tackle legal/ilegal y una pelota parada simplificada.
- **Córner y saque de arco:** pueden quedar para una segunda iteración si agregan complejidad sin mejorar la diversión inicial.
- **Tiempo:** probar primero un límite por cantidad de acciones o una meta de tres goles. No simular 90 minutos reales en el MVP.

## 5. Principios de balance

1. Cada movimiento legal debe poder explicarse visualmente antes de ejecutarlo.
2. Ningún rol debe ser imprescindible o dominar todas las formaciones.
3. El arquero no puede ser invulnerable, pero tampoco una pieza más que se captura sin respuesta.
4. El pase debe ser tácticamente valioso y tener riesgos legibles.
5. La gambeta no puede ser una teleportación ni un resultado aleatorio.
6. El 5 debe ayudar a organizar, no convertirse en una pieza todopoderosa.
7. La superioridad numérica cerca de la pelota debe importar, sin hacer imposible remontar.
8. La suerte no debe decidir el resultado de una jugada clave en el modo competitivo principal.

## 6. Cultura argentina integrada al juego

La cultura no debe quedar en una bandera celeste y blanca, una voz de relator y una camiseta retro. Tiene que aparecer en el vocabulario, el aprendizaje y los contenidos.

### Léxico táctico

Pared, cambio de frente, salida limpia, presión alta, segunda pelota, pase filtrado, marca escalonada, jugar de primera, retroceder en bloque, atacar el espacio, aguantarla, abrir la cancha y llegar desde atrás.

Cada término debe tener una explicación corta, una animación o ejemplo de tablero y una situación de juego donde se entienda.

### Archivo Federal

Colección opcional de cápsulas breves, con fuentes verificables, sobre:

- El potrero y el fútbol barrial.
- Los clubes sociales y deportivos como espacios comunitarios.
- Fútbol femenino argentino, sus pioneras, su organización y su desarrollo.
- Futsal y otras formas de fútbol.
- Ligas, clubes e historias del interior del país, sin reducir la historia a los equipos más conocidos de Buenos Aires.
- Relatos, canciones, canchas y costumbres de distintas regiones, tratados con contexto y respeto.
- Tácticas y conceptos del juego argentino: el 5, el enganche, el lateral, el 9, la presión, la pausa y la gambeta.

Las cápsulas culturales no otorgan mejoras de atributos ni ventajas competitivas. Son aprendizaje y contexto, no un sistema de pay-to-win ni de trivia que decida quién gana.

## 7. Dirección visual y tono

- Cancha de lectura clara, con estética de tablero y marcas reales de campo.
- Piezas legibles por forma, icono y patrón, no solo por color (accesibilidad para daltonismo).
- Identidad gráfica propia. No replicar la estética, interfaz, iconografía ni composiciones de los juegos existentes.
- Español argentino claro, con opción futura de español neutro.
- Humor y relato medidos. Evitar el cliché del relator gritón en cada movimiento.
- No utilizar escudos, marcas, camisetas oficiales, fotos ni modelos de futbolistas reales sin autorización.

## 8. MVP recomendado

### Incluir

- Tutorial interactivo corto.
- Partida local para dos personas en un mismo dispositivo.
- Modo contra una IA simple, solo cuando las reglas base estén estables.
- Una formación por defecto y al menos dos variantes probadas.
- Conducción, pase, pared, presión/recuperación y remate.
- Fuera de juego simplificado, siempre que el tablero lo soporte sin confusión.
- Historial básico de movimientos y botón para reiniciar.
- Diseño responsive para escritorio y móvil.
- Pruebas unitarias del motor de reglas.

### Dejar fuera inicialmente

- Cuentas, registro, backend, rankings globales y matchmaking.
- Compras, monetización y anuncios.
- Clubes oficiales, licencias, escudos y futbolistas reales.
- Animaciones 3D costosas.
- Editor complejo de formaciones.
- Reglamento completo de 11 contra 11.
- Simulación integral de árbitro, tarjetas, lesiones, sustituciones y los 90 minutos.

## 9. Preguntas que el prototipo debe resolver

- ¿La cancha de 9×13 es el tamaño correcto o hay que ajustar el aspecto?
- ¿Siete piezas por equipo generan suficiente amplitud y profundidad?
- ¿Qué roles deben tener movimientos de inspiración ajedrecística y cuáles necesitan movimientos propios?
- ¿El juego se entiende mejor con turnos alternados estrictos o con dos acciones consecutivas por equipo?
- ¿El fuera de juego agrega táctica o genera fricción excesiva?
- ¿La resolución determinista de tackles y tiros es clara y justa?
- ¿El contenido cultural se integra de manera natural sin interrumpir el partido?

La respuesta tiene que venir de prototipos jugables y pruebas, no solo de intuición.
