export const BOARD_WIDTH = 9
export const BOARD_HEIGHT = 7
export const MAX_ACTIONS = 60
export const GOALS_TO_WIN = 3

export type Team = 'azul' | 'rojo'
export type Role = 'arquero' | 'defensor' | 'volante' | 'enganche' | 'delantero'
export type Position = { x: number; y: number }
export type GameMode = 'ia' | 'local' | 'online'

export type Player = {
  id: string
  team: Team
  role: Role
  name: string
  pos: Position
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
  kickoffNumber: number
}

export type ActionOption = {
  action: Action
  label: string
  hint?: string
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
