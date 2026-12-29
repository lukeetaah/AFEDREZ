import { describe, expect, it } from 'vitest'
import { applyAction, createInitialState, getActionOptions, getBallCarrier, getLegalActions, isOffside, legalDribbleTargets, legalMoveTargets, legalPassTargets, legalTackleTargets } from './engine'
import type { GameState, Player } from './types'

const blue = (state: GameState, role: Player['role']) => state.players.find((player) => player.team === 'azul' && player.role === role)!
const red = (state: GameState, role: Player['role']) => state.players.find((player) => player.team === 'rojo' && player.role === role)!

describe('motor determinista de AFEDREZ', () => {
  it('crea una cancha 9x7 con siete jugadores por equipo y saque azul', () => {
    const state = createInitialState()
    expect(state.players.filter((player) => player.team === 'azul')).toHaveLength(7)
    expect(state.players.filter((player) => player.team === 'rojo')).toHaveLength(7)
    expect(state.ball).toEqual({ x: 4, y: 3 })
    expect(state.turn).toBe('azul')
  })

  it('respeta la geometría de roles y la conducción de una casilla', () => {
    const state = createInitialState()
    const defender = blue(state, 'defensor')
    expect(legalMoveTargets(state, defender.id)).toContainEqual({ x: 2, y: 3 })
    const carrier = blue(state, 'delantero')
    state.ball = { ...carrier.pos }
    expect(legalMoveTargets(state, carrier.id).every((pos) => Math.max(Math.abs(pos.x - carrier.pos.x), Math.abs(pos.y - carrier.pos.y)) <= 1)).toBe(true)
  })

  it('permite un pase de hasta tres casillas y detecta fuera de juego simple', () => {
    const state = createInitialState()
    const passer = blue(state, 'enganche')
    const receiver = blue(state, 'delantero')
    state.ball = { ...passer.pos }
    expect(legalPassTargets(state, passer.id)).toContainEqual(receiver.pos)
    receiver.pos = { x: 4, y: 0 }
    expect(isOffside(state, passer, receiver)).toBe(true)
  })

  it('corta un pase cuando un rival ocupa la línea', () => {
    const state = createInitialState()
    const passer = blue(state, 'enganche')
    const receiver = blue(state, 'delantero')
    state.ball = { ...passer.pos }
    receiver.pos = { x: 4, y: 1 }
    red(state, 'defensor').pos = { x: 4, y: 2 }
    const action = { type: 'pass' as const, playerId: passer.id, to: receiver.pos }
    const next = applyAction(state, action)
    expect(next.possession).toBe('rojo')
    expect(next.lastEvent).toMatch(/cortado/i)
  })

  it('no permite atravesar a un compañero en la línea de pase', () => {
    const state = createInitialState()
    const passer = blue(state, 'enganche')
    const receiver = blue(state, 'delantero')
    const teammate = blue(state, 'volante')
    state.ball = { ...passer.pos }
    receiver.pos = { x: 4, y: 1 }
    teammate.pos = { x: 4, y: 2 }
    expect(legalPassTargets(state, passer.id)).not.toContainEqual(receiver.pos)
  })

  it('permite una gambeta solo con marca cercana y ruta en L despejada', () => {
    const state = createInitialState()
    const carrier = blue(state, 'enganche')
    state.ball = { ...carrier.pos }
    const midfielders = state.players.filter((player) => player.team === 'azul' && player.role === 'volante')
    midfielders[0].pos = { x: 0, y: 6 }
    midfielders[1].pos = { x: 8, y: 6 }
    const target = { x: 2, y: 4 }
    expect(legalDribbleTargets(state, carrier.id)).toContainEqual(target)
    const next = applyAction(state, { type: 'dribble', playerId: carrier.id, to: target })
    expect(next.ball).toEqual(target)
    expect(getBallCarrier(next)?.id).toBe(carrier.id)
    expect(next.lastEvent).toMatch(/gambetea/i)
  })

  it('recupera con presión cuando hay cercanía y apoyo suficiente', () => {
    const state = createInitialState()
    const defender = blue(state, 'defensor')
    const carrier = red(state, 'delantero')
    defender.pos = { x: 4, y: 3 }
    carrier.pos = { x: 4, y: 4 }
    state.ball = { ...carrier.pos }
    state.possession = 'rojo'
    state.turn = 'azul'
    expect(legalTackleTargets(state, defender.id)).toContain(carrier.id)
    const next = applyAction(state, { type: 'tackle', playerId: defender.id, targetId: carrier.id })
    expect(next.possession).toBe('azul')
    expect(getBallCarrier(next)?.id).toBe(defender.id)
    expect(legalTackleTargets(next, carrier.id)).toHaveLength(0)
  })

  it('ataja si el arquero está cerca del objetivo y convierte si no', () => {
    const state = createInitialState()
    const striker = blue(state, 'delantero')
    striker.pos = { x: 4, y: 2 }
    state.ball = { ...striker.pos }
    const keeper = red(state, 'arquero')
    keeper.pos = { x: 4, y: 0 }
    const saved = applyAction(state, { type: 'shoot', playerId: striker.id, target: { x: 4, y: 0 } })
    expect(saved.scores.azul).toBe(0)
    keeper.pos = { x: 0, y: 0 }
    const goal = applyAction(state, { type: 'shoot', playerId: striker.id, target: { x: 4, y: 0 } })
    expect(goal.scores.azul).toBe(1)
    expect(goal.kickoffNumber).toBe(1)
    expect(goal.turn).toBe('rojo')
  })

  it('termina por tres goles y no acepta acciones posteriores', () => {
    const state = createInitialState()
    const striker = blue(state, 'delantero')
    striker.pos = { x: 4, y: 2 }
    state.ball = { ...striker.pos }
    red(state, 'arquero').pos = { x: 0, y: 0 }
    let current = state
    for (let i = 0; i < 3; i += 1) {
      current = applyAction(current, { type: 'shoot', playerId: striker.id, target: { x: 4, y: 0 } })
      if (i < 2) {
        const nextStriker = blue(current, 'delantero')
        nextStriker.pos = { x: 4, y: 2 }
        current.ball = { ...nextStriker.pos }
        current.turn = 'azul'
        current.possession = 'azul'
        red(current, 'arquero').pos = { x: 0, y: 0 }
      }
    }
    expect(current.status).toBe('finished')
    expect(current.winner).toBe('azul')
    expect(getLegalActions(current)).toHaveLength(0)
  })

  it('termina en empate si el turno siguiente queda sin jugadas', () => {
    const state = createInitialState()
    state.players = state.players.filter((player) => player.team === 'azul')
    const defender = blue(state, 'defensor')
    const next = applyAction(state, { type: 'move', playerId: defender.id, to: { x: 2, y: 4 } })
    expect(next.status).toBe('finished')
    expect(next.winner).toBe('draw')
  })

  it('expone opciones de acción para la interfaz', () => {
    const state = createInitialState()
    const carrier = blue(state, 'delantero')
    state.ball = { ...carrier.pos }
    expect(getActionOptions(state, carrier.id).length).toBeGreaterThan(0)
  })
})
