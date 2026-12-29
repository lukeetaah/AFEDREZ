import type { GameState } from '../game/types'

export function HalftimeModal({
  state,
  onContinue,
}: {
  state: GameState
  onContinue: () => void
}) {
  const stats = state.matchStats ?? {
    azul: { shots: 0, passes: 0, tackles: 0 },
    rojo: { shots: 0, passes: 0, tackles: 0 },
  }
  const avgStamina = (team: 'azul' | 'rojo') => {
    const list = state.players.filter((p) => p.team === team)
    return Math.round(list.reduce((acc, p) => acc + p.stamina, 0) / Math.max(1, list.length))
  }

  return (
    <div className="modal-backdrop">
      <div className="halftime-card">
        <span className="eyebrow">ENTRETIEMPO · 45&apos;</span>
        <div className="final-score">
          <b>{state.scores.azul}</b>
          <span>—</span>
          <b>{state.scores.rojo}</b>
        </div>
        <h2>Descanso en el campito</h2>
        <p className="ht-sub">Los dos equipos toman agua y recuperan aire (+25% energía) para el segundo tiempo.</p>
        <div className="ht-stats">
          <div>
            <span>{stats.azul.shots}</span>
            <small>Remates</small>
            <span>{stats.rojo.shots}</span>
          </div>
          <div>
            <span>{stats.azul.passes}</span>
            <small>Pases</small>
            <span>{stats.rojo.passes}</span>
          </div>
          <div>
            <span>{stats.azul.tackles}</span>
            <small>Quites</small>
            <span>{stats.rojo.tackles}</span>
          </div>
          <div>
            <span>{avgStamina('azul')}%</span>
            <small>Aire</small>
            <span>{avgStamina('rojo')}%</span>
          </div>
        </div>
        <button type="button" className="primary-button" onClick={onContinue}>
          Arrancar 2.º Tiempo <span>→</span>
        </button>
      </div>
    </div>
  )
}
