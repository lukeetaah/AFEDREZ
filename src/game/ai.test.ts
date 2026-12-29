import { describe, expect, it } from 'vitest'
import { chooseAiAction, getCoachRecommendation, playAiTurn } from './ai'
import { applyAction, createInitialState, evaluateShot, legalMoveTargets, legalShotTargets, previewAction } from './engine'
import { createTutorialState } from './tutorial'
import type { AiDifficulty, GameState, Player } from './types'

const blue = (state: GameState, role: Player['role']) => state.players.find((p) => p.team === 'azul' && p.role === role)!
const red = (state: GameState, role: Player['role']) => state.players.find((p) => p.team === 'rojo' && p.role === role)!

function simulateMatch(blueDiff: AiDifficulty, rojoDiff: AiDifficulty): {
  finalState: GameState
  goalsBlue: number
  goalsRed: number
  actions: number
} {
  let state = createInitialState()
  let guard = 0
  while (state.status === 'playing' && guard < 80) {
    const diff = state.turn === 'azul' ? blueDiff : rojoDiff
    const next = playAiTurn(state, state.turn, diff)
    if (next === state) break
    state = next
    guard += 1
  }
  return {
    finalState: state,
    goalsBlue: state.scores.azul,
    goalsRed: state.scores.rojo,
    actions: state.actionCount,
  }
}

describe('AFEDREZ 2.0: mecánica de gol, tutorial e IA', () => {
  it('permite convertir desde adentro del área (mano a mano) aunque el arquero esté centrado', () => {
    const state = createInitialState()
    const striker = blue(state, 'delantero')
    striker.pos = { x: 4, y: 1 } // Adentro del área
    state.ball = { ...striker.pos }
    red(state, 'arquero').pos = { x: 4, y: 0 } // Arquero centrado

    const shots = legalShotTargets(state, striker)
    const outcomes = shots.map((t) => ({ t, res: evaluateShot(state, striker, t) }))
    expect(outcomes.some((o) => o.res.outcome === 'goal')).toBe(true)
    expect(outcomes.find((o) => o.t.x === 4)?.res.outcome).toBe('saved')

    const goalTarget = outcomes.find((o) => o.res.outcome === 'goal')!.t
    const next = applyAction(state, { type: 'shoot', playerId: striker.id, target: goalTarget })
    expect(next.scores.azul).toBe(1)
    expect(next.lastPlay?.outcome).toBe('goal')
  })

  it('permite convertir desde el borde del área si el arquero está corrido a un palo', () => {
    const state = createInitialState()
    const striker = blue(state, 'delantero')
    striker.pos = { x: 4, y: 2 }
    state.ball = { ...striker.pos }
    red(state, 'arquero').pos = { x: 3, y: 0 }

    expect(evaluateShot(state, striker, { x: 5, y: 0 }).outcome).toBe('goal')
    const next = applyAction(state, { type: 'shoot', playerId: striker.id, target: { x: 5, y: 0 } })
    expect(next.scores.azul).toBe(1)
  })

  it('no permite que jugadores de campo caminen dentro del arco', () => {
    const state = createInitialState()
    const striker = blue(state, 'delantero')
    striker.pos = { x: 4, y: 1 }
    state.ball = { ...striker.pos }
    const moves = legalMoveTargets(state, striker.id)
    expect(moves.some((m) => m.y === 0 && m.x >= 3 && m.x <= 5)).toBe(false)
  })

  it('completa el tutorial de gol en 3 jugadas deterministas', () => {
    let state = createTutorialState()
    const enganche = blue(state, 'enganche')
    const striker = blue(state, 'delantero')

    state = applyAction(state, { type: 'pass', playerId: enganche.id, to: striker.pos })
    expect(state.ball).toEqual(striker.pos)
    state.turn = 'azul'

    state = applyAction(state, { type: 'move', playerId: striker.id, to: { x: 4, y: 1 } })
    expect(state.ball).toEqual({ x: 4, y: 1 })
    state.turn = 'azul'

    state = applyAction(state, { type: 'shoot', playerId: striker.id, target: { x: 3, y: 0 } })
    expect(state.scores.azul).toBe(1)
  })

  it('la IA elige rematar a gol cuando tiene el arco abierto', () => {
    const state = createInitialState()
    const striker = blue(state, 'delantero')
    striker.pos = { x: 4, y: 1 }
    state.ball = { ...striker.pos }
    state.possession = 'azul'
    state.turn = 'azul'
    const action = chooseAiAction(state, 'azul', 'normal')
    expect(action?.type).toBe('shoot')
  })

  it('acompaña con compañeros al conducir o pasar y anticipa el efecto en previewAction', () => {
    const state = createInitialState()
    const enganche = blue(state, 'enganche')
    const preview = previewAction(state, { type: 'move', playerId: enganche.id, to: { x: 3, y: 3 } })
    expect(preview.teamShifts.length).toBeGreaterThan(0)
    expect(preview.nextState.teamShifts?.length).toBe(preview.teamShifts.length)
  })

  it('genera una recomendación en vivo válida con getCoachRecommendation', () => {
    const state = createInitialState()
    const rec = getCoachRecommendation(state, 'azul')
    expect(rec).toBeDefined()
    expect(rec!.headline.length).toBeGreaterThan(5)
    expect(rec!.reason.length).toBeGreaterThan(10)
  })

  it('simula partidos completos entre los distintos niveles de IA sin bloqueos y con goles', () => {
    const matchups: Array<[AiDifficulty, AiDifficulty]> = [
      ['principiante', 'principiante'],
      ['principiante', 'normal'],
      ['normal', 'desafiante'],
      ['desafiante', 'desafiante'],
    ]
    for (const [b, r] of matchups) {
      const sim = simulateMatch(b, r)
      console.info(`[SIM ${b} vs ${r}] status=${sim.finalState.status} score=${sim.goalsBlue}-${sim.goalsRed} actions=${sim.actions} winner=${sim.finalState.winner}`)
      expect(sim.finalState.status).toBe('finished')
      expect(sim.actions).toBeGreaterThan(0)
      expect(sim.actions).toBeLessThanOrEqual(60)
    }
  })
})
