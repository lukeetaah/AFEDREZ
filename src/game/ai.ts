import {
  applyAction,
  evaluatePass,
  evaluateShot,
  evaluateTackle,
  getBallCarrier,
  getLegalActions,
  getPlayer,
  getPlayerAt,
  isInAttackZone,
  isInBox,
  legalPassTargets,
  legalShotTargets,
  legalTackleTargets,
  previewAction,
} from './engine'
import {
  BOARD_HEIGHT,
  type Action,
  type AiDifficulty,
  type GameState,
  type NarrativeEntry,
  type Position,
  type Team,
  otherTeam,
  samePosition,
} from './types'

export function chooseAiAction(state: GameState, team: Team, difficulty: AiDifficulty = 'normal'): Action | undefined {
  if (state.status !== 'playing' || state.turn !== team) return undefined
  const actions = getLegalActions(state, team)
  if (!actions.length) return undefined

  for (const action of actions) {
    if (action.type === 'shoot') {
      const player = getPlayer(state, action.playerId)
      if (player && evaluateShot(state, player, action.target).outcome === 'goal') {
        return action
      }
    }
  }

  if (difficulty === 'principiante') {
    return chooseBeginnerAction(state, actions, team)
  }
  if (difficulty === 'normal') {
    return chooseNormalAction(state, actions, team)
  }
  return chooseChallengingAction(state, actions, team)
}

function isSelfHarmAction(state: GameState, action: Action): boolean {
  const player = getPlayer(state, action.playerId)
  if (!player) return false
  if (action.type === 'pass') {
    return Boolean(evaluatePass(state, player, action.to).interceptedBy)
  }
  if (action.type === 'shoot') {
    return evaluateShot(state, player, action.target).outcome !== 'goal'
  }
  return false
}

function chooseBeginnerAction(state: GameState, actions: Action[], team: Team): Action {
  const safe = actions.filter((a) => !isSelfHarmAction(state, a))
  const pool = safe.length ? safe : actions
  const ranked = pool
    .map((action) => ({ action, score: quickActionScore(state, action, team) }))
    .sort((a, b) => b.score - a.score)

  if (ranked.length >= 3 && ranked[0].action.type !== 'tackle' && state.actionCount % 2 === 1) {
    return ranked[1].action
  }
  return ranked[0].action
}

function chooseNormalAction(state: GameState, actions: Action[], team: Team): Action {
  const safe = actions.filter((a) => !isSelfHarmAction(state, a))
  const pool = safe.length ? safe : actions
  const rival = otherTeam(team)

  let bestAction = pool[0]
  let bestScore = -Infinity

  for (const action of pool) {
    const next = applyAction(state, action)
    let score = evaluateBoard(next, team)
    if (next.status === 'playing' && next.turn === rival) {
      const rivalCarrier = getBallCarrier(next)
      if (rivalCarrier && rivalCarrier.team === rival) {
        const rivalShots = legalShotTargets({ ...next, turn: rival }, rivalCarrier)
        if (rivalShots.some((t) => evaluateShot(next, rivalCarrier, t).outcome === 'goal')) {
          score -= 1200
        }
      }
      const ourCarrier = getBallCarrier(next)
      if (ourCarrier && ourCarrier.team === team) {
        const rivalTacklers = next.players.filter(
          (p) => p.team === rival && legalTackleTargets({ ...next, turn: rival }, p.id).length > 0,
        )
        if (rivalTacklers.length > 0) score -= 180
      }
    }
    if (score > bestScore) {
      bestScore = score
      bestAction = action
    }
  }
  return bestAction
}

function chooseChallengingAction(state: GameState, actions: Action[], team: Team): Action {
  const safe = actions.filter((a) => !isSelfHarmAction(state, a))
  const pool = (safe.length ? safe : actions)
    .map((action) => ({ action, quick: quickActionScore(state, action, team) }))
    .sort((a, b) => b.quick - a.quick)
    .slice(0, 14)
    .map((item) => item.action)

  const rival = otherTeam(team)
  let bestAction = pool[0]
  let alpha = -Infinity
  const beta = Infinity

  for (const action of pool) {
    const afterOurMove = applyAction(state, action)
    let value: number
    if (afterOurMove.status !== 'playing' || afterOurMove.turn === team) {
      value = evaluateBoard(afterOurMove, team)
    } else {
      const rivalActions = getLegalActions(afterOurMove, rival)
      const rivalSafe = rivalActions.filter((a) => !isSelfHarmAction(afterOurMove, a))
      const rivalPool = (rivalSafe.length ? rivalSafe : rivalActions)
        .map((a) => ({ a, quick: quickActionScore(afterOurMove, a, rival) }))
        .sort((x, y) => y.quick - x.quick)
        .slice(0, 10)
        .map((x) => x.a)

      if (!rivalPool.length) {
        value = evaluateBoard(afterOurMove, team)
      } else {
        let minVal = Infinity
        for (const reply of rivalPool) {
          const afterReply = applyAction(afterOurMove, reply)
          const replyScore = evaluateBoard(afterReply, team)
          if (replyScore < minVal) minVal = replyScore
          if (minVal <= alpha) break
        }
        value = minVal
      }
    }
    if (value > alpha) {
      alpha = value
      bestAction = action
    }
    if (alpha >= beta) break
  }

  return bestAction
}

function quickActionScore(state: GameState, action: Action, team: Team): number {
  const player = getPlayer(state, action.playerId)
  if (!player) return -999
  const rival = otherTeam(team)
  const trailingLate = state.minute >= 65 && state.scores[team] < state.scores[rival]
  const leadingLate = state.minute >= 70 && state.scores[team] > state.scores[rival]
  const fatiguePenalty = player.stamina < 25 ? -15 : 0

  if (action.type === 'shoot') {
    const outcome = evaluateShot(state, player, action.target).outcome
    if (outcome === 'goal') return 1000
    if (outcome === 'rebound') return trailingLate ? 130 : 85
    return -50
  }
  if (action.type === 'tackle') {
    const target = getPlayer(state, action.targetId)
    const duel = target ? evaluateTackle(state, player, target) : { mode: 'clean' as const, winBall: true }
    if (!duel.winBall) return 35 + fatiguePenalty
    return 165 + player.stats.quite * 2 + (trailingLate ? 30 : 0) + fatiguePenalty
  }
  if (action.type === 'dribble') {
    const advance = team === 'azul' ? player.pos.y - action.to.y : action.to.y - player.pos.y
    return 115 + player.stats.gambeta * 2 + advance * 22 + (isInBox(team, action.to) ? 110 : 0) + (leadingLate ? -10 : 0) + fatiguePenalty
  }
  if (action.type === 'pass') {
    if (evaluatePass(state, player, action.to).interceptedBy) return -140
    const target = action.to
    const advance = team === 'azul' ? player.pos.y - target.y : target.y - player.pos.y
    const backwardPenalty = advance < 0 ? -45 : 0
    return 85 + player.stats.pase * 2 + advance * 20 + backwardPenalty + (isInBox(team, target) ? 120 : isInAttackZone(team, target) ? 55 : 0) + (leadingLate ? 15 : 0)
  }
  const to = action.to
  const carrying = samePosition(state.ball, player.pos) && player.team === state.possession
  const towardGoal = team === 'azul' ? player.pos.y - to.y : to.y - player.pos.y
  const centrality = 4 - Math.abs(4 - to.x)
  const carrierBonus = carrying ? (isInBox(team, to) ? 140 : 40) : 0
  const backwardCarryPenalty = carrying && towardGoal < 0 ? -55 : 0
  const isBacktrack =
    state.lastPlay &&
    state.lastPlay.team === team &&
    samePosition(state.lastPlay.to, player.pos) &&
    samePosition(state.lastPlay.from, to)
  const urgencyMult = trailingLate ? 1.35 : leadingLate ? 0.8 : 1
  return 20 + towardGoal * (carrying ? 22 : 10) * urgencyMult + centrality * 2 + carrierBonus + backwardCarryPenalty - (isBacktrack ? 45 : 0) + fatiguePenalty
}

export function evaluateBoard(state: GameState, team: Team): number {
  const rival = otherTeam(team)
  if (state.status === 'finished') {
    if (state.winner === team) return 50000 - state.actionCount
    if (state.winner === rival) return -50000 + state.actionCount
    return 0
  }

  let score = (state.scores[team] - state.scores[rival]) * 4000
  const carrier = getBallCarrier(state)
  const trailingLate = state.minute >= 65 && state.scores[team] < state.scores[rival]
  const leadingLate = state.minute >= 70 && state.scores[team] > state.scores[rival]

  if (state.possession === team) score += leadingLate ? 240 : 160
  else score -= trailingLate ? 220 : 160

  const goalY = (t: Team) => (t === 'azul' ? 0 : BOARD_HEIGHT - 1)
  const distToGoal = (t: Team, pos: Position) => Math.abs(pos.y - goalY(t)) + Math.abs(pos.x - 4) * 0.4

  if (carrier) {
    if (carrier.team === team) {
      score += (6 - distToGoal(team, carrier.pos)) * 28
      if (isInBox(team, carrier.pos)) score += 220
      else if (isInAttackZone(team, carrier.pos)) score += 90

      const openGoals = legalShotTargets({ ...state, turn: team }, carrier).filter(
        (t) => evaluateShot(state, carrier, t).outcome === 'goal',
      ).length
      if (openGoals > 0) score += 450

      const passes = legalPassTargets({ ...state, turn: team }, carrier.id).filter(
        (p) => !evaluatePass(state, carrier, p).interceptedBy,
      )
      score += passes.length * 16
    } else {
      score -= (6 - distToGoal(rival, carrier.pos)) * 28
      if (isInBox(rival, carrier.pos)) score -= 240
      else if (isInAttackZone(rival, carrier.pos)) score -= 95

      const rivalOpenGoals = legalShotTargets({ ...state, turn: rival }, carrier).filter(
        (t) => evaluateShot(state, carrier, t).outcome === 'goal',
      ).length
      if (rivalOpenGoals > 0) score -= 480

      const canTackle = state.players.some(
        (p) => p.team === team && legalTackleTargets({ ...state, turn: team }, p.id).length > 0,
      )
      if (canTackle) score += 110
    }
  }

  for (const p of state.players) {
    if (p.role === 'arquero') {
      const targetX = Math.max(3, Math.min(5, state.ball.x))
      const align = 2 - Math.abs(p.pos.x - targetX)
      score += (p.team === team ? 1 : -1) * align * 18
    } else {
      const t = p.team
      const adv = t === 'azul' ? BOARD_HEIGHT - 1 - p.pos.y : p.pos.y
      const central = 4 - Math.abs(4 - p.pos.x)
      const val = adv * 5 + central * 2 + (isInBox(t, p.pos) ? 24 : 0)
      score += p.team === team ? val : -val
    }
  }

  return score
}

export function playAiTurn(state: GameState, team: Team, difficulty: AiDifficulty = 'normal'): GameState {
  const action = chooseAiAction(state, team, difficulty)
  if (!action) return state
  const next = applyAction(state, action)
  const coachNote = buildAiCoachNote(state, next, action, team, difficulty)
  if (coachNote) {
    const entry: NarrativeEntry = {
      turn: next.actionCount,
      kind: 'coach',
      text: coachNote,
    }
    next.narrative = [entry, ...(next.narrative ?? [])].slice(0, 14)
  }
  return next
}

export function buildAiCoachNote(
  before: GameState,
  after: GameState,
  action: Action,
  aiTeam: Team,
  difficulty: AiDifficulty,
): string | undefined {
  if (after.status !== 'playing') return undefined
  const humanTeam = otherTeam(aiTeam)
  const humanCarrier = getBallCarrier(after)

  if (humanCarrier && humanCarrier.team === humanTeam) {
    const goalShots = legalShotTargets({ ...after, turn: humanTeam }, humanCarrier).filter(
      (t) => evaluateShot(after, humanCarrier, t).outcome === 'goal',
    )
    if (goalShots.length > 0) {
      return `IA (${difficultyLabel(difficulty)}): Te quedó el arco abierto con ${humanCarrier.name}. ¡Tenés oportunidad de gol!`
    }
  }

  if (action.type === 'shoot' && after.scores[aiTeam] > before.scores[aiTeam]) {
    return 'IA: Entré al área y busqué el palo libre. Para frenarlo, cerrá el área antes del remate.'
  }
  if (action.type === 'tackle') {
    return 'IA: Presioné con apoyo para sacarte la pelota. Cuando conduzcas, acercá un compañero para cubrirte.'
  }
  if (action.type === 'pass' && after.possession === aiTeam) {
    const player = getPlayer(after, action.playerId)
    if (player && isInBox(aiTeam, action.to)) {
      return 'IA: Busqué el pase adentro del área para quedar mano a mano con tu arquero.'
    }
  }
  if (difficulty === 'principiante' && action.type === 'move') {
    const carrier = getBallCarrier(after)
    if (carrier?.team === aiTeam && isInAttackZone(aiTeam, carrier.pos)) {
      return 'IA (Principiante): Me acerqué a tu zona de ataque. Podés marcarme o acercar un apoyo para presionar.'
    }
  }
  return undefined
}

function difficultyLabel(d: AiDifficulty): string {
  return d === 'principiante' ? 'Principiante' : d === 'normal' ? 'Normal' : 'Desafiante'
}

export function findAiPlayerToSelect(state: GameState, team: Team): string | undefined {
  const carrier = getBallCarrier(state)
  if (carrier?.team === team) return carrier.id
  return getLegalActions(state, team)[0]?.playerId
}

export type CoachRecommendation = {
  action: Action
  targetPos: Position
  headline: string
  reason: string
}

export function getCoachRecommendation(state: GameState, team: Team): CoachRecommendation | undefined {
  if (state.status !== 'playing' || state.turn !== team) return undefined
  const action = chooseAiAction(state, team, 'normal')
  if (!action) return undefined
  const player = getPlayer(state, action.playerId)
  if (!player) return undefined
  const preview = previewAction(state, action)
  const targetPos =
    action.type === 'tackle'
      ? (getPlayer(state, action.targetId)?.pos ?? player.pos)
      : action.type === 'shoot'
        ? action.target
        : action.to

  const coord = `${String.fromCharCode(65 + targetPos.x)}${BOARD_HEIGHT - targetPos.y}`
  const shiftSummary = preview.teamShifts.length
    ? ` Además, ${preview.teamShifts.map((s) => `${s.playerName} (${s.reason.toLowerCase()})`).join(' y ')}.`
    : ''

  if (action.type === 'shoot') {
    return {
      action,
      targetPos,
      headline: `¡Rematá con ${player.name} a ${coord}!`,
      reason: `El arquero no llega a ese palo: es GOL directo.${shiftSummary}`,
    }
  }
  if (action.type === 'tackle') {
    return {
      action,
      targetPos,
      headline: `Presioná con ${player.name}`,
      reason: `Tenés apoyo suficiente para recuperar la pelota ahora.${shiftSummary}`,
    }
  }
  if (action.type === 'dribble') {
    return {
      action,
      targetPos,
      headline: `Gambeteá con ${player.name} hacia ${coord}`,
      reason: preview.opensGoalChance
        ? `Te sacás la marca de encima y quedás con remate de GOL.${shiftSummary}`
        : `Rompés la marca en L y avanzás con la pelota.${shiftSummary}`,
    }
  }
  if (action.type === 'pass') {
    const receiver = getPlayerAt(state, action.to)
    return {
      action,
      targetPos,
      headline: `Pasale con ${player.name} a ${receiver?.name ?? coord}`,
      reason: preview.opensGoalChance
        ? `¡Pase de gol! ${receiver?.name ?? 'Tu compañero'} queda mano a mano para rematar.${shiftSummary}`
        : `${receiver?.name ?? 'Tu compañero'} está libre en línea limpia para hacer avanzar al equipo.${shiftSummary}`,
    }
  }

  const carrying = samePosition(state.ball, player.pos) && player.team === state.possession
  if (carrying) {
    return {
      action,
      targetPos,
      headline: `Conducí con ${player.name} a ${coord}`,
      reason: preview.opensGoalChance
        ? `Entrás al área y dejás al arquero sin ángulo: ¡se abre el GOL!${shiftSummary}`
        : preview.rivalCanTackle
          ? `Avanzás hacia el arco, aunque ojo que te pueden presionar.${shiftSummary}`
          : `Avanzás protegido hacia el área rival.${shiftSummary}`,
    }
  }

  return {
    action,
    targetPos,
    headline: `Mové a ${player.name} a ${coord}`,
    reason:
      state.possession === team
        ? `Abrís una línea de pase o acercás apoyo para que no te encierren.${shiftSummary}`
        : `Cerrás espacios y te acercás para presionar al portador rival.${shiftSummary}`,
  }
}
