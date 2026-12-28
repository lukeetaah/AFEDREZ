import { applyAction, getActionOptions, getBallCarrier, getLegalActions, getPlayer, isInAttackZone, legalPassTargets } from './engine'
import type { Action, GameState, Position, Team } from './types'

export function chooseAiAction(state: GameState, team: Team): Action | undefined {
  if (state.status !== 'playing' || state.turn !== team) return undefined
  const actions = getLegalActions(state, team)
  if (!actions.length) return undefined
  const scored = actions.map((action) => ({ action, score: scoreAction(state, action, team) }))
  scored.sort((a, b) => b.score - a.score)
  return scored[0].action
}

function scoreAction(state: GameState, action: Action, team: Team): number {
  const player = getPlayer(state, action.playerId)
  if (!player) return -999
  if (action.type === 'shoot') return 100 + (action.target.x === 4 ? 8 : 0)
  if (action.type === 'tackle') return 70 + (player.role === 'defensor' ? 8 : 0)
  if (action.type === 'dribble') return 62 + (team === 'azul' ? player.pos.y - action.to.y : action.to.y - player.pos.y)
  if (action.type === 'pass') {
    const target = action.to
    const goalDistance = team === 'azul' ? target.y : 6 - target.y
    const forward = team === 'azul' ? target.y < player.pos.y : target.y > player.pos.y
    return 50 + (forward ? 18 : 0) + (isInAttackZone(team, target) ? 20 : 0) - goalDistance
  }
  const to = action.to
  const towardGoal = team === 'azul' ? player.pos.y - to.y : to.y - player.pos.y
  const centrality = 4 - Math.abs(4 - to.x)
  return 20 + towardGoal * 5 + centrality
}

export function playAiTurn(state: GameState, team: Team): GameState {
  const action = chooseAiAction(state, team)
  return action ? applyAction(state, action) : state
}

export function findAiPlayerToSelect(state: GameState, team: Team): string | undefined {
  const carrier = getBallCarrier(state)
  if (carrier?.team === team) return carrier.id
  return getLegalActions(state, team)[0]?.playerId
}
