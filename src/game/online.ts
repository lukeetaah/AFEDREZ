import Peer, { type DataConnection } from 'peerjs'
import type { Action, GameState } from './types'

export type OnlineMessage =
  | { type: 'state'; state: GameState }
  | { type: 'action'; action: Action }
  | { type: 'hello'; hostState: GameState }
  | { type: 'error'; message: string }

export type OnlineSession = {
  peer: Peer
  connection?: DataConnection
  isHost: boolean
  close: () => void
}

export function createHostSession(getState: () => GameState, onOpen: (id: string) => void, onMessage: (message: OnlineMessage) => void, onStatus: (status: string) => void): OnlineSession {
  const peer = new Peer()
  const session: OnlineSession = { peer, isHost: true, close: () => peer.destroy() }
  peer.on('open', onOpen)
  peer.on('connection', (connection) => {
    session.connection = connection
    onStatus('Amigo conectado. Pueden arrancar.')
    connection.on('open', () => onMessage({ type: 'hello', hostState: getState() }))
    connection.on('data', (data) => onMessage(data as OnlineMessage))
    connection.on('close', () => onStatus('Tu amigo se desconectó. El partido queda pausado.'))
  })
  peer.on('error', (error) => onStatus(`No se pudo conectar: ${error.message}`))
  return session
}

export function createGuestSession(hostId: string, onOpen: () => void, onMessage: (message: OnlineMessage) => void, onStatus: (status: string) => void): OnlineSession {
  const peer = new Peer()
  const connection = peer.connect(hostId, { reliable: true })
  const session: OnlineSession = { peer, connection, isHost: false, close: () => peer.destroy() }
  connection.on('open', () => { onOpen(); onStatus('Conectado al partido.') })
  connection.on('data', (data) => onMessage(data as OnlineMessage))
  connection.on('close', () => onStatus('El anfitrión se desconectó.'))
  peer.on('error', (error) => onStatus(`No se pudo conectar: ${error.message}`))
  return session
}
