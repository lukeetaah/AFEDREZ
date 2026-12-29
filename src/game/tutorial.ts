import { createInitialState } from './engine'
import type { Action, GameState } from './types'

export type TutorialStep = {
  step: number
  title: string
  instruction: string
  hint: string
  expectedType: Action['type']
}

export const TUTORIAL_STEPS: TutorialStep[] = [
  {
    step: 1,
    title: '1. Abrí la jugada con un pase',
    instruction: 'Seleccioná a El 10 (en E4) y pasale la pelota en línea recta a El 9 (en E5).',
    hint: 'Las casillas celestes muestran pases limpios sin rivales en el medio.',
    expectedType: 'pass',
  },
  {
    step: 2,
    title: '2. Entrá al área para quedar mano a mano',
    instruction: 'Ahora con El 9 (E5), conducí 1 casilla hacia adelante adentro del área rival (fila 6).',
    hint: 'Desde el área (últimas 2 filas), el arquero no llega a cubrir los dos costados.',
    expectedType: 'move',
  },
  {
    step: 3,
    title: '3. ¡Definí al palo libre!',
    instruction: 'Con El 9 adentro del área, elegí uno de los palos marcados en verde (¡GOL!) para convertir.',
    hint: 'El arquero cubre su columna, pero deja abiertos los otros dos palos.',
    expectedType: 'shoot',
  },
]

export function createTutorialState(): GameState {
  const base = createInitialState()
  // Set up a clean, realistic 3-move goal sequence for Barrio Sur (azul)
  const setPos = (id: string, x: number, y: number) => {
    const p = base.players.find((pl) => pl.id === id)
    if (p) p.pos = { x, y }
  }
  setPos('azul-enganche-5', 4, 3) // E4
  setPos('azul-delantero-6', 4, 2) // E5
  setPos('azul-volante-3', 2, 4)
  setPos('azul-volante-4', 6, 4)
  setPos('rojo-arquero-0', 4, 0) // E7
  setPos('rojo-defensor-1', 1, 1)
  setPos('rojo-defensor-2', 7, 1)
  setPos('rojo-volante-3', 2, 2)
  setPos('rojo-volante-4', 6, 2)
  setPos('rojo-enganche-5', 5, 3)
  setPos('rojo-delantero-6', 3, 4)

  base.ball = { x: 4, y: 3 }
  base.possession = 'azul'
  base.turn = 'azul'
  base.lastEvent = 'Práctica de Gol: pasale a El 9, entrá al área y definí al palo libre.'
  base.narrative = [
    { turn: 0, kind: 'coach', text: 'Paso 1: Seleccioná a El 10 (E4) y tocá a El 9 (E5) para darle el pase.' },
  ]
  return base
}
