import { createPenaltyState } from './penalties'
import { DEFAULT_AZUL_SQUAD, DEFAULT_ROJO_SQUAD, defaultStatsForRole, getProfile } from './roster'
import {
  BOARD_HEIGHT,
  BOARD_WIDTH,
  FULL_TIME,
  GOALS_TO_WIN,
  HALF_DURATION,
  MAX_ACTIONS,
  type Action,
  type ActionOption,
  type GameState,
  type NarrativeEntry,
  type Player,
  type Position,
  type Role,
  type ShotOutcome,
  type Team,
  type TeamShift,
  isInsideBoard,
  otherTeam,
  positionKey,
  samePosition,
} from './types'

const HOME_POSITIONS: Record<Team, Array<[Role, number, number]>> = {
  azul: [
    ['arquero', 4, 6], ['defensor', 2, 5], ['defensor', 6, 5],
    ['volante', 3, 4], ['volante', 5, 4], ['enganche', 4, 3], ['delantero', 4, 2],
  ],
  rojo: [
    ['arquero', 4, 0], ['defensor', 2, 1], ['defensor', 6, 1],
    ['volante', 3, 2], ['volante', 5, 2], ['enganche', 5, 3], ['delantero', 4, 4],
  ],
}

export function createInitialState(options?: { azulSquad?: string[]; rojoSquad?: string[] }): GameState {
  const squadMap: Record<Team, string[]> = {
    azul: options?.azulSquad?.length === 7 ? options.azulSquad : DEFAULT_AZUL_SQUAD,
    rojo: options?.rojoSquad?.length === 7 ? options.rojoSquad : DEFAULT_ROJO_SQUAD,
  }
  const players: Player[] = (['azul', 'rojo'] as Team[]).flatMap((team) =>
    HOME_POSITIONS[team].map(([slotRole, x, y], index) => {
      const profile = getProfile(squadMap[team][index])
      const role = index === 0 ? 'arquero' : slotRole
      return {
        id: `${team}-${role}-${index}`,
        team,
        role,
        name: profile ? profile.nickname : playerName(role, index),
        nickname: profile?.nickname ?? playerName(role, index),
        profileId: profile?.id,
        pos: { x, y },
        stats: profile ? { ...profile.stats } : defaultStatsForRole(role),
        stamina: 100,
      }
    }),
  )
  return {
    players,
    ball: { x: 4, y: 3 },
    possession: 'azul',
    turn: 'azul',
    scores: { azul: 0, rojo: 0 },
    actionCount: 0,
    status: 'playing',
    lastEvent: 'Saque inicial en El Campito. Abrí la cancha y encontrá el pase.',
    history: [],
    narrative: [
      { turn: 0, kind: 'match', text: 'Arranca el primer tiempo. Barrio Sur mueve desde el círculo central.' },
      { turn: 0, kind: 'coach', text: 'Cada jugador tiene sus virtudes: aprovechá velocidad, pase, gambeta o pegada según quién tenga la pelota.' },
    ],
    kickoffNumber: 0,
    half: 1,
    minute: 0,
    phase: 'first_half',
    matchStats: {
      azul: { shots: 0, passes: 0, tackles: 0 },
      rojo: { shots: 0, passes: 0, tackles: 0 },
    },
  }
}

function playerName(role: Role, index: number): string {
  if (role === 'arquero') return 'El 1'
  if (role === 'defensor') return index === 1 ? 'El 2' : 'El 6'
  if (role === 'volante') return index === 3 ? 'El 5' : 'El 8'
  if (role === 'enganche') return 'El 10'
  return 'El 9'
}

export function getPlayer(state: GameState, id: string): Player | undefined {
  return state.players.find((player) => player.id === id)
}

export function getBallCarrier(state: GameState): Player | undefined {
  return state.players.find((player) => samePosition(player.pos, state.ball) && player.team === state.possession)
}

export function getPlayerAt(state: GameState, pos: Position): Player | undefined {
  return state.players.find((player) => samePosition(player.pos, pos))
}

export function isGoalCell(pos: Position): boolean {
  return pos.y === 0 || pos.y === BOARD_HEIGHT - 1 ? pos.x >= 3 && pos.x <= 5 : false
}

export function isInAttackZone(team: Team, pos: Position): boolean {
  return team === 'azul' ? pos.y <= 2 : pos.y >= BOARD_HEIGHT - 3
}

/**
 * Inside the rival's 6-yard box (last 2 rows): close-range shots here
 * beat a centered goalkeeper as long as the chosen goalpost isn't directly covered.
 */
export function isInBox(team: Team, pos: Position): boolean {
  return team === 'azul' ? pos.y <= 1 : pos.y >= BOARD_HEIGHT - 2
}

function direction(team: Team): number {
  return team === 'azul' ? -1 : 1
}

function distance(a: Position, b: Position): number {
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y))
}

function isLineMove(a: Position, b: Position): boolean {
  return a.x === b.x || a.y === b.y || Math.abs(a.x - b.x) === Math.abs(a.y - b.y)
}

function pathBetween(a: Position, b: Position): Position[] {
  const dx = Math.sign(b.x - a.x)
  const dy = Math.sign(b.y - a.y)
  const steps = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y))
  return Array.from({ length: Math.max(0, steps - 1) }, (_, index) => ({ x: a.x + dx * (index + 1), y: a.y + dy * (index + 1) }))
}

function isPathClear(state: GameState, a: Position, b: Position, ignoreId?: string): boolean {
  return pathBetween(a, b).every((point) => !state.players.some((player) => player.id !== ignoreId && samePosition(player.pos, point)))
}

function goalkeeperArea(team: Team, pos: Position): boolean {
  return team === 'azul' ? pos.y >= BOARD_HEIGHT - 2 : pos.y <= 1
}

function dribbleRouteIsClear(state: GameState, from: Position, to: Position): boolean {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const horizontalFirst = { x: from.x + Math.sign(dx), y: from.y }
  const verticalFirst = { x: from.x, y: from.y + Math.sign(dy) }
  const corner = { x: from.x + Math.sign(dx), y: from.y + Math.sign(dy) }
  const routes = Math.abs(dx) === 2
    ? [[horizontalFirst, corner], [verticalFirst, corner]]
    : [[verticalFirst, corner], [horizontalFirst, corner]]
  return routes.some((route) => route.every((point) => !getPlayerAt(state, point)))
}

function canOccupyCell(player: Player, target: Position): boolean {
  if (!isInsideBoard(target)) return false
  if (player.role !== 'arquero' && isGoalCell(target)) return false
  return true
}

function movementTargets(state: GameState, player: Player, maxDistance = 99): Position[] {
  const candidates: Position[] = []
  const speedBonus = player.stats.velocidad >= 8 && player.stamina >= 40 ? 1 : 0
  const tiredCap = player.stamina < 25 && player.stats.resistencia < 9 ? 1 : 99
  const effectiveCap = Math.min(maxDistance, tiredCap)

  const addRay = (dx: number, dy: number, max: number) => {
    for (let step = 1; step <= Math.min(max + speedBonus, effectiveCap); step += 1) {
      const target = { x: player.pos.x + dx * step, y: player.pos.y + dy * step }
      if (!isInsideBoard(target)) break
      if (getPlayerAt(state, target)) break
      if (canOccupyCell(player, target)) candidates.push(target)
    }
  }
  const addStep = (dx: number, dy: number) => {
    const target = { x: player.pos.x + dx, y: player.pos.y + dy }
    if (canOccupyCell(player, target) && !getPlayerAt(state, target)) candidates.push(target)
  }

  switch (player.role) {
    case 'arquero':
      for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) if (dx || dy) {
        const target = { x: player.pos.x + dx, y: player.pos.y + dy }
        if (isInsideBoard(target) && goalkeeperArea(player.team, target) && !getPlayerAt(state, target)) candidates.push(target)
      }
      break
    case 'defensor':
      addRay(1, 0, 2); addRay(-1, 0, 2); addRay(0, 1, 2); addRay(0, -1, 2)
      break
    case 'volante':
      addRay(1, 1, 3); addRay(1, -1, 3); addRay(-1, 1, 3); addRay(-1, -1, 3)
      break
    case 'enganche':
      for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) if (dx || dy) addRay(dx, dy, 2)
      break
    case 'delantero':
      for (const [dx, dy] of [[2, 1], [2, -1], [-2, 1], [-2, -1], [1, 2], [1, -2], [-1, 2], [-1, -2]] as Array<[number, number]>) addStep(dx, dy)
      if (speedBonus > 0) {
        for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]] as Array<[number, number]>) addStep(dx, dy)
      }
      break
  }
  return uniquePositions(candidates)
}

function uniquePositions(positions: Position[]): Position[] {
  return [...new Map(positions.map((pos) => [positionKey(pos), pos])).values()]
}

export function legalMoveTargets(state: GameState, playerId: string): Position[] {
  const player = getPlayer(state, playerId)
  if (!player || player.team !== state.turn || state.phase === 'halftime' || state.phase === 'penalties') return []
  const hasBall = samePosition(player.pos, state.ball) && player.team === state.possession
  if (hasBall) {
    return uniquePositions(
      [-1, 0, 1]
        .flatMap((dx) => [-1, 0, 1].map((dy) => ({ x: player.pos.x + dx, y: player.pos.y + dy })))
        .filter((target) => (target.x !== player.pos.x || target.y !== player.pos.y) && canOccupyCell(player, target) && !getPlayerAt(state, target)),
    )
  }
  return movementTargets(state, player, 99)
}

export function legalDribbleTargets(state: GameState, playerId: string): Position[] {
  const player = getPlayer(state, playerId)
  const carrier = getBallCarrier(state)
  if (!player || !carrier || player.id !== carrier.id || player.team !== state.turn || state.phase === 'halftime' || state.phase === 'penalties') return []

  const nearbyRivals = state.players.filter((candidate) => candidate.team !== player.team && distance(candidate.pos, player.pos) === 1)
  const targets: Position[] = []

  // 1. Gambeta en L cuando hay marca cercana
  if (nearbyRivals.length > 0) {
    const maxExitCover = player.stats.gambeta >= 8 && player.stamina >= 30 ? 2 : 1
    for (const [dx, dy] of [[2, 1], [2, -1], [-2, 1], [-2, -1], [1, 2], [1, -2], [-1, 2], [-1, -2]] as Array<[number, number]>) {
      const target = { x: player.pos.x + dx, y: player.pos.y + dy }
      if (!canOccupyCell(player, target) || getPlayerAt(state, target) || !dribbleRouteIsClear(state, player.pos, target)) continue
      const rivalCover = state.players.filter((candidate) => candidate.team !== player.team && distance(candidate.pos, target) === 1).length
      if (rivalCover <= maxExitCover) targets.push(target)
    }
  }

  // 2. Desborde vertical / diagonal de 2 casillas cuando hay espacio por delante
  if (player.stamina >= 25 && (player.stats.velocidad >= 7 || player.stats.agilidad >= 7 || player.role === 'delantero')) {
    const d = direction(player.team)
    for (const dx of [-1, 0, 1]) {
      const mid = { x: player.pos.x + dx, y: player.pos.y + d }
      const target = { x: player.pos.x + dx * 2, y: player.pos.y + d * 2 }
      if (isInsideBoard(mid) && !getPlayerAt(state, mid) && canOccupyCell(player, target) && !getPlayerAt(state, target)) {
        targets.push(target)
      }
    }
  }

  return uniquePositions(targets)
}

export function isOffside(state: GameState, passer: Player, receiver: Player): boolean {
  if (!isInAttackZone(receiver.team, receiver.pos)) return false
  const d = direction(passer.team)
  const forwardPass = (receiver.pos.y - passer.pos.y) * d > 0
  if (!forwardPass) return false
  const defenders = state.players.filter((player) => player.team !== passer.team && player.role !== 'arquero')
  if (!defenders.length) return false
  const lastDefender = passer.team === 'azul' ? Math.min(...defenders.map((p) => p.pos.y)) : Math.max(...defenders.map((p) => p.pos.y))
  // In this simplified version the passer is standing on the ball. The
  // receiver must stay behind both the ball and the defensive line.
  return (receiver.pos.y - passer.pos.y) * d > 0 && (receiver.pos.y - lastDefender) * d > 0
}

export function legalPassTargets(state: GameState, playerId: string): Position[] {
  const passer = getPlayer(state, playerId)
  if (!passer || passer.team !== state.turn || passer.team !== state.possession || !samePosition(passer.pos, state.ball) || state.phase === 'halftime' || state.phase === 'penalties') return []
  const maxRange = passer.stats.pase >= 8 ? 4 : 3
  return state.players
    .filter((receiver) => receiver.team === passer.team && receiver.id !== passer.id && distance(passer.pos, receiver.pos) <= maxRange && distance(passer.pos, receiver.pos) > 0 && isLineMove(passer.pos, receiver.pos))
    .filter((receiver) => pathBetween(passer.pos, receiver.pos).every((point) => {
      const occupant = getPlayerAt(state, point)
      return !occupant || occupant.team !== passer.team
    }))
    .filter((receiver) => !isOffside(state, passer, receiver))
    .map((receiver) => receiver.pos)
}

export function evaluatePass(state: GameState, passer: Player, to: Position): { interceptedBy?: Player } {
  const interceptedBy = pathBetween(passer.pos, to)
    .map((point) => getPlayerAt(state, point))
    .find((candidate) => candidate && candidate.team !== passer.team)
  return { interceptedBy }
}

function shotPathClear(state: GameState, from: Position, target: Position, shooterId: string): boolean {
  if (!isPathClear(state, from, target, shooterId)) return false
  const onGoalLine = getPlayerAt(state, target)
  if (onGoalLine && onGoalLine.role !== 'arquero') return false
  return true
}

export function goalkeeperSaves(state: GameState, shooter: Player, target: Position): { saved: boolean; goalkeeper?: Player } {
  const goalkeeper = state.players.find((candidate) => candidate.team !== shooter.team && candidate.role === 'arquero')
  if (!goalkeeper) return { saved: false }
  const goalY = shooter.team === 'azul' ? 0 : BOARD_HEIGHT - 1
  const closeRange = Math.abs(shooter.pos.y - goalY) <= 1
  if (!goalkeeperArea(goalkeeper.team, goalkeeper.pos)) {
    return { saved: samePosition(goalkeeper.pos, target), goalkeeper }
  }
  const reach = closeRange ? 0 : 1
  return {
    saved: Math.abs(goalkeeper.pos.x - target.x) <= reach,
    goalkeeper,
  }
}

export function evaluateShot(
  state: GameState,
  shooter: Player,
  target: Position,
): { legal: boolean; outcome: ShotOutcome; reason: string; goalkeeper?: Player } {
  const goalY = shooter.team === 'azul' ? 0 : BOARD_HEIGHT - 1
  if (target.y !== goalY || target.x < 3 || target.x > 5) {
    return { legal: false, outcome: 'blocked', reason: 'El remate debe apuntar a uno de los tres palos del arco rival.' }
  }
  if (shooter.team !== state.possession || !samePosition(shooter.pos, state.ball)) {
    return { legal: false, outcome: 'blocked', reason: 'Necesitás tener la pelota para rematar.' }
  }
  const longShooter = shooter.stats.potencia >= 9 && shooter.stamina >= 35
  const inRangeZone = isInAttackZone(shooter.team, shooter.pos) || (longShooter && Math.abs(shooter.pos.y - goalY) <= 4)
  if (!inRangeZone) {
    return { legal: false, outcome: 'blocked', reason: 'Acercate a la zona de ataque (últimas 3 filas) para rematar.' }
  }
  const maxDy = longShooter ? 4 : 3
  if (Math.abs(target.x - shooter.pos.x) > 2 || Math.abs(target.y - shooter.pos.y) > maxDy) {
    return { legal: false, outcome: 'blocked', reason: 'Ese palo queda demasiado lejos desde tu ángulo.' }
  }
  if (!shotPathClear(state, shooter.pos, target, shooter.id)) {
    return { legal: false, outcome: 'blocked', reason: 'Hay un jugador bloqueando la línea de remate.' }
  }

  const nearbyRivals = state.players.filter((p) => p.team !== shooter.team && distance(p.pos, shooter.pos) === 1).length
  if (shooter.stamina < 20 && Math.abs(shooter.pos.y - goalY) >= 3 && nearbyRivals >= 2) {
    return {
      legal: true,
      outcome: 'wide',
      reason: 'Sin aire y muy marcado desde lejos: el remate se va desviado.',
    }
  }

  const { saved, goalkeeper } = goalkeeperSaves(state, shooter, target)
  const closeRange = Math.abs(shooter.pos.y - goalY) <= 1

  // Cañonero / Tanque rocket from edge of box beats a diving keeper on far post if unpressured
  if (
    saved &&
    !closeRange &&
    shooter.stats.potencia >= 9 &&
    shooter.stats.precision >= 7 &&
    shooter.stamina >= 35 &&
    nearbyRivals === 0 &&
    goalkeeper &&
    goalkeeper.pos.x !== target.x &&
    goalkeeper.stats.agilidad < 9
  ) {
    return {
      legal: true,
      outcome: 'goal',
      goalkeeper,
      reason: `¡Bombazo imposible de ${shooter.name}! La potencia supera la estirada de ${goalkeeper.name}.`,
    }
  }

  if (saved) {
    if (shooter.stats.potencia >= 8 && Math.abs(shooter.pos.y - goalY) <= 2 && goalkeeper && goalkeeper.pos.x !== target.x) {
      return {
        legal: true,
        outcome: 'rebound',
        goalkeeper,
        reason: `${goalkeeper.name} la desvía con lo justo: ¡queda rebote en el área!`,
      }
    }
    return {
      legal: true,
      outcome: 'saved',
      goalkeeper,
      reason: closeRange
        ? `${goalkeeper?.name ?? 'El arquero'} cubre ese palo. Probá otro palo.`
        : `${goalkeeper?.name ?? 'El arquero'} llega a volar desde el centro. Entrá al área o movelo.`,
    }
  }
  return {
    legal: true,
    outcome: 'goal',
    goalkeeper,
    reason: '¡Arco abierto! Si rematás ahí es GOL.',
  }
}

export function legalShotTargets(state: GameState, player: Player): Position[] {
  if (player.team !== state.turn || player.team !== state.possession || !samePosition(player.pos, state.ball) || state.phase === 'halftime' || state.phase === 'penalties') return []
  const goalY = player.team === 'azul' ? 0 : BOARD_HEIGHT - 1
  const longShooter = player.stats.potencia >= 9 && player.stamina >= 35
  const inRangeZone = isInAttackZone(player.team, player.pos) || (longShooter && Math.abs(player.pos.y - goalY) <= 4)
  if (!inRangeZone) return []
  const maxDy = longShooter ? 4 : 3
  return [3, 4, 5].map((x) => ({ x, y: goalY })).filter((target) => Math.abs(target.x - player.pos.x) <= 2 && Math.abs(target.y - player.pos.y) <= maxDy && shotPathClear(state, player.pos, target, player.id))
}

export function evaluateTackle(
  state: GameState,
  challenger: Player,
  carrier: Player,
): { mode: 'clean' | 'clash'; winBall: boolean; reason: string } {
  const support = state.players.filter((p) => p.team === carrier.team && p.id !== carrier.id && distance(p.pos, carrier.pos) <= 1).length
  const pressure = state.players.filter((p) => p.team === challenger.team && p.id !== challenger.id && distance(p.pos, challenger.pos) <= 1).length

  if (pressure >= support && !(carrier.stats.fuerza >= 9 && carrier.stamina >= 40 && pressure === support && challenger.stats.quite < 8)) {
    return {
      mode: 'clean',
      winBall: true,
      reason: 'Quite limpio + contraataque',
    }
  }
  const duelWin = challenger.stats.fuerza + challenger.stats.quite + pressure * 2 >= carrier.stats.fuerza + support * 2 + 2
  return {
    mode: 'clash',
    winBall: duelWin,
    reason: duelWin ? 'Choque fuerte: gana la pelota' : 'Choque 50/50: pelota dividida',
  }
}

export function legalTackleTargets(state: GameState, playerId: string): string[] {
  const challenger = getPlayer(state, playerId)
  const carrier = getBallCarrier(state)
  if (!challenger || !carrier || challenger.team !== state.turn || challenger.team === carrier.team || distance(challenger.pos, carrier.pos) !== 1 || state.phase === 'halftime' || state.phase === 'penalties') return []
  if (challenger.id === state.lastTackleTargetId) return []
  return [carrier.id]
}

export function getActionOptions(state: GameState, playerId: string): ActionOption[] {
  const player = getPlayer(state, playerId)
  if (!player || player.team !== state.turn || state.status !== 'playing') return []
  const hasBall = samePosition(player.pos, state.ball) && player.team === state.possession
  const options: ActionOption[] = legalMoveTargets(state, playerId).map((to) => ({
    action: { type: 'move', playerId, to },
    label: hasBall ? 'Conducir' : 'Mover',
    hint: hasBall && isInBox(player.team, to) ? '¡Entrás al área!' : undefined,
  }))
  legalDribbleTargets(state, playerId).forEach((to) => {
    const isBurst = Math.abs(to.x - player.pos.x) <= 1 || Math.abs(to.y - player.pos.y) <= 1 ? false : false
    const isStraightBurst = Math.abs(to.x - player.pos.x) === 0 || Math.abs(to.x - player.pos.x) === Math.abs(to.y - player.pos.y)
    void isBurst
    options.push({
      action: { type: 'dribble', playerId, to },
      label: isStraightBurst ? 'Desbordar' : 'Gambetear',
      hint: isInBox(player.team, to) ? '¡Al área a toda velocidad!' : isStraightBurst ? 'Aceleración de 2 casillas' : 'Quiebre en L',
      meta: { risk: 'safe', reward: isInBox(player.team, to) ? 'Entra al área' : 'Gana terreno' },
    })
  })
  legalPassTargets(state, playerId).forEach((to) => {
    const { interceptedBy } = evaluatePass(state, player, to)
    const receiver = getPlayerAt(state, to)
    const forward = (to.y - player.pos.y) * direction(player.team) > 0
    options.push({
      action: { type: 'pass', playerId, to },
      label: interceptedBy ? `Pasar (corta ${interceptedBy.name})` : forward ? `Pared con ${receiver?.name ?? 'compañero'}` : `Pasar a ${receiver?.name ?? 'compañero'}`,
      hint: interceptedBy
        ? `Riesgo: ${interceptedBy.name} está en la línea`
        : isInBox(player.team, to)
          ? 'Pase de gol al área'
          : forward
            ? 'Pase + pique al vacío'
            : 'Línea limpia',
      meta: {
        intercepted: Boolean(interceptedBy),
        risk: interceptedBy ? 'high' : 'safe',
        reward: forward && !interceptedBy ? 'Pared y avance' : undefined,
        reason: interceptedBy ? `${interceptedBy.name} intercepta este pase` : undefined,
      },
    })
  })
  legalTackleTargets(state, playerId).forEach((targetId) => {
    const carrier = getPlayer(state, targetId)
    const duel = carrier ? evaluateTackle(state, player, carrier) : { mode: 'clean' as const, winBall: true, reason: 'Recuperar la pelota' }
    options.push({
      action: { type: 'tackle', playerId, targetId },
      label: duel.mode === 'clean' ? 'Quitar' : 'Choque físico',
      hint: duel.reason,
      meta: { risk: duel.mode === 'clean' ? 'safe' : 'contested', reward: duel.winBall ? 'Contraataque' : 'Pelota dividida' },
    })
  })
  legalShotTargets(state, player).forEach((target) => {
    const shot = evaluateShot(state, player, target)
    options.push({
      action: { type: 'shoot', playerId, target },
      label: shot.outcome === 'goal' ? 'Rematar · ¡GOL!' : `Rematar (${shot.goalkeeper?.name ?? 'Arquero'} tapa)`,
      hint: shot.reason,
      meta: { outcome: shot.outcome, reason: shot.reason },
    })
  })
  return options
}

export function getPlayerSituation(state: GameState, playerId: string): string {
  const player = getPlayer(state, playerId)
  if (!player) return ''
  const hasBall = samePosition(player.pos, state.ball) && player.team === state.possession
  const carrier = getBallCarrier(state)
  if (hasBall) {
    const shots = legalShotTargets(state, player).map((t) => evaluateShot(state, player, t))
    if (shots.some((s) => s.outcome === 'goal')) {
      return '¡Tenés oportunidad de GOL! Elegí el palo abierto en verde para marcar.'
    }
    if (isInAttackZone(player.team, player.pos)) {
      return isInBox(player.team, player.pos)
        ? 'Estás mano a mano en el área: rematá a un palo donde no esté el arquero.'
        : 'Estás en zona de ataque. Entrá al área (últimas 2 filas) o pasá adentro para dejar sin ángulo al arquero.'
    }
    return 'Tenés la pelota: conducí 1 casilla, pasá en línea limpia o gambeteá en L si te marcan.'
  }
  if (carrier && carrier.team !== player.team && distance(player.pos, carrier.pos) === 1) {
    const canTackle = legalTackleTargets(state, player.id).length > 0
    if (canTackle) return 'Podés presionar ahora para recuperar la pelota.'
    if (player.id === state.lastTackleTargetId) return 'Acabás de perder la pelota: debe presionar otro compañero o reposicionate.'
    return 'Estás junto al portador, pero tiene apoyo. Acercá un compañero para poder presionar.'
  }
  if (player.role === 'arquero') return 'Cubrí la columna frente al atacante para cerrar el remate.'
  return 'Movete para abrir líneas de pase, entrar al área o cerrar espacios.'
}

export function getLegalActions(state: GameState, team = state.turn): Action[] {
  return state.players.filter((player) => player.team === team).flatMap((player) => getActionOptions({ ...state, turn: team }, player.id).map((option) => option.action))
}

export function explainInvalidAction(state: GameState, action: Action): string | undefined {
  if (state.status !== 'playing') return 'El partido ya terminó.'
  if (state.phase === 'halftime') return 'Es el entretiempo. Continuá al segundo tiempo.'
  if (state.phase === 'penalties') return 'El partido se está definiendo por penales.'
  const player = getPlayer(state, action.playerId)
  if (!player) return 'Ese jugador no existe.'
  if (player.team !== state.turn) return 'Ahora juega el otro equipo.'
  if (action.type === 'move' && !legalMoveTargets(state, action.playerId).some((p) => samePosition(p, action.to))) return 'Ese movimiento no está habilitado para el rol o está ocupado.'
  if (action.type === 'dribble' && !legalDribbleTargets(state, action.playerId).some((p) => samePosition(p, action.to))) return 'La gambeta necesita una marca cerca, una ruta libre y una salida sin doble cobertura.'
  if (action.type === 'pass' && !legalPassTargets(state, action.playerId).some((p) => samePosition(p, action.to))) return 'La línea de pase está bloqueada o el receptor está adelantado.'
  if (action.type === 'tackle' && !legalTackleTargets(state, action.playerId).includes(action.targetId)) return 'La presión necesita cercanía y apoyo.'
  if (action.type === 'shoot' && !legalShotTargets(state, player).some((p) => samePosition(p, action.target))) return 'El remate requiere pelota, espacio y zona de ataque.'
  return undefined
}

export function applyAction(state: GameState, action: Action): GameState {
  const error = explainInvalidAction(state, action)
  if (error) return { ...state, lastEvent: error }
  const player = getPlayer(state, action.playerId)!
  let next: GameState = structuredClone(state)
  if (action.type !== 'tackle') next.lastTackleTargetId = undefined
  let event = ''
  let scoredGoal = false
  const turnNum = state.actionCount + 1
  const newEntries: NarrativeEntry[] = []

  if (action.type === 'move') {
    const carrying = samePosition(state.ball, player.pos) && player.team === state.possession
    playerById(next, player.id).pos = action.to
    if (carrying) next.ball = action.to
    next.lastPlay = { team: player.team, type: 'move', from: player.pos, to: action.to }
    if (carrying) {
      event = `${player.name} conduce hasta ${formatPosition(action.to)}.`
      if (isInBox(player.team, action.to)) {
        newEntries.push({ turn: turnNum, kind: 'match', text: `${player.name} se mete al área con la pelota en ${formatPosition(action.to)}.`, highlight: true })
        newEntries.push({ turn: turnNum, kind: 'tactic', text: `${teamLabel(player.team)} queda mano a mano: tiene remate abierto a los palos libres.` })
      } else {
        newEntries.push({ turn: turnNum, kind: 'match', text: event })
      }
    } else {
      event = `${player.name} se mueve a ${formatPosition(action.to)}.`
      newEntries.push({ turn: turnNum, kind: 'match', text: event })
    }
  }
  if (action.type === 'dribble') {
    const isStraightBurst = Math.abs(action.to.x - player.pos.x) === 0 || Math.abs(action.to.x - player.pos.x) === Math.abs(action.to.y - player.pos.y)
    playerById(next, player.id).pos = action.to
    next.ball = action.to
    next.possession = player.team
    next.lastPlay = {
      team: player.team,
      type: 'dribble',
      from: player.pos,
      to: action.to,
      callout: isStraightBurst ? '¡DESBORDE!' : '¡GAMBETA!',
    }
    event = isStraightBurst
      ? `${player.name} acelera y desborda hasta ${formatPosition(action.to)}.`
      : `${player.name} gambetea y sale por ${formatPosition(action.to)}.`
    newEntries.push({ turn: turnNum, kind: 'match', text: event, highlight: isInBox(player.team, action.to) })
    if (isInBox(player.team, action.to)) {
      newEntries.push({ turn: turnNum, kind: 'tactic', text: `¡Quiebre en el área! ${player.name} dejó atrás la marca y tiene ángulo de gol.` })
    }
  }
  if (action.type === 'pass') {
    if (next.matchStats) next.matchStats[player.team].passes += 1
    const receiver = next.players.find((candidate) => candidate.team === player.team && samePosition(candidate.pos, action.to))!
    const blocked = pathBetween(player.pos, receiver.pos).map((point) => getPlayerAt(next, point)).find((candidate) => candidate && candidate.team !== player.team)
    if (blocked) {
      next.ball = blocked.pos
      next.possession = blocked.team
      next.lastPlay = { team: player.team, type: 'pass', from: player.pos, to: blocked.pos, intercepted: true, callout: '¡CORTÓ!', counterAttack: true }
      event = `¡Pase cortado! ${blocked.name} anticipa y sale de contra.`
      newEntries.push({ turn: turnNum, kind: 'match', text: event, highlight: true })
      newEntries.push({ turn: turnNum, kind: 'tactic', text: `${teamLabel(blocked.team)} leyó la línea de pase y lanzó el contraataque.` })
    } else {
      next.ball = receiver.pos
      next.possession = receiver.team
      const d = direction(player.team)
      const isForward = (receiver.pos.y - player.pos.y) * d > 0
      let paredMsg = ''
      if (isForward && player.role !== 'arquero') {
        const sprintCell = { x: player.pos.x, y: player.pos.y + d }
        if (canOccupyCell(player, sprintCell) && !getPlayerAt(next, sprintCell)) {
          playerById(next, player.id).pos = sprintCell
          paredMsg = ' y pica al vacío'
        }
      }
      next.lastPlay = {
        team: player.team,
        type: 'pass',
        from: player.pos,
        to: receiver.pos,
        callout: paredMsg ? '¡PARED!' : undefined,
      }
      event = `${player.name} toca para ${receiver.name}${paredMsg}.`
      newEntries.push({ turn: turnNum, kind: 'match', text: event, highlight: isInBox(receiver.team, receiver.pos) })
      if (isInBox(receiver.team, receiver.pos)) {
        newEntries.push({ turn: turnNum, kind: 'tactic', text: `${receiver.name} recibe dentro del área en ${formatPosition(receiver.pos)}: ¡peligro de gol!` })
      }
    }
  }
  if (action.type === 'tackle') {
    if (next.matchStats) next.matchStats[player.team].tackles += 1
    const target = next.players.find((candidate) => candidate.id === action.targetId)!
    const duel = evaluateTackle(state, player, target)
    const challenger = playerById(next, player.id)

    if (duel.winBall) {
      next.ball = challenger.pos
      next.possession = player.team
      next.lastTackleTargetId = target.id
      next.lastPlay = {
        team: player.team,
        type: 'tackle',
        from: player.pos,
        to: target.pos,
        callout: duel.mode === 'clean' ? '¡QUITE Y CONTRA!' : '¡CHOQUE GANADO!',
        counterAttack: true,
      }
      event =
        duel.mode === 'clean'
          ? `${player.name} recupera limpio y lanza el contraataque.`
          : `${player.name} gana el choque físico ante ${target.name} y sale jugando.`
      newEntries.push({ turn: turnNum, kind: 'match', text: event, highlight: true })
    } else {
      // 50/50 clash: ball pops loose to an adjacent open cell or stays contested
      const d = direction(player.team)
      const looseCandidates = [
        { x: target.pos.x + 1, y: target.pos.y },
        { x: target.pos.x - 1, y: target.pos.y },
        { x: target.pos.x, y: target.pos.y + d },
        { x: challenger.pos.x, y: challenger.pos.y + d },
      ].filter((c) => isInsideBoard(c) && !isGoalCell(c) && !getPlayerAt(next, c))

      if (looseCandidates.length) {
        next.ball = looseCandidates[0]
        next.possession = player.team
        next.lastPlay = {
          team: player.team,
          type: 'tackle',
          from: player.pos,
          to: looseCandidates[0],
          callout: '¡PELOTA DIVIDIDA!',
          looseBall: true,
        }
        event = `¡Choque de trenes! ${player.name} traba a ${target.name} y la pelota queda dividida en ${formatPosition(looseCandidates[0])}.`
      } else {
        next.ball = challenger.pos
        next.possession = player.team
        next.lastTackleTargetId = target.id
        next.lastPlay = { team: player.team, type: 'tackle', from: player.pos, to: target.pos, callout: '¡TRABADA!' }
        event = `${player.name} traba con todo y recupera la pelota.`
      }
      newEntries.push({ turn: turnNum, kind: 'match', text: event, highlight: true })
    }
  }
  if (action.type === 'shoot') {
    if (next.matchStats) next.matchStats[player.team].shots += 1
    const shot = evaluateShot(state, player, action.target)
    const goalkeeper = next.players.find((candidate) => candidate.team !== player.team && candidate.role === 'arquero')!
    if (shot.outcome === 'saved') {
      next.ball = goalkeeper.pos
      next.possession = goalkeeper.team
      next.lastPlay = { team: player.team, type: 'shoot', from: player.pos, to: action.target, outcome: 'saved' }
      event = `${goalkeeper.name} tapa el remate. ¡Qué atajada!`
      newEntries.push({ turn: turnNum, kind: 'match', text: event, highlight: true })
      newEntries.push({ turn: turnNum, kind: 'tactic', text: shot.reason })
    } else if (shot.outcome === 'rebound') {
      const boxY = player.team === 'azul' ? 1 : BOARD_HEIGHT - 2
      const reboundCell = [action.target.x, 4, 3, 5]
        .map((x) => ({ x, y: boxY }))
        .find((c) => !getPlayerAt(next, c)) ?? goalkeeper.pos
      next.ball = reboundCell
      next.possession = samePosition(reboundCell, goalkeeper.pos) ? goalkeeper.team : player.team
      next.lastPlay = { team: player.team, type: 'shoot', from: player.pos, to: reboundCell, outcome: 'rebound' }
      event = `¡Rebote en el área! ${goalkeeper.name} dio rebote tras el bombazo de ${player.name}.`
      newEntries.push({ turn: turnNum, kind: 'match', text: event, highlight: true })
    } else if (shot.outcome === 'wide') {
      next.ball = goalkeeper.pos
      next.possession = goalkeeper.team
      next.lastPlay = { team: player.team, type: 'shoot', from: player.pos, to: action.target, outcome: 'wide' }
      event = `¡Afuera! ${player.name} remató sin aire y la pelota se fue desviada.`
      newEntries.push({ turn: turnNum, kind: 'match', text: event })
    } else {
      next.scores[player.team] += 1
      scoredGoal = true
      next.lastPlay = { team: player.team, type: 'shoot', from: player.pos, to: action.target, outcome: 'goal' }
      const lateTag = next.minute >= 85 ? ' ¡En el último suspiro!' : ''
      event = `¡Gol de ${player.name}!${lateTag} ${next.scores[player.team]} para ${teamLabel(player.team)}.`
      newEntries.push({ turn: turnNum, kind: 'match', text: `¡GOOOL de ${player.name} (${teamLabel(player.team)}) al ${next.minute}'! Marcador: ${next.scores.azul} - ${next.scores.rojo}.`, highlight: true })
      if (next.scores[player.team] >= GOALS_TO_WIN) {
        next.status = 'finished'
        next.phase = 'finished'
        next.winner = player.team
        newEntries.push({ turn: turnNum, kind: 'match', text: `¡Final del partido! ${teamLabel(player.team)} gana ${next.scores.azul} a ${next.scores.rojo}.`, highlight: true })
      } else if (next.actionCount + 1 >= MAX_ACTIONS) {
        finishByScoreOrPenalties(next)
      } else {
        resetAfterGoal(next, otherTeam(player.team))
        newEntries.push({ turn: turnNum, kind: 'tactic', text: `Saca ${teamLabel(otherTeam(player.team))} desde su enganche.` })
      }
    }
  }

  // Update stamina (actor drains based on action & resistencia; resting players recover +2)
  const staminaCostBase = action.type === 'pass' ? 6 : action.type === 'move' ? 8 : 12
  const actorInNext = playerById(next, player.id)
  const drain = Math.max(2, staminaCostBase - Math.floor(actorInNext.stats.resistencia / 2))
  actorInNext.stamina = Math.max(10, actorInNext.stamina - drain)
  for (const p of next.players) {
    if (p.id !== player.id) {
      p.stamina = Math.min(100, p.stamina + 2)
    }
  }
  if (actorInNext.stamina <= 25 && state.players.find((p) => p.id === player.id)!.stamina > 25) {
    newEntries.push({ turn: turnNum, kind: 'tactic', text: `${actorInNext.name} empieza a sentir el desgaste físico.` })
  }

  // Advance match clock
  const timeDelta = action.type === 'pass' ? 2 : action.type === 'move' ? 3 : action.type === 'shoot' ? 3 : 4
  next.minute = Math.min(next.half === 1 ? HALF_DURATION : FULL_TIME, next.minute + timeDelta)

  if (next.status === 'playing' && !scoredGoal) {
    const shifts = applyTeamFlow(next, player.id, player.team, Boolean(next.lastPlay?.counterAttack))
    next.teamShifts = shifts
    next.actionCount += 1
    next.turn = otherTeam(state.turn)
  } else {
    next.teamShifts = []
  }
  if (next.status === 'playing' && scoredGoal) next.actionCount += 1

  // Check halftime / full-time / action cap transitions
  if (next.status === 'playing') {
    if (next.half === 1 && next.minute >= HALF_DURATION) {
      next.minute = HALF_DURATION
      next.phase = 'halftime'
      newEntries.push({ turn: turnNum, kind: 'match', text: `¡Fin del primer tiempo! Parcial: Barrio Sur ${next.scores.azul} - ${next.scores.rojo} Barrio Norte.`, highlight: true })
    } else if (next.half === 2 && (next.minute >= FULL_TIME || next.actionCount >= MAX_ACTIONS)) {
      next.minute = FULL_TIME
      finishByScoreOrPenalties(next)
    } else if (getLegalActions(next).length === 0) {
      finishByScore(next)
    }
  }

  next.lastEvent = event
  next.history = [event, ...state.history].slice(0, 8)
  next.narrative = [...newEntries.reverse(), ...(state.narrative ?? [])].slice(0, 14)
  return next
}

export type ActionPreview = {
  nextState: GameState
  teamShifts: TeamShift[]
  rivalCanTackle: boolean
  opensGoalChance: boolean
}

export function previewAction(state: GameState, action: Action): ActionPreview {
  const nextState = applyAction(state, action)
  const player = getPlayer(state, action.playerId)
  const team = player?.team ?? state.turn
  const rival = otherTeam(team)
  const carrier = getBallCarrier(nextState)

  const rivalCanTackle = Boolean(
    nextState.status === 'playing' &&
      carrier &&
      carrier.team === team &&
      nextState.players.some(
        (p) => p.team === rival && legalTackleTargets({ ...nextState, turn: rival }, p.id).length > 0,
      ),
  )

  const opensGoalChance = Boolean(
    nextState.status === 'playing' &&
      carrier &&
      carrier.team === team &&
      legalShotTargets({ ...nextState, turn: team }, carrier).some(
        (t) => evaluateShot(nextState, carrier, t).outcome === 'goal',
      ),
  )

  return {
    nextState,
    teamShifts: nextState.teamShifts ?? [],
    rivalCanTackle,
    opensGoalChance,
  }
}

/**
 * Intelligent team accompaniment: after a player's action, up to 2 teammates
 * automatically make 1-step tactical adjustments (support, forward run, or defensive shift)
 * so the team moves as a unit instead of leaving the ball carrier isolated.
 */
function applyTeamFlow(state: GameState, actorId: string, team: Team, counterAttack = false): TeamShift[] {
  const shifts: TeamShift[] = []
  const movedIds = new Set<string>([actorId])
  const carrier = getBallCarrier(state)

  const stepToward = (player: Player, target: Position, preferForward = false): Position | undefined => {
    const candidates: Position[] = []
    for (const dx of [-1, 0, 1]) {
      for (const dy of [-1, 0, 1]) {
        if (!dx && !dy) continue
        const p = { x: player.pos.x + dx, y: player.pos.y + dy }
        if (!canOccupyCell(player, p) || getPlayerAt(state, p)) continue
        candidates.push(p)
      }
    }
    if (!candidates.length) return undefined
    const d = direction(team)
    candidates.sort((a, b) => {
      const distA = Math.abs(a.x - target.x) + Math.abs(a.y - target.y)
      const distB = Math.abs(b.x - target.x) + Math.abs(b.y - target.y)
      if (distA !== distB) return distA - distB
      if (preferForward) return (b.y - a.y) * d
      return 0
    })
    const best = candidates[0]
    const curDist = Math.abs(player.pos.x - target.x) + Math.abs(player.pos.y - target.y)
    const newDist = Math.abs(best.x - target.x) + Math.abs(best.y - target.y)
    return newDist < curDist ? best : undefined
  }

  if (carrier && carrier.team === team) {
    // On counter-attack, 2 attackers sprint straight into space
    const goalTarget = { x: Math.max(2, Math.min(6, carrier.pos.x === 4 ? 3 : 4)), y: team === 'azul' ? 1 : BOARD_HEIGHT - 2 }
    const attackRunners = state.players
      .filter((p) => p.team === team && (p.role === 'delantero' || p.role === 'enganche' || p.role === 'volante') && p.id !== carrier.id && !movedIds.has(p.id))
      .sort((a, b) => (team === 'azul' ? a.pos.y - b.pos.y : b.pos.y - a.pos.y))

    for (const runner of attackRunners) {
      if (shifts.length >= (counterAttack ? 2 : 1)) break
      const dest = stepToward(runner, goalTarget, true)
      if (dest && !isOffside(state, carrier, { ...runner, pos: dest })) {
        shifts.push({ playerId: runner.id, playerName: runner.name, from: { ...runner.pos }, to: dest, reason: counterAttack ? 'Contraataque' : 'Pica al espacio' })
        runner.pos = dest
        movedIds.add(runner.id)
      }
    }

    if (!counterAttack) {
      const supportCandidates = state.players
        .filter((p) => p.team === team && p.role !== 'arquero' && p.id !== carrier.id && !movedIds.has(p.id))
        .filter((p) => distance(p.pos, carrier.pos) >= 2 && distance(p.pos, carrier.pos) <= 4)
        .sort((a, b) => distance(a.pos, carrier.pos) - distance(b.pos, carrier.pos))

      if (supportCandidates.length) {
        const supporter = supportCandidates[0]
        const dest = stepToward(supporter, carrier.pos, true)
        if (dest) {
          shifts.push({ playerId: supporter.id, playerName: supporter.name, from: { ...supporter.pos }, to: dest, reason: 'Acompaña en apoyo' })
          supporter.pos = dest
          movedIds.add(supporter.id)
        }
      }
    }
  } else {
    // Only 1 defender shifts to close space so the midfield stays open and dynamic
    const ownGoalY = team === 'azul' ? BOARD_HEIGHT - 1 : 0
    const blockPoint = {
      x: state.ball.x,
      y: Math.round((state.ball.y + ownGoalY) / 2),
    }
    const defenders = state.players
      .filter((p) => p.team === team && p.role !== 'arquero' && !movedIds.has(p.id))
      .sort((a, b) => distance(a.pos, state.ball) - distance(b.pos, state.ball))

    for (const def of defenders) {
      if (shifts.length >= 1) break
      const dest = stepToward(def, blockPoint, false)
      if (dest) {
        shifts.push({ playerId: def.id, playerName: def.name, from: { ...def.pos }, to: dest, reason: 'Cierra espacios' })
        def.pos = dest
        movedIds.add(def.id)
      }
    }
  }

  return shifts
}

function playerById(state: GameState, id: string): Player {
  return state.players.find((candidate) => candidate.id === id)!
}

function resetAfterGoal(state: GameState, kickoffTeam: Team): void {
  for (const team of ['azul', 'rojo'] as Team[]) {
    const teamPlayers = state.players.filter((p) => p.team === team)
    HOME_POSITIONS[team].forEach(([, x, y], index) => {
      if (teamPlayers[index]) {
        teamPlayers[index].pos = { x, y }
      }
    })
  }
  const enganche = state.players.find((player) => player.team === kickoffTeam && player.role === 'enganche')
    ?? state.players.find((player) => player.team === kickoffTeam)!
  state.ball = { ...enganche.pos }
  state.possession = kickoffTeam
  state.turn = kickoffTeam
  state.kickoffNumber += 1
}

export function resumeSecondHalf(state: GameState): GameState {
  if (state.phase !== 'halftime') return state
  const next: GameState = structuredClone(state)
  next.half = 2
  next.minute = HALF_DURATION
  next.phase = 'second_half'
  for (const p of next.players) {
    p.stamina = Math.min(100, p.stamina + 25)
  }
  resetAfterGoal(next, 'rojo')
  next.lastEvent = 'Arranca el segundo tiempo. Saca Barrio Norte.'
  next.narrative = [
    { turn: next.actionCount, kind: 'match' as const, text: 'Comienza el segundo tiempo. Los equipos recuperaron algo de aire.', highlight: true },
    ...(next.narrative ?? []),
  ].slice(0, 14)
  return next
}

function finishByScoreOrPenalties(state: GameState): void {
  if (state.scores.azul === state.scores.rojo) {
    state.phase = 'penalties'
    state.status = 'playing'
    state.penalties = createPenaltyState('azul')
    state.lastEvent = '¡Empate al final! Se define por penales.'
    return
  }
  finishByScore(state)
}

function finishByScore(state: GameState): void {
  state.status = 'finished'
  state.phase = 'finished'
  state.winner = state.scores.azul === state.scores.rojo ? 'draw' : state.scores.azul > state.scores.rojo ? 'azul' : 'rojo'
}

function teamLabel(team: Team): string {
  return team === 'azul' ? 'Barrio Sur' : 'Barrio Norte'
}

function formatPosition(pos: Position): string {
  return `${String.fromCharCode(65 + pos.x)}${BOARD_HEIGHT - pos.y}`
}
