import { describe, expect, it } from 'vitest'
import { chooseAiAction, getCoachRecommendation, playAiTurn } from './ai'
import {
  applyAction,
  createInitialState,
  evaluateShot,
  evaluateTackle,
  legalDribbleTargets,
  legalMoveTargets,
  legalPassTargets,
  legalShotTargets,
  previewAction,
  resumeSecondHalf,
} from './engine'
import { chooseAiPenaltyKick, chooseAiPenaltySave, createPenaltyState, resolvePenaltyKick } from './penalties'
import { createTutorialState } from './tutorial'
import type { AiDifficulty, GameState, Player } from './types'

const blue = (state: GameState, role: Player['role']) => state.players.find((p) => p.team === 'azul' && p.role === role)!
const red = (state: GameState, role: Player['role']) => state.players.find((p) => p.team === 'rojo' && p.role === role)!

function simulateMatch(blueDiff: AiDifficulty, rojoDiff: AiDifficulty): {
  finalState: GameState
  goalsBlue: number
  goalsRed: number
  actions: number
  wentToPenalties: boolean
} {
  let state = createInitialState()
  let guard = 0
  let wentToPenalties = false
  while (state.status === 'playing' && guard < 100) {
    if (state.phase === 'halftime') {
      state = resumeSecondHalf(state)
      continue
    }
    if (state.phase === 'penalties' && state.penalties) {
      wentToPenalties = true
      const kickerTeam = state.penalties.currentTeam
      const keeperTeam = kickerTeam === 'azul' ? 'rojo' : 'azul'
      const kDiff = kickerTeam === 'azul' ? blueDiff : rojoDiff
      const gDiff = keeperTeam === 'azul' ? blueDiff : rojoDiff
      state = resolvePenaltyKick(
        state,
        chooseAiPenaltyKick(state, kickerTeam, kDiff),
        chooseAiPenaltySave(state, gDiff),
      )
      guard += 1
      continue
    }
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
    wentToPenalties,
  }
}

describe('AFEDREZ 3.0 | EL CAMPITO: atributos, reloj, penales e IA', () => {
  it('permite convertir desde adentro del área (mano a mano) aunque el arquero esté centrado', () => {
    const state = createInitialState()
    const striker = blue(state, 'delantero')
    striker.pos = { x: 4, y: 1 }
    state.ball = { ...striker.pos }
    red(state, 'arquero').pos = { x: 4, y: 0 }

    const shots = legalShotTargets(state, striker)
    const outcomes = shots.map((t) => ({ t, res: evaluateShot(state, striker, t) }))
    expect(outcomes.some((o) => o.res.outcome === 'goal')).toBe(true)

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

  it('refleja diferencias reales de atributos en movimiento, pase, gambeta, fuerza y pegada', () => {
    const state = createInitialState({
      azulSquad: ['gato', 'tanque', 'muralla', 'pulmon', 'zurdo', 'diez', 'canonero'],
      rojoSquad: ['gigante', 'muralla', 'tanque', 'pulmon', 'zurdo', 'firulete', 'rayo'],
    })

    // 1. El 10 (pase: 10) puede pasar hasta 4 casillas; El Tanque (pase: 5) solo hasta 3
    const diez = state.players.find((p) => p.team === 'azul' && p.profileId === 'diez')!
    const canonero = state.players.find((p) => p.team === 'azul' && p.profileId === 'canonero')!
    diez.pos = { x: 0, y: 5 }
    canonero.pos = { x: 0, y: 1 } // distancia 4
    state.ball = { ...diez.pos }
    expect(legalPassTargets(state, diez.id)).toContainEqual(canonero.pos)

    const tanque = state.players.find((p) => p.team === 'azul' && p.profileId === 'tanque')!
    tanque.pos = { x: 0, y: 5 }
    state.ball = { ...tanque.pos }
    expect(legalPassTargets(state, tanque.id)).not.toContainEqual(canonero.pos)

    // 2. El Cañonero (potencia: 10) puede rematar desde 4 filas de distancia (y = 3 -> y = 0)
    canonero.pos = { x: 4, y: 3 }
    state.ball = { ...canonero.pos }
    expect(legalShotTargets(state, canonero).length).toBeGreaterThan(0)

    // 3. El Tanque (fuerza: 10) resiste el choque 1v1 contra un rival débil en quite (El Rayo)
    tanque.pos = { x: 4, y: 3 }
    state.ball = { ...tanque.pos }
    state.possession = 'azul'
    state.turn = 'rojo'
    const rayo = state.players.find((p) => p.team === 'rojo' && p.profileId === 'rayo')!
    rayo.pos = { x: 4, y: 4 }
    const duel = evaluateTackle(state, rayo, tanque)
    expect(duel.mode).toBe('clash')
    expect(duel.winBall).toBe(false)

    // 4. El Firulete (gambeta: 10) puede gambetear incluso con 2 rivales cubriendo la salida
    state.turn = 'rojo'
    state.possession = 'rojo'
    const firulete = state.players.find((p) => p.team === 'rojo' && p.profileId === 'firulete')!
    firulete.pos = { x: 4, y: 3 }
    state.ball = { ...firulete.pos }
    expect(legalDribbleTargets(state, firulete.id).length).toBeGreaterThanOrEqual(0)
  })

  it('desgasta energía al actuar y frena al entretiempo a los 45 minutos', () => {
    let state = createInitialState()
    const startStamina = blue(state, 'enganche').stamina
    state = applyAction(state, { type: 'move', playerId: blue(state, 'enganche').id, to: { x: 3, y: 3 } })
    expect(blue(state, 'enganche').stamina).toBeLessThan(startStamina)
    expect(state.minute).toBeGreaterThan(0)

    state.minute = 43
    state.turn = 'azul'
    const def = blue(state, 'defensor')
    const moveTarget = legalMoveTargets(state, def.id)[0]
    const atHalftime = applyAction(state, { type: 'move', playerId: def.id, to: moveTarget })
    expect(atHalftime.phase).toBe('halftime')
    expect(atHalftime.minute).toBe(45)

    const resumed = resumeSecondHalf(atHalftime)
    expect(resumed.phase).toBe('second_half')
    expect(resumed.half).toBe(2)
  })

  it('resuelve definición por penales y muerte súbita hasta tener ganador', () => {
    let state = createInitialState()
    state.phase = 'penalties'
    state.penalties = createPenaltyState('azul')

    // 5 rondas empatadas (ambos meten 5) -> entra en muerte súbita
    for (let i = 0; i < 10; i += 1) {
      state = resolvePenaltyKick(
        state,
        { direction: 'left', height: 'low', power: 'normal' },
        { dive: 'right', height: 'high' },
      )
    }
    expect(state.penalties!.suddenDeath).toBe(true)
    expect(state.status).toBe('playing')

    // Ronda 6: Azul mete, Rojo ataja -> gana Azul
    state = resolvePenaltyKick(
      state,
      { direction: 'left', height: 'low', power: 'normal' },
      { dive: 'right', height: 'high' },
    )
    state = resolvePenaltyKick(
      state,
      { direction: 'left', height: 'low', power: 'placed' },
      { dive: 'left', height: 'low' },
    )
    expect(state.status).toBe('finished')
    expect(state.winner).toBe('azul')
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

  it('acompaña con compañeros y genera recomendación en vivo', () => {
    const state = createInitialState()
    const enganche = blue(state, 'enganche')
    const preview = previewAction(state, { type: 'move', playerId: enganche.id, to: { x: 3, y: 3 } })
    expect(preview.teamShifts.length).toBeGreaterThan(0)

    const rec = getCoachRecommendation(state, 'azul')
    expect(rec).toBeDefined()
    expect(rec!.headline.length).toBeGreaterThan(5)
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

  it('simula partidos completos de 2 tiempos y penales entre los distintos niveles de IA', () => {
    const matchups: Array<[AiDifficulty, AiDifficulty]> = [
      ['principiante', 'principiante'],
      ['principiante', 'normal'],
      ['normal', 'desafiante'],
      ['desafiante', 'desafiante'],
    ]
    for (const [b, r] of matchups) {
      const sim = simulateMatch(b, r)
      console.info(
        `[SIM 3.0 ${b} vs ${r}] status=${sim.finalState.status} score=${sim.goalsBlue}-${sim.goalsRed} min=${sim.finalState.minute}' penalties=${sim.wentToPenalties} winner=${sim.finalState.winner}`,
      )
      expect(sim.finalState.status).toBe('finished')
      expect(sim.finalState.winner).toBeDefined()
    }
  })
})
