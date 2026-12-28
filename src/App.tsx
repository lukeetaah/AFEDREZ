import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { chooseAiAction, playAiTurn } from './game/ai'
import { applyAction, createInitialState, getActionOptions, getBallCarrier, getPlayerAt, isGoalCell, legalMoveTargets, legalPassTargets, legalTackleTargets } from './game/engine'
import { createGuestSession, createHostSession, type OnlineMessage, type OnlineSession } from './game/online'
import { BOARD_HEIGHT, BOARD_WIDTH, ROLE_LABEL, ROLE_SHORT, type Action, type GameMode, type GameState, type Player, type Position, type Team, otherTeam, samePosition } from './game/types'
import './styles.css'

type Screen = 'menu' | 'online-lobby' | 'game'

const BASE_URL = `${window.location.origin}${import.meta.env.BASE_URL}`

function App() {
  const [screen, setScreen] = useState<Screen>('menu')
  const [mode, setMode] = useState<GameMode>('local')
  const [state, setState] = useState<GameState>(createInitialState)
  const [selectedId, setSelectedId] = useState<string>()
  const [pendingOptions, setPendingOptions] = useState<Action[]>([])
  const [onlineStatus, setOnlineStatus] = useState('Preparando la conexión…')
  const [inviteLink, setInviteLink] = useState('')
  const [showHowTo, setShowHowTo] = useState(false)
  const sessionRef = useRef<OnlineSession | undefined>(undefined)
  const stateRef = useRef(state)
  const guestMode = mode === 'online' && new URLSearchParams(window.location.search).has('match')
  const localTeam: Team = mode === 'online' && guestMode ? 'rojo' : 'azul'

  useEffect(() => {
    stateRef.current = state
  }, [state])

  const sendOnlineState = useCallback((next: GameState) => {
    const connection = sessionRef.current?.connection
    if (connection?.open) connection.send({ type: 'state', state: next })
  }, [])

  const handleOnlineMessage = useCallback((message: OnlineMessage) => {
    if (message.type === 'state' && !sessionRef.current?.isHost) setState(message.state)
    if (message.type === 'hello' && !sessionRef.current?.isHost) setState(message.hostState)
    if (message.type === 'action' && sessionRef.current?.isHost) {
      setState((current) => {
        const next = applyAction(current, message.action)
        sendOnlineState(next)
        return next
      })
    }
    if (message.type === 'error') setOnlineStatus(message.message)
  }, [sendOnlineState])

  const closeSession = useCallback(() => {
    sessionRef.current?.close()
    sessionRef.current = undefined
  }, [])

  useEffect(() => {
    const matchId = new URLSearchParams(window.location.search).get('match')
    if (!matchId) return
    setMode('online')
    setScreen('online-lobby')
    const session = createGuestSession(matchId, () => undefined, handleOnlineMessage, setOnlineStatus)
    sessionRef.current = session
    return closeSession
  }, [closeSession, handleOnlineMessage])

  useEffect(() => () => closeSession(), [closeSession])

  useEffect(() => {
    if (screen !== 'game' || mode !== 'ia' || state.status !== 'playing' || state.turn !== 'rojo') return
    const timer = window.setTimeout(() => setState((current) => playAiTurn(current, 'rojo')), 480)
    return () => window.clearTimeout(timer)
  }, [mode, screen, state])

  const startGame = (nextMode: GameMode) => {
    closeSession()
    setMode(nextMode)
    setState(createInitialState())
    setSelectedId(undefined)
    setPendingOptions([])
    setScreen('game')
  }

  const startOnlineHost = () => {
    closeSession()
    const initial = createInitialState()
    setMode('online')
    setState(initial)
    setScreen('online-lobby')
    setOnlineStatus('Creando una sala segura…')
    const session = createHostSession(() => stateRef.current, (id) => {
      setInviteLink(`${BASE_URL}?match=${encodeURIComponent(id)}`)
      setOnlineStatus('Sala lista. Compartí el enlace y esperá a tu rival.')
    }, handleOnlineMessage, setOnlineStatus)
    sessionRef.current = session
  }

  const enterOnlineGame = () => {
    setScreen('game')
    setState((current) => current)
  }

  const chooseAction = (action: Action) => {
    if (mode === 'online') {
      if (sessionRef.current?.isHost) {
        setState((current) => {
          const next = applyAction(current, action)
          sendOnlineState(next)
          return next
        })
      } else if (sessionRef.current?.connection?.open) {
        sessionRef.current.connection.send({ type: 'action', action })
      }
    } else {
      setState((current) => applyAction(current, action))
    }
    setSelectedId(undefined)
    setPendingOptions([])
  }

  const selectPlayer = (player: Player) => {
    if (state.status !== 'playing' || player.team !== state.turn || (mode !== 'local' && player.team !== localTeam) || (mode === 'ia' && state.turn === 'rojo')) return
    setSelectedId(player.id)
    setPendingOptions([])
  }

  const handleCellClick = (pos: Position) => {
    const selected = selectedId && state.players.find((player) => player.id === selectedId)
    if (selected && selected.team === state.turn) {
      const matching = getActionOptions(state, selected.id).map((option) => option.action).filter((action) => {
        if (action.type === 'tackle') return getPlayer(state, action.targetId)?.pos && samePosition(getPlayer(state, action.targetId)!.pos, pos)
        return 'to' in action ? samePosition(action.to, pos) : samePosition(action.target, pos)
      })
      if (matching.length === 1) return chooseAction(matching[0])
      if (matching.length > 1) return setPendingOptions(matching)
    }
    const player = getPlayerAt(state, pos)
    if (player) selectPlayer(player)
  }

  const resetGame = () => {
    const fresh = createInitialState()
    if (mode === 'online' && !sessionRef.current?.isHost) return
    setState(fresh)
    setSelectedId(undefined)
    setPendingOptions([])
    if (mode === 'online') sendOnlineState(fresh)
  }

  if (screen === 'menu') return <Menu onStart={startGame} onInvite={startOnlineHost} onHowTo={() => setShowHowTo(true)} showHowTo={showHowTo} closeHowTo={() => setShowHowTo(false)} />
  if (screen === 'online-lobby') return <OnlineLobby link={inviteLink} status={onlineStatus} connected={Boolean(sessionRef.current?.connection?.open)} onCopy={() => copyText(inviteLink)} onEnter={enterOnlineGame} onBack={() => { closeSession(); setScreen('menu') }} />

  const winnerLabel = state.winner === 'draw' ? 'Empate con olor a clásico' : state.winner ? `${state.winner === 'azul' ? 'Barrio Sur' : 'Barrio Norte'} se queda con el partido` : ''
  return <GameScreen
    state={state}
    mode={mode}
    localTeam={localTeam}
    selectedId={selectedId}
    pendingOptions={pendingOptions}
    winnerLabel={winnerLabel}
    onlineStatus={onlineStatus}
    onCellClick={handleCellClick}
    onSelectPlayer={selectPlayer}
    onChooseAction={chooseAction}
    onReset={resetGame}
    onExit={() => { closeSession(); setScreen('menu'); window.history.replaceState({}, '', BASE_URL) }}
    onClearSelection={() => { setSelectedId(undefined); setPendingOptions([]) }}
    onHowTo={() => setShowHowTo(true)}
  />
}

function Menu({ onStart, onInvite, onHowTo, showHowTo, closeHowTo }: { onStart: (mode: GameMode) => void; onInvite: () => void; onHowTo: () => void; showHowTo: boolean; closeHowTo: () => void }) {
  return <main className="menu-shell">
    <div className="menu-hero">
      <div className="brand-mark"><span>AF</span><span>EDREZ</span></div>
      <p className="eyebrow">POTRERO 7 · ESTRATEGIA POR TURNOS</p>
      <h1>El fútbol se juega<br /><em>casillero por casillero.</em></h1>
      <p className="hero-copy">Abrí la cancha, encontrá el pase y definí con cabeza. Una mezcla de fútbol argentino y lectura ajedrecística, sin dados.</p>
    </div>
    <section className="mode-grid" aria-label="Elegir modo de juego">
      <ModeCard tone="sun" icon="01" title="Contra la IA" text="Entrená tu lectura del espacio contra una rival que busca el pase y el arco." onClick={() => onStart('ia')} />
      <ModeCard tone="sky" icon="02" title="Dos jugadores" text="Turnos alternados en el mismo dispositivo. Ideal para una revancha rápida." onClick={() => onStart('local')} />
      <ModeCard tone="brick" icon="03" title="Invitar a un amigo" text="Creá una sala y compartí un enlace. Cada uno juega desde su navegador." onClick={onInvite} />
    </section>
    <div className="menu-footer"><button className="text-button" onClick={onHowTo}>¿Cómo se juega?</button><span>sin registro · partidas cortas · reglas claras</span></div>
    {showHowTo && <HowTo onClose={closeHowTo} />}
  </main>
}

function ModeCard({ tone, icon, title, text, onClick }: { tone: string; icon: string; title: string; text: string; onClick: () => void }) {
  return <button className={`mode-card ${tone}`} onClick={onClick}><span className="card-icon">{icon}</span><span><strong>{title}</strong><small>{text}</small></span><span className="card-arrow">→</span></button>
}

function OnlineLobby({ link, status, connected, onCopy, onEnter, onBack }: { link: string; status: string; connected: boolean; onCopy: () => void; onEnter: () => void; onBack: () => void }) {
  return <main className="lobby-shell"><button className="back-button" onClick={onBack}>← Volver al menú</button><div className="lobby-card"><div className="brand-mark small"><span>AF</span><span>EDREZ</span></div><p className="eyebrow">PARTIDA ONLINE</p><h1>Armá el potrero</h1><p className="lobby-status"><span className={`status-dot ${connected ? 'live' : ''}`} />{status}</p>{link && <div className="share-box"><input readOnly value={link} aria-label="Enlace de invitación" /><button onClick={onCopy}>{connected ? 'Copiar enlace' : 'Copiar'}</button></div>}{connected && <button className="primary-button" onClick={onEnter}>Entrar a la cancha <span>→</span></button>}<p className="muted">Tu rival no necesita cuenta ni instalar nada. El anfitrión juega con las camisetas azules.</p></div></main>
}

function GameScreen({ state, mode, localTeam, selectedId, pendingOptions, winnerLabel, onlineStatus, onCellClick, onSelectPlayer, onChooseAction, onReset, onExit, onClearSelection, onHowTo }: { state: GameState; mode: GameMode; localTeam: Team; selectedId?: string; pendingOptions: Action[]; winnerLabel: string; onlineStatus: string; onCellClick: (pos: Position) => void; onSelectPlayer: (player: Player) => void; onChooseAction: (action: Action) => void; onReset: () => void; onExit: () => void; onClearSelection: () => void; onHowTo: () => void }) {
  const isMyTurn = (mode === 'local' || state.turn === localTeam) && state.status === 'playing'
  const selected = selectedId ? state.players.find((player) => player.id === selectedId) : undefined
  const options = selected ? getActionOptions(state, selected.id) : []
  const carrier = getBallCarrier(state)
  const turnLabel = state.status === 'finished' ? winnerLabel : isMyTurn ? 'Tu turno' : mode === 'ia' && state.turn === 'rojo' ? 'La IA está pensando…' : `Juega ${state.turn === 'azul' ? 'Barrio Sur' : 'Barrio Norte'}`
  return <main className="game-shell">
    <header className="game-header"><button className="back-button" onClick={onExit}>← Menú</button><div className="game-title"><span className="eyebrow">POTRERO 7</span><strong>AFEDREZ</strong></div><div className="header-actions"><button className="icon-button" onClick={onHowTo} aria-label="Cómo jugar">?</button><button className="icon-button" onClick={onReset} aria-label="Reiniciar">↻</button></div></header>
    <section className="scoreboard"><Score team="azul" score={state.scores.azul} active={state.turn === 'azul'} /><div className="score-center"><span className={`turn-pill ${state.status === 'finished' ? 'finished' : isMyTurn ? 'mine' : ''}`}>{turnLabel}</span><span className="action-count">Jugada {state.actionCount + 1} / 60</span></div><Score team="rojo" score={state.scores.rojo} active={state.turn === 'rojo'} /></section>
    <div className="match-status" aria-live="polite">{state.lastEvent}</div><div className="game-layout"><section className="pitch-wrap"><Pitch state={state} selectedId={selectedId} options={options.map((option) => option.action)} carrier={carrier} onCellClick={onCellClick} onSelectPlayer={onSelectPlayer} /><div className="pitch-tip"><span className="ball-mini" /> {carrier ? `${carrier.name} tiene la pelota` : 'Pelota suelta'} <span className="tip-divider">·</span> {isMyTurn ? 'Elegí un jugador para jugar' : mode === 'online' ? onlineStatus : 'Esperá el turno rival'}</div></section><aside className="side-panel"><div className="panel-section"><div className="section-kicker">JUGADOR SELECCIONADO</div>{selected ? <div className="selected-player"><PlayerBadge player={selected} /><div><strong>{selected.name}</strong><span>{ROLE_LABEL[selected.role]}</span></div><button className="clear-button" onClick={onClearSelection} aria-label="Limpiar selección">×</button></div> : <p className="empty-selection">Seleccioná un jugador de tu equipo para ver sus opciones.</p>}</div>{selected && <div className="panel-section action-section"><div className="section-kicker">ACCIONES DISPONIBLES</div>{options.length ? <div className="action-list">{options.map((option, index) => <button className="action-button" key={`${option.action.type}-${index}`} onClick={() => onChooseAction(option.action)}><span className={`action-icon ${option.action.type}`}>{actionIcon(option.action.type)}</span><span><strong>{option.label}</strong><small>{actionDestination(option.action)}</small></span><span className="arrow">→</span></button>)}</div> : <p className="empty-selection">No hay acciones legales desde ahí.</p>}</div>}{pendingOptions.length > 1 && <div className="choice-box"><strong>Elegí cómo usar esa casilla</strong>{pendingOptions.map((action, index) => <button key={index} onClick={() => onChooseAction(action)}>{actionLabel(action)}</button>)}</div>}<div className="panel-section history-section"><div className="section-kicker">ÚLTIMAS JUGADAS</div>{state.history.length ? <ol>{state.history.slice(0, 5).map((event, index) => <li key={`${event}-${index}`}><span>{String(state.history.length - index).padStart(2, '0')}</span>{event}</li>)}</ol> : <p className="empty-selection">El partido está por empezar.</p>}</div><div className="rules-note"><strong>La clave</strong><span>Un pase vale más que un movimiento aislado. Buscá apoyos y líneas limpias.</span></div></aside></div>{state.status === 'finished' && <GameOver state={state} winnerLabel={winnerLabel} onReset={onReset} onExit={onExit} />}{mode === 'online' && <div className="online-footnote"><span className="status-dot live" /> {onlineStatus}</div>}</main>
}

function Score({ team, score, active }: { team: Team; score: number; active: boolean }) { return <div className={`score-team ${team} ${active ? 'active' : ''}`}><span className="team-swatch" /><div><strong>{team === 'azul' ? 'Barrio Sur' : 'Barrio Norte'}</strong><small>{team === 'azul' ? 'azules' : 'rojos'}</small></div><b>{score}</b></div> }

function Pitch({ state, selectedId, options, carrier, onCellClick, onSelectPlayer }: { state: GameState; selectedId?: string; options: Action[]; carrier?: Player; onCellClick: (pos: Position) => void; onSelectPlayer: (player: Player) => void }) {
  const optionCells = options.flatMap((action) => action.type === 'tackle' ? [getPlayer(state, action.targetId)?.pos].filter(Boolean) as Position[] : 'to' in action ? [action.to] : [action.target])
  return <div className="pitch" role="grid" aria-label="Cancha de AFEDREZ">{Array.from({ length: BOARD_HEIGHT }, (_, y) => Array.from({ length: BOARD_WIDTH }, (_, x) => { const pos = { x, y }; const player = getPlayerAt(state, pos); const highlighted = optionCells.some((candidate) => samePosition(candidate, pos)); const isBall = samePosition(state.ball, pos); const selected = player?.id === selectedId; return <button key={positionKey(pos)} className={`cell ${y % 2 ? 'stripe' : ''} ${isGoalCell(pos) ? 'goal-cell' : ''} ${highlighted ? 'highlighted' : ''} ${selected ? 'selected' : ''} ${isBall ? 'has-ball' : ''}`} onClick={() => { onCellClick(pos); if (player && !highlighted) onSelectPlayer(player) }} role="gridcell" aria-label={`${String.fromCharCode(65 + x)}${BOARD_HEIGHT - y}${player ? `, ${player.name}` : ''}`}>{isGoalCell(pos) && <span className="goal-line" />}{player && <PlayerPiece player={player} selected={selected} />}{isBall && <span className="ball">✦</span>}{highlighted && !player && <span className="target-dot" />}</button> }))}</div>
}

function PlayerPiece({ player, selected }: { player: Player; selected: boolean }) { return <span className={`player-piece ${player.team} role-${player.role} ${selected ? 'is-selected' : ''}`}><span className="jersey-pattern" /><strong>{ROLE_SHORT[player.role]}</strong><small>{player.name.replace('El ', '')}</small></span> }
function PlayerBadge({ player }: { player: Player }) { return <span className={`player-badge ${player.team}`}><span>{ROLE_SHORT[player.role]}</span></span> }

function GameOver({ state, winnerLabel, onReset, onExit }: { state: GameState; winnerLabel: string; onReset: () => void; onExit: () => void }) { const share = () => copyText(`AFEDREZ: ${winnerLabel}. Resultado ${state.scores.azul} a ${state.scores.rojo}.`); return <div className="game-over"><div className="game-over-card"><span className="eyebrow">FINAL DEL PARTIDO</span><div className="final-score"><b>{state.scores.azul}</b><span>—</span><b>{state.scores.rojo}</b></div><h2>{winnerLabel}</h2><p>Se terminó el potrero. ¿Sale la revancha?</p><div className="final-actions"><button className="primary-button" onClick={onReset}>Revancha <span>↻</span></button><button className="secondary-button" onClick={share}>Compartir resultado</button><button className="text-button" onClick={onExit}>Volver al menú</button></div></div></div> }

function HowTo({ onClose }: { onClose: () => void }) { return <div className="modal-backdrop" onClick={onClose}><div className="howto-modal" onClick={(event) => event.stopPropagation()}><button className="modal-close" onClick={onClose}>×</button><span className="eyebrow">TRES IDEAS Y A JUGAR</span><h2>Leé la cancha.</h2><div className="howto-steps"><div><b>01</b><strong>Mové</strong><span>Cada rol tiene una geometría distinta. Con pelota, la conducción es de una casilla.</span></div><div><b>02</b><strong>Pasá</strong><span>Hasta tres casillas en línea o diagonal. Si un rival cruza la ruta, anticipa.</span></div><div><b>03</b><strong>Gambeteá</strong><span>Con una marca cerca, buscá una salida en L sin doble cobertura.</span></div><div><b>04</b><strong>Definí</strong><span>Atacá la zona final y rematá a un hueco del arco. El arquero bloquea lo que tiene cerca.</span></div></div><p className="howto-note">La presión necesita estar cerca y tener apoyo. No hay dados: la posición explica todo.</p><button className="primary-button" onClick={onClose}>Entendido, a jugar <span>→</span></button></div></div> }
function actionIcon(type: Action['type']): string { return type === 'move' ? '↗' : type === 'dribble' ? '◇' : type === 'pass' ? '⌁' : type === 'tackle' ? '⊕' : '◉' }
function actionLabel(action: Action): string { return action.type === 'move' ? 'Conducir / mover' : action.type === 'dribble' ? 'Gambetear' : action.type === 'pass' ? 'Dar pase' : action.type === 'tackle' ? 'Presionar' : 'Rematar' }
function actionDestination(action: Action): string { if (action.type === 'tackle') return 'Recuperación al lado de la pelota'; const target = action.type === 'shoot' ? action.target : action.to; return `Hacia ${String.fromCharCode(65 + target.x)}${BOARD_HEIGHT - target.y}` }
function getPlayer(state: GameState, id: string): Player | undefined { return state.players.find((player) => player.id === id) }
function positionKey(pos: Position): string { return `${pos.x}-${pos.y}` }
async function copyText(value: string) { if (!value) return; try { await navigator.clipboard.writeText(value) } catch { /* El enlace sigue visible para copiar manualmente. */ } }
function AppRoot() { return <App /> }
export default AppRoot
