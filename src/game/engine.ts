import {
  BOARD_HEIGHT,
  BOARD_WIDTH,
  GOALS_TO_WIN,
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

export function createInitialState(): GameState {
  const players = (['azul', 'rojo'] as Team[]).flatMap((team) =>
    HOME_POSITIONS[team].map(([role, x, y], index) => ({
      id: `${team}-${role}-${index}`,
      team,
      role,
      name: playerName(role, index),
      pos: { x, y },
    })),
  )
  return {
    players,
    ball: { x: 4, y: 3 },
    possession: 'azul',
    turn: 'azul',
    scores: { azul: 0, rojo: 0 },
    actionCount: 0,
    status: 'playing',
    lastEvent: 'Saque inicial. Abrí la cancha y encontrá el pase.',
    history: [],
    narrative: [
      { turn: 0, kind: 'match', text: 'Saque inicial en el potrero. Barrio Sur tiene la pelota en el círculo central.' },
      { turn: 0, kind: 'coach', text: 'Objetivo: llegá al área rival (las últimas 2 filas) para quedar mano a mano y rematar a un palo libre.' },
    ],
    kickoffNumber: 0,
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
  const addRay = (dx: number, dy: number, max: number) => {
    for (let step = 1; step <= Math.min(max, maxDistance); step += 1) {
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
      break
  }
  return uniquePositions(candidates)
}

function uniquePositions(positions: Position[]): Position[] {
  return [...new Map(positions.map((pos) => [positionKey(pos), pos])).values()]
}

export function legalMoveTargets(state: GameState, playerId: string): Position[] {
  const player = getPlayer(state, playerId)
  if (!player || player.team !== state.turn) return []
  const hasBall = samePosition(player.pos, state.ball) && player.team === state.possession
  if (hasBall) {
    return uniquePositions([-1, 0, 1].flatMap((dx) => [-1, 0, 1].map((dy) => ({ x: player.pos.x + dx, y: player.pos.y + dy }))).filter((target) => (target.x !== player.pos.x || target.y !== player.pos.y) && canOccupyCell(player, target) && !getPlayerAt(state, target)))
  }
  return movementTargets(state, player, hasBall ? 1 : 99)
}

export function legalDribbleTargets(state: GameState, playerId: string): Position[] {
  const player = getPlayer(state, playerId)
  const carrier = getBallCarrier(state)
  if (!player || !carrier || player.id !== carrier.id || player.team !== state.turn) return []

  const nearbyRivals = state.players.filter((candidate) => candidate.team !== player.team && distance(candidate.pos, player.pos) === 1)
  if (!nearbyRivals.length) return []

  const targets: Position[] = []
  for (const [dx, dy] of [[2, 1], [2, -1], [-2, 1], [-2, -1], [1, 2], [1, -2], [-1, 2], [-1, -2]] as Array<[number, number]>) {
    const target = { x: player.pos.x + dx, y: player.pos.y + dy }
    if (!canOccupyCell(player, target) || getPlayerAt(state, target) || !dribbleRouteIsClear(state, player.pos, target)) continue
    const rivalCover = state.players.filter((candidate) => candidate.team !== player.team && distance(candidate.pos, target) === 1).length
    if (rivalCover < 2) targets.push(target)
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
  if (!passer || passer.team !== state.turn || passer.team !== state.possession || !samePosition(passer.pos, state.ball)) return []
  return state.players
    .filter((receiver) => receiver.team === passer.team && receiver.id !== passer.id && distance(passer.pos, receiver.pos) <= 3 && distance(passer.pos, receiver.pos) > 0 && isLineMove(passer.pos, receiver.pos))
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
  if (!isInAttackZone(shooter.team, shooter.pos)) {
    return { legal: false, outcome: 'blocked', reason: 'Acercate a la zona de ataque (últimas 3 filas) para rematar.' }
  }
  if (Math.abs(target.x - shooter.pos.x) > 2 || Math.abs(target.y - shooter.pos.y) > 3) {
    return { legal: false, outcome: 'blocked', reason: 'Ese palo queda demasiado lejos desde tu ángulo.' }
  }
  if (!shotPathClear(state, shooter.pos, target, shooter.id)) {
    return { legal: false, outcome: 'blocked', reason: 'Hay un jugador bloqueando la línea de remate.' }
  }
  const { saved, goalkeeper } = goalkeeperSaves(state, shooter, target)
  if (saved) {
    const closeRange = Math.abs(shooter.pos.y - goalY) <= 1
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
  if (player.team !== state.turn || player.team !== state.possession || !samePosition(player.pos, state.ball) || !isInAttackZone(player.team, player.pos)) return []
  const goalY = player.team === 'azul' ? 0 : BOARD_HEIGHT - 1
  return [3, 4, 5].map((x) => ({ x, y: goalY })).filter((target) => Math.abs(target.x - player.pos.x) <= 2 && Math.abs(target.y - player.pos.y) <= 3 && shotPathClear(state, player.pos, target, player.id))
}

export function legalTackleTargets(state: GameState, playerId: string): string[] {
  const challenger = getPlayer(state, playerId)
  const carrier = getBallCarrier(state)
  if (!challenger || !carrier || challenger.team !== state.turn || challenger.team === carrier.team || distance(challenger.pos, carrier.pos) !== 1) return []
  if (challenger.id === state.lastTackleTargetId) return []
  const support = state.players.filter((p) => p.team === carrier.team && p.id !== carrier.id && distance(p.pos, carrier.pos) <= 1).length
  const pressure = state.players.filter((p) => p.team === challenger.team && p.id !== challenger.id && distance(p.pos, challenger.pos) <= 1).length
  if (pressure < support) return []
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
  legalDribbleTargets(state, playerId).forEach((to) =>
    options.push({
      action: { type: 'dribble', playerId, to },
      label: 'Gambetear',
      hint: isInBox(player.team, to) ? 'Salida al área' : 'Quiebre en L',
    }),
  )
  legalPassTargets(state, playerId).forEach((to) => {
    const { interceptedBy } = evaluatePass(state, player, to)
    const receiver = getPlayerAt(state, to)
    options.push({
      action: { type: 'pass', playerId, to },
      label: interceptedBy ? `Pasar (corta ${interceptedBy.name})` : `Pasar a ${receiver?.name ?? 'compañero'}`,
      hint: interceptedBy ? `Riesgo: ${interceptedBy.name} está en la línea` : isInBox(player.team, to) ? 'Pase de gol al área' : 'Línea limpia',
      meta: { intercepted: Boolean(interceptedBy), reason: interceptedBy ? `${interceptedBy.name} intercepta este pase` : undefined },
    })
  })
  legalTackleTargets(state, playerId).forEach((targetId) =>
    options.push({ action: { type: 'tackle', playerId, targetId }, label: 'Presionar', hint: 'Recuperar la pelota' }),
  )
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
    playerById(next, player.id).pos = action.to
    next.ball = action.to
    next.possession = player.team
    next.lastPlay = { team: player.team, type: 'dribble', from: player.pos, to: action.to }
    event = `${player.name} gambetea y sale por ${formatPosition(action.to)}.`
    newEntries.push({ turn: turnNum, kind: 'match', text: event, highlight: isInBox(player.team, action.to) })
    if (isInBox(player.team, action.to)) {
      newEntries.push({ turn: turnNum, kind: 'tactic', text: `¡Quiebre en el área! ${player.name} dejó atrás la marca y tiene ángulo de gol.` })
    }
  }
  if (action.type === 'pass') {
    const receiver = next.players.find((candidate) => candidate.team === player.team && samePosition(candidate.pos, action.to))!
    const blocked = pathBetween(player.pos, receiver.pos).map((point) => getPlayerAt(next, point)).find((candidate) => candidate && candidate.team !== player.team)
    if (blocked) {
      next.ball = blocked.pos
      next.possession = blocked.team
      next.lastPlay = { team: player.team, type: 'pass', from: player.pos, to: blocked.pos, intercepted: true }
      event = `¡Pase cortado! ${blocked.name} anticipa la pelota.`
      newEntries.push({ turn: turnNum, kind: 'match', text: event, highlight: true })
      newEntries.push({ turn: turnNum, kind: 'tactic', text: `${teamLabel(blocked.team)} leyó la línea de pase y recuperó la posesión.` })
    } else {
      next.ball = receiver.pos
      next.possession = receiver.team
      next.lastPlay = { team: player.team, type: 'pass', from: player.pos, to: receiver.pos }
      event = `${player.name} encuentra a ${receiver.name}: pase limpio.`
      newEntries.push({ turn: turnNum, kind: 'match', text: event, highlight: isInBox(receiver.team, receiver.pos) })
      if (isInBox(receiver.team, receiver.pos)) {
        newEntries.push({ turn: turnNum, kind: 'tactic', text: `${receiver.name} recibe dentro del área en ${formatPosition(receiver.pos)}: ¡peligro de gol!` })
      }
    }
  }
  if (action.type === 'tackle') {
    const target = next.players.find((candidate) => candidate.id === action.targetId)!
    const challengerPos = playerById(next, player.id).pos
    next.ball = challengerPos
    next.possession = player.team
    next.lastTackleTargetId = target.id
    next.lastPlay = { team: player.team, type: 'tackle', from: player.pos, to: target.pos }
    event = `${player.name} recupera con una presión justa.`
    newEntries.push({ turn: turnNum, kind: 'match', text: event, highlight: true })
    target.pos = { ...target.pos }
  }
  if (action.type === 'shoot') {
    const shot = evaluateShot(state, player, action.target)
    const goalkeeper = next.players.find((candidate) => candidate.team !== player.team && candidate.role === 'arquero')!
    if (shot.outcome === 'saved') {
      next.ball = goalkeeper.pos
      next.possession = goalkeeper.team
      next.lastPlay = { team: player.team, type: 'shoot', from: player.pos, to: action.target, outcome: 'saved' }
      event = `${goalkeeper.name} tapa el remate. ¡Qué atajada!`
      newEntries.push({ turn: turnNum, kind: 'match', text: event, highlight: true })
      newEntries.push({ turn: turnNum, kind: 'tactic', text: shot.reason })
    } else {
      next.scores[player.team] += 1
      scoredGoal = true
      next.lastPlay = { team: player.team, type: 'shoot', from: player.pos, to: action.target, outcome: 'goal' }
      event = `¡Gol de ${player.name}! ${next.scores[player.team]} para ${teamLabel(player.team)}.`
      newEntries.push({ turn: turnNum, kind: 'match', text: `¡GOOOL de ${player.name} (${teamLabel(player.team)})! Marcador: ${next.scores.azul} - ${next.scores.rojo}.`, highlight: true })
      if (next.scores[player.team] >= GOALS_TO_WIN) {
        next.status = 'finished'
        next.winner = player.team
        newEntries.push({ turn: turnNum, kind: 'match', text: `¡Final del partido! ${teamLabel(player.team)} gana ${next.scores.azul} a ${next.scores.rojo}.`, highlight: true })
      } else if (next.actionCount + 1 >= MAX_ACTIONS) {
        finishByScore(next)
      } else {
        resetAfterGoal(next, otherTeam(player.team))
        newEntries.push({ turn: turnNum, kind: 'tactic', text: `Saca ${teamLabel(otherTeam(player.team))} desde su enganche.` })
      }
    }
  }

  if (next.status === 'playing' && !scoredGoal) {
    const shifts = applyTeamFlow(next, player.id, player.team)
    next.teamShifts = shifts
    next.actionCount += 1
    next.turn = otherTeam(state.turn)
  } else {
    next.teamShifts = []
  }
  if (next.status === 'playing' && scoredGoal) next.actionCount += 1
  if (next.status === 'playing' && next.actionCount >= MAX_ACTIONS) finishByScore(next)
  if (next.status === 'playing' && getLegalActions(next).length === 0) finishByScore(next)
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
function applyTeamFlow(state: GameState, actorId: string, team: Team): TeamShift[] {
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
    // 1. Support runner: bring a nearby teammate closer to give support & passing option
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

    // 2. Attacking runner: advance a forward/midfielder toward rival box without going offside
    const goalTarget = { x: Math.max(2, Math.min(6, carrier.pos.x === 4 ? 3 : 4)), y: team === 'azul' ? 1 : BOARD_HEIGHT - 2 }
    const attackRunners = state.players
      .filter((p) => p.team === team && (p.role === 'delantero' || p.role === 'enganche' || p.role === 'volante') && p.id !== carrier.id && !movedIds.has(p.id))
      .sort((a, b) => (team === 'azul' ? a.pos.y - b.pos.y : b.pos.y - a.pos.y))

    for (const runner of attackRunners) {
      const dest = stepToward(runner, goalTarget, true)
      if (dest && !isOffside(state, carrier, { ...runner, pos: dest })) {
        shifts.push({ playerId: runner.id, playerName: runner.name, from: { ...runner.pos }, to: dest, reason: 'Pica al espacio' })
        runner.pos = dest
        movedIds.add(runner.id)
        break
      }
    }
  } else {
    // Defending: shift up to 2 nearest field players toward the ball / defensive line
    const ownGoalY = team === 'azul' ? BOARD_HEIGHT - 1 : 0
    const blockPoint = {
      x: state.ball.x,
      y: Math.round((state.ball.y + ownGoalY) / 2),
    }
    const defenders = state.players
      .filter((p) => p.team === team && p.role !== 'arquero' && !movedIds.has(p.id))
      .sort((a, b) => distance(a.pos, state.ball) - distance(b.pos, state.ball))

    for (const def of defenders) {
      if (shifts.length >= 2) break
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
  const fresh = createInitialState()
  state.players = fresh.players
  state.ball = state.players.find((player) => player.team === kickoffTeam && player.role === 'enganche')!.pos
  state.possession = kickoffTeam
  state.turn = kickoffTeam
  state.kickoffNumber += 1
}

function finishByScore(state: GameState): void {
  state.status = 'finished'
  state.winner = state.scores.azul === state.scores.rojo ? 'draw' : state.scores.azul > state.scores.rojo ? 'azul' : 'rojo'
}

function teamLabel(team: Team): string {
  return team === 'azul' ? 'Barrio Sur' : 'Barrio Norte'
}

function formatPosition(pos: Position): string {
  return `${String.fromCharCode(65 + pos.x)}${BOARD_HEIGHT - pos.y}`
}
