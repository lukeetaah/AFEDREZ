# AFEDREZ — decisiones de diseño de la primera versión

## Decisiones tomadas

1. **9 × 7 en vez de 9 × 13:** la solicitud final prioriza una cancha compacta; siete jugadores y 60 acciones producen una partida legible en celular.
2. **Una acción por turno:** hace visible la alternancia y evita que la pelota desaparezca en combinaciones largas.
3. **Conducción libre de una casilla:** el rol sigue importando sin convertir la pelota en una pieza de ajedrez rígida.
4. **Pases deterministas con intercepción:** la línea permite leer el riesgo y el rival puede cortar sin una tirada.
5. **Presión por apoyo:** la cercanía sola no vuelve inútil la posesión; un compañero cercano protege al portador.
6. **Arquero como bloqueador de zona:** puede moverse poco pero cubre objetivos cercanos. No es invulnerable.
7. **Reinicio al gol:** evita saques ambiguos y previene bloqueos permanentes.
8. **WebRTC sin backend:** PeerJS resuelve la señalización liviana; el anfitrión es la autoridad que valida cada acción.
9. **Base de despliegue configurable:** Vercel sirve desde `/`; GitHub Pages usa `VITE_BASE_PATH=/AFEDREZ/`. Una base fija de repositorio provocaba que Vercel cargara el HTML sin encontrar los módulos JavaScript.
10. **Bloqueo explícito de partidas:** si después de una acción el equipo al que le toca no tiene jugadas legales, el partido termina por el marcador actual en vez de dejar una pantalla sin salida.
11. **Feedback de estado visible:** el último evento se muestra sobre la cancha, además del historial, para que un pase cortado, una atajada o una invalidación no parezcan una falta de respuesta.
12. **Gambeta contextual:** el portador puede quebrar una marca cercana con un movimiento en L si hay una ruta libre y no existe doble cobertura en la salida. Es una herramienta de recuperación, no un salto gratuito.
13. **Anti-bucle de presión:** quien pierde la pelota no puede recuperarla de inmediato en el turno siguiente. Esto conserva la posibilidad de contra-presionar sin convertir una igualdad posicional en una repetición infinita.

## Riesgos abiertos

- El fuera de juego simplificado puede exigir una explicación visual más fuerte en pruebas con jugadores reales.
- La IA usa una evaluación heurística corta; es competitiva para aprender, pero no pretende ser un rival experto.
- PeerJS depende del servidor de señalización y de la red del jugador; una red corporativa o móvil restrictiva puede impedir la partida.
- Todavía falta prueba de diversión con personas ajenas al desarrollo para ajustar el límite de 60 acciones, apoyo y alcance de roles.

## Próximas mediciones

Registrar en sesiones de prueba: tiempo hasta el primer pase, cantidad de turnos sin acción útil, frecuencia de goles desde el centro, recuperaciones por apoyo y porcentaje de personas que entienden la pantalla sin leer el reglamento.
