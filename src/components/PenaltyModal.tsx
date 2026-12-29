import { useState } from 'react'
import { chooseAiPenaltyKick, chooseAiPenaltySave, getNextPenaltyKicker } from '../game/penalties'
import type {
  AiDifficulty,
  GameMode,
  GameState,
  PenaltyDirection,
  PenaltyHeight,
  PenaltyKeeperChoice,
  PenaltyKickChoice,
  PenaltyPower,
  Team,
} from '../game/types'

const DIRS: Array<{ id: PenaltyDirection; label: string }> = [
  { id: 'left', label: 'Izquierda' },
  { id: 'center', label: 'Centro' },
  { id: 'right', label: 'Derecha' },
]

const HEIGHTS: Array<{ id: PenaltyHeight; label: string }> = [
  { id: 'high', label: 'Alto' },
  { id: 'mid', label: 'Medio' },
  { id: 'low', label: 'Bajo' },
]

const POWERS: Array<{ id: PenaltyPower; label: string; desc: string }> = [
  { id: 'placed', label: 'Colocado', desc: 'Máxima precisión, no se va afuera' },
  { id: 'normal', label: 'Normal', desc: 'Balance entre dirección y fuerza' },
  { id: 'rocket', label: 'Bombazo', desc: 'Difícil de atajar, riesgoso si va alto' },
]

export function PenaltyModal({
  state,
  mode,
  difficulty,
  localTeam,
  onResolveKick,
}: {
  state: GameState
  mode: GameMode
  difficulty: AiDifficulty
  localTeam: Team
  onResolveKick: (kick: PenaltyKickChoice, keeper: PenaltyKeeperChoice) => void
}) {
  const pen = state.penalties!
  const [dir, setDir] = useState<PenaltyDirection>('left')
  const [height, setHeight] = useState<PenaltyHeight>('mid')
  const [power, setPower] = useState<PenaltyPower>('normal')
  const [pendingLocalKick, setPendingLocalKick] = useState<PenaltyKickChoice | undefined>(undefined)

  const kicker = getNextPenaltyKicker(state, pen.currentTeam)
  const keeperTeam: Team = pen.currentTeam === 'azul' ? 'rojo' : 'azul'
  const keeper = state.players.find((p) => p.team === keeperTeam && p.role === 'arquero')

  const isLocalTwoPlayer = mode === 'local'
  const humanKicking = isLocalTwoPlayer ? !pendingLocalKick : pen.currentTeam === localTeam

  const handleSubmit = () => {
    if (isLocalTwoPlayer) {
      if (!pendingLocalKick) {
        setPendingLocalKick({ direction: dir, height, power })
        return
      }
      onResolveKick(pendingLocalKick, { dive: dir, height })
      setPendingLocalKick(undefined)
      return
    }

    if (pen.currentTeam === localTeam) {
      const aiSave = chooseAiPenaltySave(state, difficulty)
      onResolveKick({ direction: dir, height, power }, aiSave)
    } else {
      const aiKick = chooseAiPenaltyKick(state, pen.currentTeam, difficulty)
      onResolveKick(aiKick, { dive: dir, height })
    }
  }

  return (
    <div className="modal-backdrop">
      <div className="penalty-card">
        <span className="eyebrow">
          {pen.suddenDeath ? `MUERTE SÚBITA · RONDA ${pen.round}` : `DEFINICIÓN POR PENALES · RONDA ${pen.round}/5`}
        </span>
        <div className="penalty-board">
          <div className="pen-team">
            <strong>Barrio Sur</strong>
            <div className="pen-dots">
              {pen.kicks.azul.map((res, i) => (
                <span key={i} className={`pen-dot ${res}`}>
                  {res === 'goal' ? '●' : '×'}
                </span>
              ))}
            </div>
            <b>{pen.scores.azul}</b>
          </div>
          <span className="pen-vs">—</span>
          <div className="pen-team">
            <b>{pen.scores.rojo}</b>
            <div className="pen-dots">
              {pen.kicks.rojo.map((res, i) => (
                <span key={i} className={`pen-dot ${res}`}>
                  {res === 'goal' ? '●' : '×'}
                </span>
              ))}
            </div>
            <strong>Barrio Norte</strong>
          </div>
        </div>

        {pen.lastKick && <div className={`pen-last ${pen.lastKick.outcome}`}>{pen.lastKick.text}</div>}

        <div className="pen-matchup">
          <span>
            Patea: <strong>{kicker?.nickname ?? kicker?.name}</strong> (PRE {kicker?.stats.precision} · POT {kicker?.stats.potencia})
          </span>
          <span>
            Ataja: <strong>{keeper?.nickname ?? keeper?.name}</strong> (AGI {keeper?.stats.agilidad} · FZA {keeper?.stats.fuerza})
          </span>
        </div>

        <h2>
          {isLocalTwoPlayer
            ? pendingLocalKick
              ? `Turno del arquero (${keeperTeam === 'azul' ? 'Barrio Sur' : 'Barrio Norte'})`
              : `Turno del pateador (${pen.currentTeam === 'azul' ? 'Barrio Sur' : 'Barrio Norte'})`
            : humanKicking
              ? '¡Te toca patear! Elegí dirección, altura y potencia'
              : '¡Te toca atajar! Adiviná adónde va la pelota'}
        </h2>

        <div className="pen-goal-grid" role="group" aria-label="Elegir zona del arco">
          {HEIGHTS.map((h) =>
            DIRS.map((d) => {
              const active = dir === d.id && height === h.id
              return (
                <button
                  key={`${h.id}-${d.id}`}
                  type="button"
                  className={`pen-zone ${active ? 'active' : ''}`}
                  onClick={() => {
                    setDir(d.id)
                    setHeight(h.id)
                  }}
                >
                  {d.label} · {h.label}
                </button>
              )
            }),
          )}
        </div>

        {humanKicking && (
          <div className="pen-powers">
            {POWERS.map((pw) => (
              <button
                key={pw.id}
                type="button"
                className={`pen-power-btn ${power === pw.id ? 'active' : ''}`}
                onClick={() => setPower(pw.id)}
              >
                <strong>{pw.label}</strong>
                <small>{pw.desc}</small>
              </button>
            ))}
          </div>
        )}

        <button type="button" className="primary-button" onClick={handleSubmit}>
          {humanKicking ? '¡Patear penal!' : '¡Tirarse a atajar!'} <span>→</span>
        </button>
      </div>
    </div>
  )
}
