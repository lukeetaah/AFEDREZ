# AFEDREZ

AFEDREZ es un juego web de estrategia por turnos: fútbol argentino, pensado casillero por casillero. El modo inicial es **Potrero 7**, una cancha de 9 × 7 con siete jugadores por equipo, pases, conducción, gambeta, presión y remate. No usa dados.

## Ejecutar localmente

```bash
npm install
npm run dev
```

En desarrollo Vite sirve la app desde `/`. Si se usa la publicación histórica de GitHub Pages, el workflow aplica automáticamente la subruta `/AFEDREZ/`. Abrí la URL que muestra Vite y elegí un modo:

- **Contra la IA:** la computadora juega con las mismas reglas deterministas.
- **Dos jugadores:** turnos alternados en el mismo dispositivo.
- **Invitar a un amigo:** el anfitrión crea una sala WebRTC con PeerJS y comparte el enlace.

También están disponibles `npm run test`, `npm run lint`, `npm run build` y `npm run preview`.

## Publicación

Vercel puede usar el build estándar `npm run build` y publicar la carpeta `dist/` desde la raíz `/`. La configuración evita buscar los assets en `/AFEDREZ/`, que era la causa de la pantalla blanca al servir el proyecto en un dominio raíz.

El workflow de `.github/workflows/deploy.yml` compila y publica automáticamente en GitHub Pages cuando se actualiza `main`; allí define `VITE_BASE_PATH=/AFEDREZ/`. En la configuración del repositorio hay que seleccionar GitHub Actions como fuente de Pages. La URL prevista es:

<https://lukeetaah.github.io/AFEDREZ/>

El enlace online usa la raíz en Vercel y conserva `/AFEDREZ/` en Pages, agregando `?match=...`. PeerJS necesita que ambos navegadores tengan acceso a internet y puede requerir permitir conexiones WebRTC en redes restrictivas; no hay servidor propio ni cuentas.

## Estructura

- `src/game/engine.ts`: motor puro y serializable de reglas.
- `src/game/ai.ts`: selección determinista de jugadas de la IA.
- `src/game/online.ts`: señalización y sincronización PeerJS/WebRTC.
- `src/App.tsx` y `src/styles.css`: interfaz responsive.
- `src/game/engine.test.ts`: pruebas del núcleo.
- `AFEDREZ-paquete-inicial/AFEDREZ/`: investigación y documentos originales conservados, más el reglamento y decisiones de implementación.

El nombre AFEDREZ es de trabajo y no implica disponibilidad marcaria. No se usan escudos, clubes ni jugadores reales.
