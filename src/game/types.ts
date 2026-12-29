export const BOARD_WIDTH = 9
export const BOARD_HEIGHT = 7
export const MAX_ACTIONS = 60
export const GOALS_TO_WIN = 3

export const HALF_DURATION = 45
export const FULL_TIME = 90

export type Team = 'azul' | 'rojo'
export type Role = 'arquero' | 'defensor' | 'volante' | 'enganche' | 'delantero'
export type Position = { x: number; y: number }
export type GameMode = 'ia' | 'local' | 'online'
export type AiDifficulty = 'principiante' | 'normal' | 'desafiante'
export type ShotOutcome = 'goal' | 'saved' | 'rebound' | 'wide' | 'blocked'
export type NarrativeKind = 'match' | 'tactic' | 'coach'
export type MatchPhase = 'first_half' | 'halftime' | 'second_half' | 'penalties' | 'finished'

export type PlayerStats = {
  velocidad: number
  agilidad: number
  control: number
  gambeta: number
  pase: number
  potencia: number
  precision: number
  fuerza: number
  quite: number
  resistencia: number
}

export type PlayerProfile = {
  id: string
  name: string
  nickname: string
  role: Role
  archetype: string
  bio: string
  strengths: string[]
  weaknesses: string[]
  stats: PlayerStats
}

export type PenaltyDirection = 'left' | 'center' | 'right'
export type PenaltyHeight = 'low' | 'mid' | 'high'
export type PenaltyPower = 'placed' | 'normal' | 'rocket'

export type PenaltyKickChoice = {
  direction: PenaltyDirection
  height: PenaltyHeight
  power: PenaltyPower
}

export type PenaltyKeeperChoice = {
  dive: PenaltyDirection
  height: PenaltyHeight
}

export type PenaltyKickLog = {
  round: number
  team: Team
  kickerName: string
  scored: boolean
  outcome: 'goal' | 'saved' | 'miss'
  text: string
}

export type PenaltyState = {
  kicks: Record<Team, Array<'goal' | 'miss' | 'saved'>>
  scores: Record<Team, number>
  currentTeam: Team
  round: number
  suddenDeath: boolean
  awaitingKickChoice?: PenaltyKickChoice
  lastKick?: PenaltyKickLog
  winner?: Team
}

export type NarrativeEntry = {
  turn: number
  kind: NarrativeKind
  text: string
  highlight?: boolean
}

export type LastPlay = {
  team: Team
  type: ActionKind
  from: Position
  to: Position
  outcome?: ShotOutcome
  intercepted?: boolean
  callout?: string
  counterAttack?: boolean
  looseBall?: boolean
}

export type TeamShift = {
  playerId: string
  playerName: string
  from: Position
  to: Position
  reason: string
}

export type Player = {
  id: string
  team: Team
  role: Role
  name: string
  nickname?: string
  profileId?: string
  pos: Position
  stats: PlayerStats
  stamina: number
}

export type Action =
  | { type: 'move'; playerId: string; to: Position }
  | { type: 'dribble'; playerId: string; to: Position }
  | { type: 'pass'; playerId: string; to: Position }
  | { type: 'tackle'; playerId: string; targetId: string }
  | { type: 'shoot'; playerId: string; target: Position }

export type ActionKind = Action['type']

export type GameState = {
  players: Player[]
  ball: Position
  possession: Team
  turn: Team
  scores: Record<Team, number>
  actionCount: number
  status: 'playing' | 'finished'
  winner?: Team | 'draw'
  lastEvent: string
  history: string[]
  narrative?: NarrativeEntry[]
  lastPlay?: LastPlay
  teamShifts?: TeamShift[]
  kickoffNumber: number
  lastTackleTargetId?: string
  half: 1 | 2
  minute: number
  phase: MatchPhase
  penalties?: PenaltyState
  matchStats?: Record<Team, { shots: number; passes: number; tackles: number }>
}

export type ActionOption = {
  action: Action
  label: string
  hint?: string
  meta?: {
    outcome?: ShotOutcome
    intercepted?: boolean
    reason?: string
    risk?: 'safe' | 'contested' | 'high'
    reward?: string
  }
}

export const ROLE_LABEL: Record<Role, string> = {
  arquero: 'Arquero',
  defensor: 'Defensor',
  volante: 'Volante',
  enganche: 'Enganche',
  delantero: 'Delantero',
}

export const ROLE_SHORT: Record<Role, string> = {
  arquero: 'ARQ',
  defensor: 'DEF',
  volante: 'VOL',
  enganche: 'ENG',
  delantero: '9',
}

export function otherTeam(team: Team): Team {
  return team === 'azul' ? 'rojo' : 'azul'
}

export function samePosition(a: Position, b: Position): boolean {
  return a.x === b.x && a.y === b.y
}

export function positionKey(p: Position): string {
  return `${p.x},${p.y}`
}

export function isInsideBoard(p: Position): boolean {
  return p.x >= 0 && p.x < BOARD_WIDTH && p.y >= 0 && p.y < BOARD_HEIGHT
}
