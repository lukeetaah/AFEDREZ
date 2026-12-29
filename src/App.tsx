import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { HalftimeModal } from './components/HalftimeModal'
import { PenaltyModal } from './components/PenaltyModal'
import { PlazaScreen } from './components/PlazaScreen'
import { getCoachRecommendation, playAiTurn, type CoachRecommendation } from './game/ai'
import {
  applyAction,
  createInitialState,
  evaluateShot,
  getActionOptions,
  getBallCarrier,
  getPlayerAt,
  getPlayerSituation,
  isGoalCell,
  isInAttackZone,
  isInBox,
  legalShotTargets,
  previewAction,
  resumeSecondHalf,
  type ActionPreview,
} from './game/engine'
import { createGuestSession, createHostSession, type OnlineMessage, type OnlineSession } from './game/online'
import { resolvePenaltyKick } from './game/penalties'
import { DEFAULT_AZUL_SQUAD, DEFAULT_ROJO_SQUAD, getProfile, pickAiSquad } from './game/roster'
import { createTutorialState, TUTORIAL_STEPS } from './game/tutorial'
import {
  BOARD_HEIGHT,
  BOARD_WIDTH,
  ROLE_LABEL,
  ROLE_SHORT,
  type Action,
  type ActionOption,
  type AiDifficulty,
  type GameMode,
  type GameState,
  type NarrativeEntry,
  type PenaltyKeeperChoice,
  type PenaltyKickChoice,
  type Player,
  type PlayerProfile,
  type Position,
  type Team,
  samePosition,
} from './game/types'
import './styles.css'

type Screen = 'menu' | 'plaza' | 'online-lobby' | 'game'

const BASE_URL = `${window.location.origin}${import.meta.env.BASE_URL}`

const DIFFICULTY_INFO: Record<AiDifficulty, { label: string; desc: string }> = {
  principiante: { label: 'Principiante', desc: 'Acompaña y te explica jugadas.' },
  normal: { label: 'Normal', desc: 'Busca el área, pasa y defiende.' },
  desafiante: { label: 'Desafiante', desc: 'Anticipa jugadas y cierra espacios.' },
}

function App() {
  const [screen, setScreen] = useState<Screen>('menu')
  const [mode, setMode] = useState<GameMode>('local')
  const [difficulty, setDifficulty] = useState<AiDifficulty>('normal')
  const [tutorialActive, setTutorialActive] = useState(false)
  const [tutorialStep, setTutorialStep] = useState(0)
  const [state, setState] = useState<GameState>(createInitialState)
  const [selectedId, setSelectedId] = useState<string>()
  const [pendingOptions, setPendingOptions] = useState<ActionOption[]>([])
  const [onlineStatus, setOnlineStatus] = useState('Preparando la conexión…')
  const [inviteLink, setInviteLink] = useState('')
  const [showHowTo, setShowHowTo] = useState(false)
  const [coachEnabled, setCoachEnabled] = useState(true)
  const [hoveredAction, setHoveredAction] = useState<Action | undefined>(undefined)
  const [draftSquad, setDraftSquad] = useState<string[]>(DEFAULT_AZUL_SQUAD)
  const [goalBanner, setGoalBanner] = useState<{ team: Team; text: string } | undefined>(undefined)
  const sessionRef = useRef<OnlineSession | undefined>(undefined)
  const stateRef = useRef(state)
  const guestMode = mode === 'online' && new URLSearchParams(window.location.search).has('match')
  const localTeam: Team = mode === 'online' && guestMode ? 'rojo' : 'azul'

  useEffect(() => {
    stateRef.current = state
  }, [state])

  useEffect(() => {
    if (state.lastPlay?.outcome === 'goal') {
      setGoalBanner({ team: state.lastPlay.team, text: state.lastEvent })
      const timer = window.setTimeout(() => setGoalBanner(undefined), 2400)
      return () => window.clearTimeout(timer)
    }
  }, [state.actionCount, state.lastPlay, state.lastEvent])

  const sendOnlineState = useCallback((next: GameState) => {
    const connection = sessionRef.current?.connection
    if (connection?.open) connection.send({ type: 'state', state: next })
  }, [])

  const handleOnlineMessage = useCallback(
    (message: OnlineMessage) => {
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
    },
    [sendOnlineState],
  )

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
    if (
      screen !== 'game' ||
      mode !== 'ia' ||
      tutorialActive ||
      state.status !== 'playing' ||
      state.phase === 'halftime' ||
      state.phase === 'penalties' ||
      state.turn !== 'rojo'
    ) {
      return
    }
    const timer = window.setTimeout(() => setState((current) => playAiTurn(current, 'rojo', difficulty)), 460)
    return () => window.clearTimeout(timer)
  }, [difficulty, mode, screen, state, tutorialActive])

  const openPlaza = (nextMode: GameMode, nextDifficulty?: AiDifficulty) => {
    closeSession()
    setTutorialActive(false)
    setTutorialStep(0)
    setGoalBanner(undefined)
    if (nextDifficulty) {
      setDifficulty(nextDifficulty)
      setCoachEnabled(nextDifficulty !== 'desafiante')
    }
    setMode(nextMode)
    setScreen('plaza')
  }

  const startGame = (nextMode: GameMode, nextDifficulty?: AiDifficulty, customAzulSquad?: string[]) => {
    closeSession()
    setTutorialActive(false)
    setTutorialStep(0)
    setGoalBanner(undefined)
    const activeDiff = nextDifficulty ?? difficulty
    if (nextDifficulty) {
      setDifficulty(nextDifficulty)
      setCoachEnabled(nextDifficulty !== 'desafiante')
    }
    setMode(nextMode)
    const azulSquad = customAzulSquad ?? draftSquad
    const rojoSquad = nextMode === 'ia' ? pickAiSquad(activeDiff) : DEFAULT_ROJO_SQUAD
    setState(createInitialState({ azulSquad, rojoSquad }))
    setSelectedId(undefined)
    setPendingOptions([])
    setHoveredAction(undefined)
    setScreen('game')
  }

  const toggleDraftPlayer = (profile: PlayerProfile) => {
    setDraftSquad((prev) => {
      if (profile.role === 'arquero') {
        const withoutKeeper = prev.filter((id) => getProfile(id)?.role !== 'arquero')
        return [profile.id, ...withoutKeeper]
      }
      if (prev.includes(profile.id)) {
        return prev.filter((id) => id !== profile.id)
      }
      const fieldCount = prev.filter((id) => getProfile(id)?.role !== 'arquero').length
      if (fieldCount >= 6) return prev
      return [...prev, profile.id]
    })
  }

  const startTutorial = () => {
    closeSession()
    setMode('ia')
    setTutorialActive(true)
    setTutorialStep(0)
    setGoalBanner(undefined)
    const tutState = createTutorialState()
    setState(tutState)
    setSelectedId('azul-enganche-5')
    setPendingOptions([])
    setScreen('game')
  }

  const startOnlineHost = () => {
    closeSession()
    setTutorialActive(false)
    const initial = createInitialState()
    setMode('online')
    setState(initial)
    setScreen('online-lobby')
    setOnlineStatus('Creando una sala segura…')
    const session = createHostSession(
      () => stateRef.current,
      (id) => {
        setInviteLink(`${BASE_URL}?match=${encodeURIComponent(id)}`)
        setOnlineStatus('Sala lista. Compartí el enlace y esperá a tu rival.')
      },
      handleOnlineMessage,
      setOnlineStatus,
    )
    sessionRef.current = session
  }

  const enterOnlineGame = () => {
    setScreen('game')
    setState((current) => current)
  }

  const chooseAction = (action: Action) => {
    if (tutorialActive) {
      const currentStep = TUTORIAL_STEPS[tutorialStep]
      const next = applyAction(state, action)
      if (action.type === 'shoot' && next.scores.azul > state.scores.azul) {
        setState(next)
        setTutorialStep(TUTORIAL_STEPS.length)
        setSelectedId(undefined)
        setPendingOptions([])
        return
      }
      if (currentStep && action.type === currentStep.expectedType) {
        // Keep turn on azul during guided tutorial so user executes the 3-step combo smoothly
        const guidedNext: GameState = {
          ...next,
          turn: 'azul',
          possession: 'azul',
        }
        setState(guidedNext)
        const nextStepIdx = Math.min(tutorialStep + 1, TUTORIAL_STEPS.length - 1)
        setTutorialStep(nextStepIdx)
        const carrier = getBallCarrier(guidedNext)
        setSelectedId(carrier?.id)
        setPendingOptions([])
        return
      }
      setState({ ...state, lastEvent: `En este paso: ${currentStep?.instruction ?? 'seguí la guía.'}` })
      return
    }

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
    setHoveredAction(undefined)
  }

  const selectPlayer = (player: Player) => {
    if (
      state.status !== 'playing' ||
      player.team !== state.turn ||
      (mode !== 'local' && player.team !== localTeam) ||
      (mode === 'ia' && state.turn === 'rojo')
    ) {
      return
    }
    setSelectedId(player.id)
    setPendingOptions([])
  }

  const handleCellClick = (pos: Position) => {
    const selected = selectedId && state.players.find((player) => player.id === selectedId)
    if (selected && selected.team === state.turn) {
      const matching = getActionOptions(state, selected.id).filter((option) => {
        const action = option.action
        if (action.type === 'tackle') {
          const targetPos = getPlayer(state, action.targetId)?.pos
          return Boolean(targetPos && samePosition(targetPos, pos))
        }
        return 'to' in action ? samePosition(action.to, pos) : samePosition(action.target, pos)
      })
      if (matching.length === 1) return chooseAction(matching[0].action)
      if (matching.length > 1) return setPendingOptions(matching)
    }
    const player = getPlayerAt(state, pos)
    if (player) selectPlayer(player)
  }

  const resetGame = () => {
    setGoalBanner(undefined)
    if (tutorialActive) {
      setTutorialStep(0)
      setState(createTutorialState())
      setSelectedId('azul-enganche-5')
      setPendingOptions([])
      return
    }
    const fresh = createInitialState()
    if (mode === 'online' && !sessionRef.current?.isHost) return
    setState(fresh)
    setSelectedId(undefined)
    setPendingOptions([])
    if (mode === 'online') sendOnlineState(fresh)
  }

  if (screen === 'menu') {
    return (
      <Menu
        difficulty={difficulty}
        onChangeDifficulty={setDifficulty}
        onStart={(m) => openPlaza(m, difficulty)}
        onStartTutorial={startTutorial}
        onInvite={startOnlineHost}
        onHowTo={() => setShowHowTo(true)}
        showHowTo={showHowTo}
        closeHowTo={() => setShowHowTo(false)}
      />
    )
  }
  if (screen === 'plaza') {
    return (
      <PlazaScreen
        mode={mode}
        difficulty={difficulty}
        selectedIds={draftSquad}
        onTogglePlayer={toggleDraftPlayer}
        onApplyPreset={setDraftSquad}
        onConfirm={() => startGame(mode, difficulty, draftSquad)}
        onBack={() => setScreen('menu')}
      />
    )
  }
  if (screen === 'online-lobby') {
    return (
      <OnlineLobby
        link={inviteLink}
        status={onlineStatus}
        connected={Boolean(sessionRef.current?.connection?.open)}
        onCopy={() => copyText(inviteLink)}
        onEnter={enterOnlineGame}
        onBack={() => {
          closeSession()
          setScreen('menu')
        }}
      />
    )
  }

  const winnerLabel =
    state.winner === 'draw'
      ? 'Empate con olor a clásico'
      : state.winner
        ? `${state.winner === 'azul' ? 'Barrio Sur' : 'Barrio Norte'} se queda con el partido`
        : ''

  return (
    <>
      <GameScreen
        state={state}
        mode={mode}
        difficulty={difficulty}
        tutorialActive={tutorialActive}
        tutorialStep={tutorialStep}
        localTeam={localTeam}
        selectedId={selectedId}
        pendingOptions={pendingOptions}
        winnerLabel={winnerLabel}
        onlineStatus={onlineStatus}
        goalBanner={goalBanner}
        coachEnabled={coachEnabled}
        hoveredAction={hoveredAction}
        onToggleCoach={() => setCoachEnabled((v) => !v)}
        onHoverAction={setHoveredAction}
        onDismissGoalBanner={() => setGoalBanner(undefined)}
        onCellClick={handleCellClick}
        onSelectPlayer={selectPlayer}
        onChooseAction={chooseAction}
        onReset={resetGame}
        onFinishTutorial={() => startGame('ia', difficulty)}
        onExit={() => {
          closeSession()
          setTutorialActive(false)
          setScreen('menu')
          window.history.replaceState({}, '', BASE_URL)
        }}
        onClearSelection={() => {
          setSelectedId(undefined)
          setPendingOptions([])
        }}
        onHowTo={() => setShowHowTo(true)}
      />
      {showHowTo && <HowTo onClose={() => setShowHowTo(false)} onStartTutorial={() => { setShowHowTo(false); startTutorial() }} />}
      {state.phase === 'halftime' && !tutorialActive && (
        <HalftimeModal state={state} onContinue={() => setState((current) => resumeSecondHalf(current))} />
      )}
      {state.phase === 'penalties' && state.penalties && !tutorialActive && (
        <PenaltyModal
          state={state}
          mode={mode}
          difficulty={difficulty}
          localTeam={localTeam}
          onResolveKick={(kick: PenaltyKickChoice, keeper: PenaltyKeeperChoice) =>
            setState((current) => resolvePenaltyKick(current, kick, keeper))
          }
        />
      )}
    </>
  )
}

function Menu({
  difficulty,
  onChangeDifficulty,
  onStart,
  onStartTutorial,
  onInvite,
  onHowTo,
  showHowTo,
  closeHowTo,
}: {
  difficulty: AiDifficulty
  onChangeDifficulty: (d: AiDifficulty) => void
  onStart: (mode: GameMode) => void
  onStartTutorial: () => void
  onInvite: () => void
  onHowTo: () => void
  showHowTo: boolean
  closeHowTo: () => void
}) {
  return (
    <main className="menu-shell">
      <div className="menu-hero">
        <div className="brand-mark">
          <span>AF</span>
          <span>EDREZ</span>
        </div>
        <p className="eyebrow">POTRERO 7 · ESTRATEGIA POR TURNOS</p>
        <h1>
          El fútbol se juega
          <br />
          <em>casillero por casillero.</em>
        </h1>
        <p className="hero-copy">
          Abrí la cancha, encontrá el pase y metete al área para definir al palo libre. Fútbol argentino y lectura táctica, sin dados ni azar.
        </p>
        <div className="hero-actions">
          <button className="primary-button" onClick={onStartTutorial}>
            Entrenar el Gol (1 min) <span>→</span>
          </button>
          <button className="secondary-button" onClick={onHowTo}>
            Reglas rápidas
          </button>
        </div>
      </div>
      <section className="mode-grid" aria-label="Elegir modo de juego">
        <div className="mode-card sun">
          <div className="mode-card-top">
            <span className="card-icon">01</span>
            <div className="difficulty-pills" role="group" aria-label="Dificultad de la IA">
              {(['principiante', 'normal', 'desafiante'] as AiDifficulty[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  className={`diff-pill ${difficulty === d ? 'active' : ''}`}
                  onClick={() => onChangeDifficulty(d)}
                >
                  {DIFFICULTY_INFO[d].label}
                </button>
              ))}
            </div>
          </div>
          <span className="mode-card-body">
            <strong>Contra la IA ({DIFFICULTY_INFO[difficulty].label})</strong>
            <small>{DIFFICULTY_INFO[difficulty].desc}</small>
          </span>
          <button type="button" className="card-play-btn" onClick={() => onStart('ia')}>
            Jugar partido <span>→</span>
          </button>
        </div>
        <button className="mode-card sky" onClick={() => onStart('local')}>
          <span className="card-icon">02</span>
          <span>
            <strong>Dos jugadores</strong>
            <small>Turnos alternados en el mismo dispositivo. Ideal para una revancha rápida.</small>
          </span>
          <span className="card-arrow">→</span>
        </button>
        <button className="mode-card brick" onClick={onInvite}>
          <span className="card-icon">03</span>
          <span>
            <strong>Invitar a un amigo</strong>
            <small>Creá una sala y compartí un enlace. Cada uno juega desde su navegador.</small>
          </span>
          <span className="card-arrow">→</span>
        </button>
      </section>
      <div className="menu-footer">
        <button className="text-button" onClick={onHowTo}>
          ¿Cómo se juega?
        </button>
        <span>sin registro · partidas cortas · 100% táctico</span>
      </div>
      {showHowTo && (
        <HowTo
          onClose={closeHowTo}
          onStartTutorial={() => {
            closeHowTo()
            onStartTutorial()
          }}
        />
      )}
    </main>
  )
}

function OnlineLobby({
  link,
  status,
  connected,
  onCopy,
  onEnter,
  onBack,
}: {
  link: string
  status: string
  connected: boolean
  onCopy: () => void
  onEnter: () => void
  onBack: () => void
}) {
  return (
    <main className="lobby-shell">
      <button className="back-button" onClick={onBack}>
        ← Volver al menú
      </button>
      <div className="lobby-card">
        <div className="brand-mark small">
          <span>AF</span>
          <span>EDREZ</span>
        </div>
        <p className="eyebrow">PARTIDA ONLINE</p>
        <h1>Armá el potrero</h1>
        <p className="lobby-status">
          <span className={`status-dot ${connected ? 'live' : ''}`} />
          {status}
        </p>
        {link && (
          <div className="share-box">
            <input readOnly value={link} aria-label="Enlace de invitación" />
            <button onClick={onCopy}>{connected ? 'Copiar enlace' : 'Copiar'}</button>
          </div>
        )}
        {connected && (
          <button className="primary-button" onClick={onEnter}>
            Entrar a la cancha <span>→</span>
          </button>
        )}
        <p className="muted">Tu rival no necesita cuenta ni instalar nada. El anfitrión juega con las camisetas azules.</p>
      </div>
    </main>
  )
}

function GameScreen({
  state,
  mode,
  difficulty,
  tutorialActive,
  tutorialStep,
  localTeam,
  selectedId,
  pendingOptions,
  winnerLabel,
  onlineStatus,
  goalBanner,
  coachEnabled,
  hoveredAction,
  onToggleCoach,
  onHoverAction,
  onDismissGoalBanner,
  onCellClick,
  onSelectPlayer,
  onChooseAction,
  onReset,
  onFinishTutorial,
  onExit,
  onClearSelection,
  onHowTo,
}: {
  state: GameState
  mode: GameMode
  difficulty: AiDifficulty
  tutorialActive: boolean
  tutorialStep: number
  localTeam: Team
  selectedId?: string
  pendingOptions: ActionOption[]
  winnerLabel: string
  onlineStatus: string
  goalBanner?: { team: Team; text: string }
  coachEnabled: boolean
  hoveredAction?: Action
  onToggleCoach: () => void
  onHoverAction: (action: Action | undefined) => void
  onDismissGoalBanner: () => void
  onCellClick: (pos: Position) => void
  onSelectPlayer: (player: Player) => void
  onChooseAction: (action: Action) => void
  onReset: () => void
  onFinishTutorial: () => void
  onExit: () => void
  onClearSelection: () => void
  onHowTo: () => void
}) {
  const isMyTurn = (mode === 'local' || state.turn === localTeam) && state.status === 'playing'
  const selected = selectedId ? state.players.find((player) => player.id === selectedId) : undefined
  const options = selected ? getActionOptions(state, selected.id) : []
  const carrier = getBallCarrier(state)
  const myTeamGoalChance =
    isMyTurn &&
    carrier &&
    carrier.team === state.turn &&
    legalShotTargets(state, carrier).some((t) => evaluateShot(state, carrier, t).outcome === 'goal')

  const situationText = selected
    ? getPlayerSituation(state, selected.id)
    : myTeamGoalChance
      ? `¡${carrier.name} tiene el arco abierto! Seleccionalo para rematar de GOL.`
      : isMyTurn
        ? 'Seleccioná un jugador de tu equipo para ver sus movimientos, pases o remates.'
        : mode === 'online'
          ? onlineStatus
          : 'Esperá el movimiento rival.'

  const turnLabel =
    state.status === 'finished'
      ? winnerLabel
      : tutorialActive
        ? 'Práctica de Gol'
        : isMyTurn
          ? mode === 'local'
            ? `Turno ${state.turn === 'azul' ? 'Barrio Sur' : 'Barrio Norte'}`
            : 'Tu turno'
          : mode === 'ia' && state.turn === 'rojo'
            ? `IA (${DIFFICULTY_INFO[difficulty].label}) pensando…`
            : `Juega ${state.turn === 'azul' ? 'Barrio Sur' : 'Barrio Norte'}`

  const clockLabel =
    state.phase === 'halftime'
      ? "ENTRETIEMPO · 45'"
      : state.phase === 'penalties'
        ? 'PENALES'
        : state.half === 1
          ? `1.º TIEMPO · ${state.minute}'`
          : `2.º TIEMPO · ${state.minute}'`
  const narrativeList: NarrativeEntry[] =
    state.narrative && state.narrative.length
      ? state.narrative
      : state.history.map((text, idx) => ({ turn: Math.max(1, state.history.length - idx), kind: 'match' as const, text }))

  const activeTutorial = tutorialActive && tutorialStep < TUTORIAL_STEPS.length ? TUTORIAL_STEPS[tutorialStep] : undefined
  const tutorialDone = tutorialActive && tutorialStep >= TUTORIAL_STEPS.length

  const coachRec: CoachRecommendation | undefined = useMemo(() => {
    if (!coachEnabled || tutorialActive || !isMyTurn) return undefined
    return getCoachRecommendation(state, state.turn)
  }, [coachEnabled, isMyTurn, state, tutorialActive])

  const activePreview: ActionPreview | undefined = useMemo(() => {
    if (!hoveredAction || !isMyTurn) return undefined
    return previewAction(state, hoveredAction)
  }, [hoveredAction, isMyTurn, state])

  const attackStage = !carrier || carrier.team !== (mode === 'local' ? state.turn : localTeam)
    ? 0
    : myTeamGoalChance
      ? 3
      : isInBox(carrier.team, carrier.pos)
        ? 3
        : isInAttackZone(carrier.team, carrier.pos)
          ? 2
          : 1

  return (
    <main className="game-shell">
      <header className="game-header">
        <button className="back-button" onClick={onExit}>
          ← Menú
        </button>
        <div className="game-title">
          <span className="eyebrow">
            {tutorialActive ? 'ENTRENAMIENTO INTERACTIVO' : mode === 'ia' ? `VS IA · ${DIFFICULTY_INFO[difficulty].label.toUpperCase()}` : 'POTRERO 7'}
          </span>
          <strong>AFEDREZ</strong>
        </div>
        <div className="header-actions">
          {!tutorialActive && (
            <button
              className={`coach-toggle ${coachEnabled ? 'active' : ''}`}
              onClick={onToggleCoach}
              title="Activar o desactivar sugerencias en vivo"
            >
              💡 Guía {coachEnabled ? 'ON' : 'OFF'}
            </button>
          )}
          <button className="icon-button" onClick={onHowTo} aria-label="Cómo jugar">
            ?
          </button>
          <button className="icon-button" onClick={onReset} aria-label="Reiniciar">
            ↻
          </button>
        </div>
      </header>

      <section className="scoreboard">
        <Score team="azul" score={state.scores.azul} active={state.turn === 'azul'} subtitle="Tu equipo · Ataca ↑" />
        <div className="score-center">
          <span className={`turn-pill ${state.status === 'finished' ? 'finished' : isMyTurn ? 'mine' : ''}`}>{turnLabel}</span>
          <span className={`action-count ${state.minute >= 80 && state.phase === 'second_half' ? 'urgent-clock' : ''}`}>
            {clockLabel} · A 3 goles
          </span>
        </div>
        <Score team="rojo" score={state.scores.rojo} active={state.turn === 'rojo'} subtitle="Rival · Ataca ↓" />
      </section>

      {activeTutorial && (
        <div className="tutorial-banner" role="status">
          <div>
            <strong>{activeTutorial.title}</strong>
            <p>{activeTutorial.instruction}</p>
            <small>{activeTutorial.hint}</small>
          </div>
          <span className="tutorial-progress">Paso {activeTutorial.step} / 3</span>
        </div>
      )}

      {tutorialDone && (
        <div className="tutorial-banner done" role="status">
          <div>
            <strong>¡GOLAZO! Ya sabés definir en AFEDREZ</strong>
            <p>Entraste al área y elegiste el palo libre donde el arquero no llega. Ahora probalo en un partido real.</p>
          </div>
          <button className="primary-button" onClick={onFinishTutorial}>
            Jugar contra la IA <span>→</span>
          </button>
        </div>
      )}

      <div className={`match-status ${myTeamGoalChance ? 'goal-alert' : ''}`} aria-live="polite">
        {state.lastEvent}
        {state.teamShifts && state.teamShifts.length > 0 && (
          <span className="shifts-inline">
            {' '}· 👥 {state.teamShifts.map((s) => `${s.playerName} (${s.reason.toLowerCase()})`).join(', ')}
          </span>
        )}
      </div>

      {!tutorialActive && (
        <div className="attack-progress" aria-label="Progreso hacia el gol">
          <span className={attackStage >= 1 ? 'done' : attackStage === 0 ? 'current' : ''}>1. Recuperar</span>
          <span className={attackStage >= 2 ? 'done' : attackStage === 1 ? 'current' : ''}>2. Zona de ataque</span>
          <span className={attackStage >= 3 ? 'done' : attackStage === 2 ? 'current' : ''}>3. Entrar al área</span>
          <span className={myTeamGoalChance ? 'current hot' : ''}>4. ¡Rematar de GOL!</span>
        </div>
      )}

      {coachRec && (
        <div className="coach-bar" role="region" aria-label="Entrenador en vivo">
          <div className="coach-text">
            <strong>💡 {coachRec.headline}</strong>
            <span>{coachRec.reason}</span>
          </div>
          <div className="coach-actions">
            <button
              type="button"
              className="coach-btn secondary"
              onClick={() => {
                const p = getPlayer(state, coachRec.action.playerId)
                if (p) onSelectPlayer(p)
              }}
            >
              Ver jugada
            </button>
            <button
              type="button"
              className="coach-btn primary"
              onClick={() => onChooseAction(coachRec.action)}
            >
              Hacerla →
            </button>
          </div>
        </div>
      )}

      <div className="game-layout">
        <section className="pitch-wrap">
          <div className="goal-banner-bar top">
            <span>↓ ARCO RIVAL · BARRIO NORTE (D7–F7)</span>
          </div>
          <div className="pitch-frame">
            <Pitch
              state={state}
              selectedId={selectedId}
              options={options}
              coachRec={coachRec}
              preview={activePreview}
              onHoverAction={onHoverAction}
              onCellClick={onCellClick}
              onSelectPlayer={onSelectPlayer}
            />
            {goalBanner && (
              <button type="button" className={`goal-overlay ${goalBanner.team}`} onClick={onDismissGoalBanner}>
                <span className="goal-kicker">¡GOOOOL!</span>
                <strong>{goalBanner.text}</strong>
                <small>Tocá para continuar</small>
              </button>
            )}
          </div>
          <div className="goal-banner-bar bottom">
            <span>↑ TU ARCO · BARRIO SUR (D1–F1)</span>
          </div>
          {activePreview ? (
            <div className={`preview-bar ${activePreview.opensGoalChance ? 'hot' : activePreview.rivalCanTackle ? 'warn' : 'safe'}`}>
              <span>
                {activePreview.opensGoalChance
                  ? '🔥 ¡Abre chance de GOL!'
                  : activePreview.rivalCanTackle
                    ? '⚠️ Ojo: el rival puede presionar ahí si no acercás apoyo'
                    : '✅ Jugada segura (sin presión inmediata)'}
              </span>
              {activePreview.teamShifts.length > 0 && (
                <span>
                  👥 Acompaña: {activePreview.teamShifts.map((s) => `${s.playerName} (${s.reason.toLowerCase()})`).join(' · ')}
                </span>
              )}
            </div>
          ) : (
            <div className={`pitch-tip ${myTeamGoalChance ? 'hot' : ''}`}>
              <span className="ball-mini" />
              <span>{carrier ? `${carrier.name} (${carrier.team === 'azul' ? 'Sur' : 'Norte'})` : 'Pelota suelta'}</span>
              <span className="tip-divider">·</span>
              <span>{situationText}</span>
            </div>
          )}
          <div className="pitch-legend" aria-label="Referencias del tablero">
            <span><i className="leg-dot move" /> Mover / Conducir</span>
            <span><i className="leg-dot pass" /> Pase limpio</span>
            <span><i className="leg-dot dribble" /> Gambeta</span>
            <span><i className="leg-dot tackle" /> Presión</span>
            <span><i className="leg-dot goal" /> ¡GOL!</span>
          </div>
        </section>

        <aside className="side-panel">
          <div className="panel-section">
            <div className="section-kicker">JUGADOR SELECCIONADO</div>
            {selected ? (
              <>
                <div className="selected-player">
                  <PlayerBadge player={selected} />
                  <div>
                    <strong>{selected.name}</strong>
                    <span>{ROLE_LABEL[selected.role]} · Aire {selected.stamina}%</span>
                  </div>
                  <button className="clear-button" onClick={onClearSelection} aria-label="Limpiar selección">
                    ×
                  </button>
                </div>
                <div className="selected-meta">
                  <div className="stamina-bar-lg">
                    <div
                      className={`stamina-fill ${selected.stamina <= 25 ? 'low' : selected.stamina <= 55 ? 'mid' : ''}`}
                      style={{ width: `${selected.stamina}%` }}
                    />
                  </div>
                  {selected.profileId && getProfile(selected.profileId) && (
                    <p className="selected-bio">“{getProfile(selected.profileId)!.bio}”</p>
                  )}
                  <div className="selected-pills">
                    <span>VEL {selected.stats.velocidad}</span>
                    <span>PAS {selected.stats.pase}</span>
                    <span>GAM {selected.stats.gambeta}</span>
                    <span>FZA {selected.stats.fuerza}</span>
                    <span>POT {selected.stats.potencia}</span>
                  </div>
                </div>
              </>
            ) : (
              <p className="empty-selection">Seleccioná un jugador de tu equipo para ver sus opciones en la cancha.</p>
            )}
          </div>

          {selected && (
            <div className="panel-section action-section">
              <div className="section-kicker">ACCIONES DISPONIBLES</div>
              {options.length ? (
                <div className="action-list">
                  {options.map((option, index) => {
                    const isGoalShot = option.meta?.outcome === 'goal'
                    const isRisky = option.meta?.intercepted || option.meta?.outcome === 'saved'
                    return (
                      <button
                        className={`action-button ${isGoalShot ? 'is-goal' : ''} ${isRisky ? 'is-risky' : ''}`}
                        key={`${option.action.type}-${index}`}
                        onMouseEnter={() => onHoverAction(option.action)}
                        onMouseLeave={() => onHoverAction(undefined)}
                        onClick={() => onChooseAction(option.action)}
                      >
                        <span className={`action-icon ${option.action.type} ${isGoalShot ? 'goal' : ''}`}>
                          {actionIcon(option.action.type)}
                        </span>
                        <span>
                          <strong>{option.label}</strong>
                          <small>{option.hint ? `${actionDestination(option.action)} · ${option.hint}` : actionDestination(option.action)}</small>
                          {option.meta?.reward && (
                            <span className={`reward-pill ${option.meta.risk ?? 'safe'}`}>{option.meta.reward}</span>
                          )}
                        </span>
                        <span className="arrow">→</span>
                      </button>
                    )
                  })}
                </div>
              ) : (
                <p className="empty-selection">No hay acciones legales desde ahí.</p>
              )}
            </div>
          )}

          {pendingOptions.length > 1 && (
            <div className="choice-box">
              <strong>Elegí cómo usar esa casilla</strong>
              {pendingOptions.map((option, index) => (
                <button key={index} onClick={() => onChooseAction(option.action)}>
                  {option.label} {option.hint ? `(${option.hint})` : ''}
                </button>
              ))}
            </div>
          )}

          <div className="panel-section history-section">
            <div className="section-kicker">RELATO DEL PARTIDO</div>
            {narrativeList.length ? (
              <ol className="narrative-list">
                {narrativeList.slice(0, 8).map((entry, index) => (
                  <li key={`${entry.turn}-${entry.kind}-${index}`} className={`nar-${entry.kind} ${entry.highlight ? 'highlight' : ''}`}>
                    <span className="nar-turn">{String(entry.turn).padStart(2, '0')}</span>
                    <div className="nar-body">
                      <span className={`nar-tag ${entry.kind}`}>
                        {entry.kind === 'match' ? 'PARTIDO' : entry.kind === 'tactic' ? 'LECTURA' : 'IA / GUÍA'}
                      </span>
                      <p>{entry.text}</p>
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="empty-selection">El partido está por empezar.</p>
            )}
          </div>

          <div className="rules-note">
            <strong>Cómo hacer gol</strong>
            <span>Entrá al área rival (últimas 2 filas) con pase, conducción o gambeta y rematá a un palo donde no esté el arquero.</span>
          </div>
        </aside>
      </div>

      {state.status === 'finished' && !tutorialActive && (
        <GameOver state={state} winnerLabel={winnerLabel} onReset={onReset} onExit={onExit} />
      )}
      {mode === 'online' && (
        <div className="online-footnote">
          <span className="status-dot live" /> {onlineStatus}
        </div>
      )}
    </main>
  )
}

function Score({ team, score, active, subtitle }: { team: Team; score: number; active: boolean; subtitle: string }) {
  return (
    <div className={`score-team ${team} ${active ? 'active' : ''}`}>
      <span className="team-swatch" />
      <div>
        <strong>{team === 'azul' ? 'Barrio Sur' : 'Barrio Norte'}</strong>
        <small>{subtitle}</small>
      </div>
      <b>{score}</b>
    </div>
  )
}

function Pitch({
  state,
  selectedId,
  options,
  coachRec,
  preview,
  onHoverAction,
  onCellClick,
  onSelectPlayer,
}: {
  state: GameState
  selectedId?: string
  options: ActionOption[]
  coachRec?: CoachRecommendation
  preview?: ActionPreview
  onHoverAction: (action: Action | undefined) => void
  onCellClick: (pos: Position) => void
  onSelectPlayer: (player: Player) => void
}) {
  const getOptionForCell = (pos: Position): ActionOption | undefined => {
    const matches = options.filter((opt) => {
      const a = opt.action
      if (a.type === 'tackle') {
        const target = getPlayer(state, a.targetId)
        return Boolean(target && samePosition(target.pos, pos))
      }
      return 'to' in a ? samePosition(a.to, pos) : samePosition(a.target, pos)
    })
    if (!matches.length) return undefined
    // Prefer shoot-goal if multiple
    return matches.find((m) => m.meta?.outcome === 'goal') ?? matches[0]
  }

  const toSvg = (p: Position) => ({ x: p.x * 100 + 50, y: p.y * 100 + 50 })
  const lastFromSvg = state.lastPlay ? toSvg(state.lastPlay.from) : undefined
  const lastToSvg = state.lastPlay ? toSvg(state.lastPlay.to) : undefined
  const lastColor =
    state.lastPlay?.outcome === 'goal'
      ? '#4ade80'
      : state.lastPlay?.type === 'pass'
        ? state.lastPlay.intercepted
          ? '#f87171'
          : '#76c9df'
        : state.lastPlay?.type === 'dribble'
          ? '#e3b8f0'
          : state.lastPlay?.type === 'tackle'
            ? '#f59e0b'
            : '#d8f36c'

  const previewTarget = preview?.nextState.lastPlay ? toSvg(preview.nextState.lastPlay.to) : undefined
  const previewFrom = preview?.nextState.lastPlay ? toSvg(preview.nextState.lastPlay.from) : undefined

  return (
    <div className="pitch-stage">
      <div className="pitch" role="grid" aria-label="Cancha de AFEDREZ">
        {Array.from({ length: BOARD_HEIGHT }, (_, y) =>
          Array.from({ length: BOARD_WIDTH }, (_, x) => {
            const pos = { x, y }
            const player = getPlayerAt(state, pos)
            const cellOption = getOptionForCell(pos)
            const highlighted = Boolean(cellOption)
            const isBall = samePosition(state.ball, pos)
            const selected = player?.id === selectedId
            const isTopBox = isInBox('azul', pos)
            const isBottomBox = isInBox('rojo', pos)
            const isLastFrom = Boolean(state.lastPlay && samePosition(state.lastPlay.from, pos))
            const isLastTo = Boolean(state.lastPlay && samePosition(state.lastPlay.to, pos))
            const isCoachPlayer = Boolean(coachRec && player?.id === coachRec.action.playerId)
            const isCoachTarget = Boolean(coachRec && samePosition(coachRec.targetPos, pos))
            const ghostShift = preview?.teamShifts.find((s) => samePosition(s.to, pos))
            const recentShift = !preview && state.teamShifts?.find((s) => samePosition(s.to, pos))

            let highlightClass = ''
            if (cellOption) {
              const t = cellOption.action.type
              if (t === 'shoot') {
                highlightClass = cellOption.meta?.outcome === 'goal' ? 'opt-shoot-goal' : 'opt-shoot-saved'
              } else if (t === 'pass') {
                highlightClass = cellOption.meta?.intercepted ? 'opt-pass-risky' : 'opt-pass'
              } else if (t === 'dribble') {
                highlightClass = 'opt-dribble'
              } else if (t === 'tackle') {
                highlightClass = 'opt-tackle'
              } else {
                highlightClass = 'opt-move'
              }
            }

            return (
              <button
                key={positionKey(pos)}
                className={`cell ${y % 2 ? 'stripe' : ''} ${isGoalCell(pos) ? 'goal-cell' : ''} ${y === 0 && isGoalCell(pos) ? 'goal-top' : ''} ${y === BOARD_HEIGHT - 1 && isGoalCell(pos) ? 'goal-bottom' : ''} ${isTopBox ? 'box-top' : ''} ${isBottomBox ? 'box-bottom' : ''} ${y === 2 ? 'attack-line-top' : ''} ${y === 4 ? 'attack-line-bottom' : ''} ${highlighted ? `highlighted ${highlightClass}` : ''} ${selected ? 'selected' : ''} ${isBall ? 'has-ball' : ''} ${isLastFrom ? 'last-from' : ''} ${isLastTo ? 'last-to' : ''} ${isCoachPlayer ? 'coach-player' : ''} ${isCoachTarget ? 'coach-target' : ''} ${ghostShift ? 'ghost-shift-cell' : ''} ${recentShift ? 'recent-shift-cell' : ''}`}
                onMouseEnter={() => {
                  if (cellOption) onHoverAction(cellOption.action)
                }}
                onMouseLeave={() => {
                  if (cellOption) onHoverAction(undefined)
                }}
                onClick={() => {
                  onCellClick(pos)
                  if (player && !highlighted) onSelectPlayer(player)
                }}
                role="gridcell"
                aria-label={`${String.fromCharCode(65 + x)}${BOARD_HEIGHT - y}${player ? `, ${player.name}` : ''}`}
              >
                <span className="coord-label">{String.fromCharCode(65 + x)}{BOARD_HEIGHT - y}</span>
                {isGoalCell(pos) && <span className="goal-net" />}
                {ghostShift && !player && (
                  <span className="ghost-shift-badge" title={ghostShift.reason}>
                    ↗ {ghostShift.playerName.replace('El ', '')}
                  </span>
                )}
                {cellOption && cellOption.action.type === 'shoot' && (
                  <span className={`shot-badge ${cellOption.meta?.outcome === 'goal' ? 'goal' : 'saved'}`}>
                    {cellOption.meta?.outcome === 'goal' ? 'GOL' : 'ATAJA'}
                  </span>
                )}
                {cellOption && cellOption.action.type !== 'shoot' && !player && (
                  <span className={`target-dot ${highlightClass}`}>
                    {cellOption.action.type === 'dribble' ? '◇' : ''}
                  </span>
                )}
              </button>
            )
          }),
        )}
      </div>

      {/* SVG Trajectory & Tactical Preview Layer */}
      <svg className="pitch-fx" viewBox="0 0 900 700" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <marker id="arrow-last" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
            <path d="M0,0 L0,6 L7,3 z" fill={lastColor} />
          </marker>
          <marker id="arrow-preview" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
            <path d="M0,0 L0,6 L7,3 z" fill="#d8f36c" />
          </marker>
          <marker id="arrow-shift" markerWidth="7" markerHeight="7" refX="5" refY="3" orient="auto">
            <path d="M0,0 L0,6 L6,3 z" fill="#76c9df" />
          </marker>
        </defs>

        {lastFromSvg && lastToSvg && (
          <g key={`fx-${state.actionCount}`}>
            <line
              x1={lastFromSvg.x}
              y1={lastFromSvg.y}
              x2={lastToSvg.x}
              y2={lastToSvg.y}
              stroke={lastColor}
              strokeWidth="5"
              strokeDasharray="12 8"
              strokeLinecap="round"
              markerEnd="url(#arrow-last)"
              className="fx-trail"
            />
            <circle cx={lastToSvg.x} cy={lastToSvg.y} r="28" fill="none" stroke={lastColor} strokeWidth="4" className="fx-ring" />
          </g>
        )}

        {previewFrom && previewTarget && (
          <line
            x1={previewFrom.x}
            y1={previewFrom.y}
            x2={previewTarget.x}
            y2={previewTarget.y}
            stroke="#d8f36c"
            strokeWidth="4"
            strokeDasharray="8 6"
            markerEnd="url(#arrow-preview)"
            opacity="0.85"
          />
        )}

        {preview?.teamShifts.map((shift) => {
          const from = toSvg(shift.from)
          const to = toSvg(shift.to)
          return (
            <line
              key={shift.playerId}
              x1={from.x}
              y1={from.y}
              x2={to.x}
              y2={to.y}
              stroke="#76c9df"
              strokeWidth="3.5"
              strokeDasharray="6 5"
              markerEnd="url(#arrow-shift)"
              opacity="0.85"
            />
          )
        })}
      </svg>

      {/* Smoothly Animated Players & Ball Layer */}
      <div className="pitch-entities" aria-hidden="true">
        {state.players.map((player) => {
          const isSelected = player.id === selectedId
          const isCarrier = samePosition(state.ball, player.pos) && player.team === state.possession
          const style = {
            left: `${((player.pos.x + 0.5) / BOARD_WIDTH) * 100}%`,
            top: `${((player.pos.y + 0.5) / BOARD_HEIGHT) * 100}%`,
          }
          return (
            <div key={player.id} className="entity-slot" style={style}>
              <PlayerPiece player={player} selected={isSelected} hasBall={isCarrier} />
            </div>
          )
        })}

        <div
          className={`ball-token ${state.lastPlay?.looseBall ? 'is-loose' : ''}`}
          style={{
            left: `${((state.ball.x + 0.72) / BOARD_WIDTH) * 100}%`,
            top: `${((state.ball.y + 0.24) / BOARD_HEIGHT) * 100}%`,
          }}
        >
          ⚽
        </div>
      </div>

      {state.lastPlay?.callout && (
        <div
          key={`callout-${state.actionCount}`}
          className={`play-callout ${state.lastPlay.counterAttack ? 'counter' : state.lastPlay.looseBall ? 'clash' : ''}`}
          style={{
            left: `${((state.lastPlay.to.x + 0.5) / BOARD_WIDTH) * 100}%`,
            top: `${((state.lastPlay.to.y + 0.12) / BOARD_HEIGHT) * 100}%`,
          }}
        >
          {state.lastPlay.callout}
        </div>
      )}
    </div>
  )
}

function PlayerPiece({ player, selected, hasBall }: { player: Player; selected: boolean; hasBall: boolean }) {
  const shortLabel = player.name.replace('El ', '')
  return (
    <span className={`player-piece ${player.team} role-${player.role} ${selected ? 'is-selected' : ''} ${hasBall ? 'is-carrier' : ''} ${player.stamina <= 25 ? 'is-tired' : ''}`}>
      <span className="jersey-pattern" />
      <strong>{ROLE_SHORT[player.role]}</strong>
      <small>{shortLabel}</small>
      <span className="piece-stamina" aria-hidden="true">
        <i style={{ width: `${player.stamina}%` }} className={player.stamina <= 25 ? 'low' : player.stamina <= 55 ? 'mid' : ''} />
      </span>
    </span>
  )
}

function PlayerBadge({ player }: { player: Player }) {
  return (
    <span className={`player-badge ${player.team}`}>
      <span>{ROLE_SHORT[player.role]}</span>
    </span>
  )
}

function GameOver({
  state,
  winnerLabel,
  onReset,
  onExit,
}: {
  state: GameState
  winnerLabel: string
  onReset: () => void
  onExit: () => void
}) {
  const share = () => copyText(`AFEDREZ: ${winnerLabel}. Resultado ${state.scores.azul} a ${state.scores.rojo}.`)
  return (
    <div className="game-over">
      <div className="game-over-card">
        <span className="eyebrow">FINAL DEL PARTIDO</span>
        <div className="final-score">
          <b>{state.scores.azul}</b>
          <span>—</span>
          <b>{state.scores.rojo}</b>
        </div>
        <h2>{winnerLabel}</h2>
        <p>Se terminó el potrero. ¿Sale la revancha?</p>
        <div className="final-actions">
          <button className="primary-button" onClick={onReset}>
            Revancha <span>↻</span>
          </button>
          <button className="secondary-button" onClick={share}>
            Compartir resultado
          </button>
          <button className="text-button" onClick={onExit}>
            Volver al menú
          </button>
        </div>
      </div>
    </div>
  )
}

function HowTo({ onClose, onStartTutorial }: { onClose: () => void; onStartTutorial: () => void }) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="howto-modal" onClick={(event) => event.stopPropagation()}>
        <button className="modal-close" onClick={onClose}>
          ×
        </button>
        <span className="eyebrow">POTRERO 7 · REGLAS EN 30 SEGUNDOS</span>
        <h2>Cómo se juega y cómo se hace gol.</h2>
        <div className="howto-steps">
          <div>
            <b>01</b>
            <strong>Mové y conducí</strong>
            <span>Sin pelota cada rol tiene su paso (2, 5, 8, 10, 9). Con pelota conducís 1 casilla en cualquier dirección.</span>
          </div>
          <div>
            <b>02</b>
            <strong>Pasá y gambeteá</strong>
            <span>Pasá hasta 3 casillas en línea limpia (celeste). Con una marca pegada, gambeteá en L (violeta).</span>
          </div>
          <div>
            <b>03</b>
            <strong>Entrá al área</strong>
            <span>Las últimas 2 filas son el área. Ahí quedás mano a mano: el arquero solo tapa su columna.</span>
          </div>
          <div>
            <b>04</b>
            <strong>Rematá de GOL</strong>
            <span>Desde la zona de ataque elegí el palo en verde (GOL). El primero en llegar a 3 goles gana.</span>
          </div>
        </div>
        <p className="howto-note">
          Para defender: pegate al portador con apoyo de un compañero para presionar (naranja) o cortá la línea de pase.
        </p>
        <div className="howto-actions">
          <button className="primary-button" onClick={onStartTutorial}>
            Probar Práctica de Gol <span>→</span>
          </button>
          <button className="secondary-button" onClick={onClose}>
            Entendido, a jugar
          </button>
        </div>
      </div>
    </div>
  )
}

function actionIcon(type: Action['type']): string {
  return type === 'move' ? '↗' : type === 'dribble' ? '◇' : type === 'pass' ? '⌁' : type === 'tackle' ? '⊕' : '◉'
}

function actionDestination(action: Action): string {
  if (action.type === 'tackle') return 'Recuperación'
  const target = action.type === 'shoot' ? action.target : action.to
  return `A ${String.fromCharCode(65 + target.x)}${BOARD_HEIGHT - target.y}`
}

function getPlayer(state: GameState, id: string): Player | undefined {
  return state.players.find((player) => player.id === id)
}

function positionKey(pos: Position): string {
  return `${pos.x}-${pos.y}`
}

async function copyText(value: string) {
  if (!value) return
  try {
    await navigator.clipboard.writeText(value)
  } catch {
    /* El enlace sigue visible para copiar manualmente. */
  }
}

function AppRoot() {
  return <App />
}

export default AppRoot
