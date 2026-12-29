import { DEFAULT_AZUL_SQUAD, ROSTER_POOL, evaluateSquadIdentity } from '../game/roster'
import { ROLE_LABEL, ROLE_SHORT, type AiDifficulty, type GameMode, type PlayerProfile } from '../game/types'

export function PlazaScreen({
  mode,
  difficulty,
  selectedIds,
  onTogglePlayer,
  onApplyPreset,
  onConfirm,
  onBack,
}: {
  mode: GameMode
  difficulty: AiDifficulty
  selectedIds: string[]
  onTogglePlayer: (profile: PlayerProfile) => void
  onApplyPreset: (ids: string[]) => void
  onConfirm: () => void
  onBack: () => void
}) {
  const keepers = ROSTER_POOL.filter((p) => p.role === 'arquero')
  const fieldPlayers = ROSTER_POOL.filter((p) => p.role !== 'arquero')
  const selectedKeepers = selectedIds.filter((id) => keepers.some((k) => k.id === id))
  const selectedField = selectedIds.filter((id) => fieldPlayers.some((f) => f.id === id))
  const ready = selectedKeepers.length === 1 && selectedField.length === 6
  const identity = evaluateSquadIdentity(selectedIds)

  return (
    <main className="plaza-shell">
      <header className="plaza-header">
        <button className="back-button" onClick={onBack}>
          ← Volver al menú
        </button>
        <div className="plaza-title">
          <span className="eyebrow">
            LA PLAZA · ARMÁ TU EQUIPO ({mode === 'ia' ? `VS IA ${difficulty.toUpperCase()}` : mode.toUpperCase()})
          </span>
          <h1>¿A quién elegís para el campito?</h1>
        </div>
        <div className="plaza-presets">
          <button type="button" className="preset-btn" onClick={() => onApplyPreset(DEFAULT_AZUL_SQUAD)}>
            Equilibrado
          </button>
          <button
            type="button"
            className="preset-btn"
            onClick={() => onApplyPreset(['gato', 'pulmon', 'zurdo', 'diez', 'firulete', 'rayo', 'canonero'])}
          >
            Toque y Velocidad
          </button>
          <button
            type="button"
            className="preset-btn"
            onClick={() => onApplyPreset(['gigante', 'tanque', 'muralla', 'pulmon', 'diez', 'rayo', 'canonero'])}
          >
            Fuerza y Pegada
          </button>
        </div>
      </header>

      <section className="plaza-summary">
        <div>
          <span className="eyebrow">IDENTIDAD DEL EQUIPO</span>
          <strong>{identity.title}</strong>
          <p>{identity.summary}</p>
        </div>
        <div className="plaza-counter">
          <span>Arquero: {selectedKeepers.length}/1</span>
          <span>Campo: {selectedField.length}/6</span>
          <button type="button" className="primary-button" disabled={!ready} onClick={onConfirm}>
            ¡A la cancha! <span>→</span>
          </button>
        </div>
      </section>

      <section className="plaza-group">
        <h2>1. Elegí tu Arquero (1)</h2>
        <div className="roster-grid keepers">
          {keepers.map((p) => (
            <CharacterCard key={p.id} profile={p} selected={selectedIds.includes(p.id)} onClick={() => onTogglePlayer(p)} />
          ))}
        </div>
      </section>

      <section className="plaza-group">
        <h2>2. Elegí 6 Jugadores de Campo ({selectedField.length}/6)</h2>
        <div className="roster-grid">
          {fieldPlayers.map((p) => (
            <CharacterCard key={p.id} profile={p} selected={selectedIds.includes(p.id)} onClick={() => onTogglePlayer(p)} />
          ))}
        </div>
      </section>
    </main>
  )
}

function CharacterCard({
  profile,
  selected,
  onClick,
}: {
  profile: PlayerProfile
  selected: boolean
  onClick: () => void
}) {
  return (
    <button type="button" className={`char-card ${selected ? 'selected' : ''}`} onClick={onClick}>
      <div className="char-top">
        <span className={`char-avatar role-${profile.role}`}>{ROLE_SHORT[profile.role]}</span>
        <div>
          <strong>{profile.nickname}</strong>
          <small>
            {profile.name} · {ROLE_LABEL[profile.role]}
          </small>
        </div>
        <span className="char-check">{selected ? '✓' : '+'}</span>
      </div>
      <p className="char-bio">“{profile.bio}”</p>
      <div className="char-bars">
        <StatBar label="VEL" value={profile.stats.velocidad} />
        <StatBar label="FZA" value={profile.stats.fuerza} />
        <StatBar label={profile.role === 'arquero' ? 'AGI' : 'PAS'} value={profile.role === 'arquero' ? profile.stats.agilidad : profile.stats.pase} />
        <StatBar label={profile.role === 'arquero' ? 'QUI' : 'POT'} value={profile.role === 'arquero' ? profile.stats.quite : profile.stats.potencia} />
      </div>
      <div className="char-traits">
        <span className="trait-good">+ {profile.strengths[0]}</span>
        <span className="trait-bad">- {profile.weaknesses[0]}</span>
      </div>
    </button>
  )
}

function StatBar({ label, value }: { label: string; value: number }) {
  return (
    <div className="stat-bar-row">
      <span>{label}</span>
      <div className="stat-track">
        <div className="stat-fill" style={{ width: `${value * 10}%` }} />
      </div>
      <b>{value}</b>
    </div>
  )
}
