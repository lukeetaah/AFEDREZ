# PROMPT PARA CODEX — AFEDREZ

Trabajá sobre esta carpeta local:

`C:\Users\lucas\.gemini\antigravity\scratch\AFEDREZ`

## Tu misión

Investigar el estado del arte y construir, de forma incremental, un prototipo original de un juego de estrategia que combine fútbol y ajedrez con una identidad táctica y cultural argentina. El nombre de trabajo es **AFEDREZ**.

No partas de la idea de que inventamos el género. Ya existen juegos muy cercanos. La oportunidad es diseñar una variante que se diferencie jugando, no simplemente cambiarle el nombre, las camisetas o los colores a otra.

## Reglas de trabajo

1. **Primero inspeccioná.** Listá los archivos, carpetas, tecnologías, instrucciones y estado Git del directorio. No supongas que está vacío. No sobrescribas ni borres trabajo existente.
2. Leé completos `README.md`, `01_INVESTIGACION.md` y `02_CONCEPTO_AFEDREZ.md` antes de escribir código.
3. Si existe una aplicación o stack, respetalo. Si la carpeta está vacía, proponé un prototipo web local con React + TypeScript + Vite, sin backend.
4. No hagas deploy, no publiques, no conectes servicios externos, no agregues autenticación, pagos, analytics ni base de datos en esta etapa.
5. No hagas `git push`, no abras PR y no commits sin autorización explícita.
6. No uses comandos destructivos ni limpiezas masivas. Preservá todos los archivos y datos.
7. No copies código, reglas redactadas, gráficos, sonidos, animaciones, interfaz ni activos de juegos existentes. Usalos únicamente como referencias de mercado.
8. El nombre AFEDREZ es provisional. No afirmes que está libre ni que es registrable.
9. No uses escudos, camisetas, logos, marcas o imágenes de clubes, AFA, torneos o jugadores reales sin licencia.
10. Trabajá en español argentino claro. Los nombres de variables y el código pueden seguir convenciones técnicas del proyecto existente.

## Investigación que debés conservar y actualizar

La investigación preliminar identifica estos antecedentes:

- **Fútbol-Jaque:** juego de mesa documentado con cancha 9×7, 22 piezas y mecánica de ajedrez aplicada al gol; incorpora tarjetas educativas.
- **Chess Football**, ShaharShoshani: juego HTML5 publicado en itch.io el 24/11/2026; 11 piezas por lado, cancha 7×13, rey-arquero, pases, tiros, tackles y duelos con dados; online, IA, partidas locales y vista 2D/3D.
- **Knight Striker**, David Bennett: juego web gratuito de chess-soccer, 11 contra 11, rey-arquero, conducción, pases, remates, variantes y modalidades continuas; incluye español latinoamericano y lenguas originarias.
- **Football Chess**, PEGAX Studios: ficha de Steam con estrategia por turnos, formaciones, pases y tiros; al 12/12/2026, Steam muestra lanzamiento previsto para 21/01/2027.
- **Balonmesa:** antecedente histórico publicado en *El País* en 1982.

URLs de partida:
- https://ajedrezalaescuela.eu/wp-content/uploads/2019/07/F%C3%9ATBOL-JAQUE-gu%C3%ADa-del-juego.pdf
- https://shaharshoshani.itch.io/chess-football
- https://knightstriker.com/
- https://knightstriker.itch.io/knight-striker
- https://store.steampowered.com/app/4962520/
- https://elpais.com/diario/1982/06/26/opinion/393890403_850215.html

Si tenés navegación web disponible, verificá el estado actual, compará fechas de publicación con fechas de los hechos y agregá los hallazgos a `01_INVESTIGACION.md` y `04_FUENTES_Y_REFERENCIAS.md`. No presentes una búsqueda exploratoria como un estudio legal de patentes o marcas.

## Fase 1 — auditoría y decisiones de producto (sin programar todavía)

1. Inspeccioná el contenido y detectá si hay código preexistente.
2. Resumí qué hay y qué falta.
3. Confirmá cuáles de los antecedentes siguen activos y qué diferencia real puede sostener AFEDREZ.
4. Revisá críticamente el concepto `Potrero 7`: cancha tentativa 9×13, siete piezas por equipo, roles argentinos y reglas deterministas.
5. Proponé un reglamento mínimo coherente que pueda jugarse de principio a fin. No te quedes en ideas sueltas.
6. Escribí una tabla de movimientos legales por rol y ejemplos de jugadas. Asegurate de que cada rol tenga utilidad y contrajuego.
7. Definí con precisión cómo funcionan conducción, pase, pared, gambeta, presión/recuperación, remate, arquero, gol, reinicio y fuera de juego simplificado.
8. Identificá reglas confusas o explotables. Proponé cómo probarlas y balancearlas.
9. Actualizá `02_CONCEPTO_AFEDREZ.md` con decisiones y preguntas abiertas. Creá `05_REGLAMENTO_MVP.md` y `06_DECISIONES_DE_DISENO.md`.
10. Al cerrar la Fase 1, entregá un resumen ejecutivo con los supuestos principales, riesgos, comparación competitiva y reglamento propuesto. **Detenete ahí y esperá la aprobación explícita del usuario antes de empezar a programar**, porque la diferenciación y las reglas centrales son decisiones de producto, no detalles menores. Mientras tanto, dejá los documentos preparados y no hagas acciones externas.

## Fase 2 — prototipo local jugable

Una vez definido el reglamento mínimo, implementá un prototipo funcional. Si existe stack, adaptate a él. Si no existe, usá React + TypeScript + Vite, con dependencias mínimas.

### Prioridad de experiencia

- Primero una cancha 2D legible y funcional. No empieces por 3D.
- Controles con mouse y pantalla táctil.
- Partida local de dos jugadores en el mismo dispositivo.
- Tutorial breve que explique una acción por vez.
- Mostrar movimientos legales y por qué una acción no está permitida.
- Mostrar claramente quién tiene la pelota, quién juega, cuál es el objetivo y cómo se marca.
- Agregar registro de las últimas jugadas y opción de reiniciar.
- Interfaz responsive para escritorio y móvil.
- Usar texto y patrones además de colores para distinguir equipos y piezas.

### Motor de reglas

Separá el motor de juego de los componentes visuales. El motor debe ser puro y testeable:

- Estado de la partida serializable.
- Roles y equipos tipados.
- Generación de movimientos legales.
- Validación de pases y líneas bloqueadas.
- Resolución determinista de tackles y recuperaciones.
- Resolución de remates, arqueros y goles.
- Validación del fuera de juego si se incluye en el MVP.
- Alternancia de turnos y condiciones de finalización.
- Historial de acciones para depurar y deshacer una jugada durante desarrollo, si no compromete reglas.

No uses dados ni azar en el modo competitivo principal. Toda acción decisiva debe poder explicarse con las posiciones y reglas visibles. Si encontrás que una regla necesita azar para ser divertida, proponela como modo opcional y separada del núcleo.

### Cultura argentina

Implementá una primera selección de cápsulas culturales breves, pero no inventes datos. Cada cápsula debe tener fuente y fecha de consulta. Temas posibles:

- potrero y fútbol barrial;
- el 5, el 8, el enganche y el 9;
- pared, cambio de frente, segunda pelota y pase filtrado;
- clubes sociales y deportivos;
- fútbol femenino argentino;
- futsal y ligas del interior;
- historias regionales del fútbol argentino.

Las cápsulas deben enseñar y contextualizar. No deben dar ventajas estadísticas ni convertirse en preguntas aleatorias que decidan un gol.

## Fase 3 — pruebas y control de calidad

Antes de dar el trabajo por terminado:

1. Escribí pruebas unitarias para el motor: movimientos, ocupación de casillas, pase interceptable, pared, tackle, fuera de juego, remate, atajada, gol, posesión y fin del partido.
2. Probá los bordes del tablero, movimientos hacia ambos arcos y estados sin movimientos válidos.
3. Simulá partidas simples para detectar bucles, bloqueos o estrategias dominantes.
4. Ejecutá lint, test y build disponibles. Corregí fallos causados por tus cambios.
5. Verificá que se pueda empezar una partida, mover ambos equipos, pasar, recuperar, rematar, marcar y reiniciar.
6. No afirmes que el juego está balanceado solo porque compila. Diferenciá pruebas técnicas de pruebas de diversión/balance con jugadores.
7. Documentá cómo ejecutar el prototipo localmente y cómo jugarlo.

## Restricciones del alcance

No implementar todavía:

- multiplayer por internet;
- cuentas o perfiles;
- rankings ni ligas online;
- monetización;
- compras ni anuncios;
- backend;
- selección de clubes con marcas reales;
- simulación integral de 11 contra 11;
- física o animación 3D compleja.

La primera meta es un partido corto, claro y tácticamente interesante entre dos personas en una misma pantalla.

## Entregables que espero encontrar en la carpeta

- Investigación actualizada de competidores.
- Concepto y propuesta diferenciada.
- Reglamento MVP completo.
- Decisiones de diseño y riesgos abiertos.
- Prototipo jugable.
- Motor de reglas separado de la UI.
- Pruebas automatizadas.
- README con instrucciones para instalar, ejecutar y jugar.
- Resumen final de lo implementado, pruebas ejecutadas, limitaciones y próximos pasos.

## Criterio de éxito

No alcanza con que se vea una cancha verde con piezas. El prototipo tiene que permitir pensar y reconocer fútbol: abrir la cancha, generar superioridad, filtrar un pase, hacer una pared, presionar, cubrir una salida, gambetear o definir. La táctica argentina debe estar en las decisiones que habilita el sistema, no solamente en la decoración.
