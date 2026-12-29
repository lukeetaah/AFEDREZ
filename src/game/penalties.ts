import {
  type AiDifficulty,
  type GameState,
  type PenaltyDirection,
  type PenaltyHeight,
  type PenaltyKeeperChoice,
  type PenaltyKickChoice,
  type PenaltyKickLog,
  type PenaltyPower,
  type PenaltyState,
  type Player,
  type Team,
  otherTeam,
} from './types'

export function createPenaltyState(startingTeam: Team = 'azul'): PenaltyState {
  return {
    kicks: { azul: [], rojo: [] },
    scores: { azul: 0, rojo: 0 },
    currentTeam: startingTeam,
    round: 1,
    suddenDeath: false,
  }
}

export function getNextPenaltyKicker(state: GameState, team: Team): Player | undefined {
  const fieldPlayers = state.players
    .filter((p) => p.team === team && p.role !== 'arquero')
    .sort((a, b) => (b.stats.precision + b.stats.potencia) - (a.stats.precision + a.stats.potencia))
  if (!fieldPlayers.length) return state.players.find((p) => p.team === team)
  const index = (state.penalties?.kicks[team].length ?? 0) % fieldPlayers.length
  return fieldPlayers[index]
}

export function resolvePenaltyKick(
  state: GameState,
  kick: PenaltyKickChoice,
  keeperChoice: PenaltyKeeperChoice,
): GameState {
  if (!state.penalties || state.phase !== 'penalties') return state
  const next: GameState = structuredClone(state)
  const pen = next.penalties!
  const team = pen.currentTeam
  const rival = otherTeam(team)
  const kicker = getNextPenaltyKicker(next, team)
  const keeper = next.players.find((p) => p.team === rival && p.role === 'arquero')
  const kickerName = kicker?.nickname ?? kicker?.name ?? 'El pateador'
  const keeperName = keeper?.nickname ?? keeper?.name ?? 'El arquero'

  const precision = kicker?.stats.precision ?? 6
  const potencia = kicker?.stats.potencia ?? 6
  const staminaFactor = kicker && kicker.stamina < 30 ? -1 : 0
  const keeperAgility = keeper?.stats.agilidad ?? 7
  const keeperStrength = keeper?.stats.fuerza ?? 7

  let outcome: 'goal' | 'saved' | 'miss' = 'goal'
  let text = ''

  if (kick.power === 'rocket' && kick.height === 'high' && precision + staminaFactor < 7) {
    outcome = 'miss'
    text = `¡${kickerName} le dio con todo y la mandó por arriba del travesaño!`
  } else if (keeperChoice.dive === kick.direction) {
    const guessedHeight = keeperChoice.height === kick.height
    if (kick.power === 'placed') {
      if (guessedHeight || keeperAgility >= 8) {
        outcome = 'saved'
        text = `¡Atajadón de ${keeperName}! Adivinó el palo y contuvo el remate colocado de ${kickerName}.`
      }
    } else if (kick.power === 'normal') {
      if (guessedHeight || keeperAgility + keeperStrength >= potencia + 7) {
        outcome = 'saved'
        text = `¡${keeperName} se tiró bien y tapó el penal de ${kickerName}!`
      }
    } else {
      // rocket
      if (guessedHeight && keeperStrength >= 8) {
        outcome = 'saved'
        text = `¡Mano firme de ${keeperName}! Sacó un bombazo de ${kickerName}.`
      }
    }
  }

  if (outcome === 'goal') {
    pen.scores[team] += 1
    text = `¡GOL de ${kickerName}! ${kick.power === 'rocket' ? 'Bombazo imparable' : 'Definición precisa'} (${pen.scores.azul}-${pen.scores.rojo}).`
  }

  pen.kicks[team].push(outcome)
  const log: PenaltyKickLog = {
    round: pen.round,
    team,
    kickerName,
    scored: outcome === 'goal',
    outcome,
    text,
  }
  pen.lastKick = log
  next.lastEvent = text
  next.history = [text, ...next.history].slice(0, 8)
  next.narrative = [{ turn: next.actionCount, kind: 'match' as const, text, highlight: outcome === 'goal' }, ...(next.narrative ?? [])].slice(0, 14)

  // Check if shootout is decided
  const kicksAzul = pen.kicks.azul.length
  const kicksRojo = pen.kicks.rojo.length
  const diff = Math.abs(pen.scores.azul - pen.scores.rojo)

  if (!pen.suddenDeath) {
    const remAzul = 5 - kicksAzul
    const remRojo = 5 - kicksRojo
    const azulClinched = pen.scores.azul > pen.scores.rojo + remRojo
    const rojoClinched = pen.scores.rojo > pen.scores.azul + remAzul

    if (azulClinched || rojoClinched) {
      const winTeam = azulClinched ? 'azul' : 'rojo'
      finishPenalties(next, winTeam)
      return next
    }
    if (kicksAzul === 5 && kicksRojo === 5) {
      if (diff > 0) {
        finishPenalties(next, pen.scores.azul > pen.scores.rojo ? 'azul' : 'rojo')
        return next
      }
      pen.suddenDeath = true
      pen.round = 6
      pen.currentTeam = 'azul'
      return next
    }
  } else if (kicksAzul === kicksRojo) {
    if (diff > 0) {
      finishPenalties(next, pen.scores.azul > pen.scores.rojo ? 'azul' : 'rojo')
      return next
    }
    pen.round += 1
  }

  pen.currentTeam = rival
  if (kicksAzul === kicksRojo && !pen.suddenDeath) {
    pen.round = kicksAzul + 1
  }
  return next
}

function finishPenalties(state: GameState, winner: Team): void {
  state.phase = 'finished'
  state.status = 'finished'
  state.winner = winner
  if (state.penalties) state.penalties.winner = winner
  const teamName = winner === 'azul' ? 'Barrio Sur' : 'Barrio Norte'
  const msg = `¡${teamName} gana por penales (${state.penalties?.scores.azul}-${state.penalties?.scores.rojo})!`
  state.lastEvent = msg
  state.narrative = [{ turn: state.actionCount, kind: 'match' as const, text: msg, highlight: true }, ...(state.narrative ?? [])].slice(0, 14)
}

const DIRS: PenaltyDirection[] = ['left', 'center', 'right']
const HEIGHTS: PenaltyHeight[] = ['low', 'mid', 'high']

export function chooseAiPenaltyKick(state: GameState, team: Team, difficulty: AiDifficulty): PenaltyKickChoice {
  const kicker = getNextPenaltyKicker(state, team)
  const round = state.penalties?.round ?? 1
  const dirIndex = (round * 2 + (kicker?.stats.precision ?? 5) + (difficulty === 'desafiante' ? 1 : 0)) % 3
  const heightIndex = (round + (kicker?.stats.potencia ?? 5)) % 3
  const canRocket = (kicker?.stats.potencia ?? 5) >= 8 && (kicker?.stats.precision ?? 5) >= 7
  const power: PenaltyPower =
    difficulty === 'principiante'
      ? 'normal'
      : canRocket
        ? 'rocket'
        : (kicker?.stats.precision ?? 5) >= 8
          ? 'placed'
          : 'normal'

  return {
    direction: DIRS[dirIndex],
    height: HEIGHTS[heightIndex],
    power,
  }
}

export function chooseAiPenaltySave(state: GameState, difficulty: AiDifficulty): PenaltyKeeperChoice {
  const round = state.penalties?.round ?? 1
  const seed = round + (state.penalties?.scores.azul ?? 0) + (state.penalties?.scores.rojo ?? 0)
  return {
    dive: DIRS[(seed + (difficulty === 'desafiante' ? 2 : 0)) % 3],
    height: HEIGHTS[(seed + 1) % 3],
  }
}
