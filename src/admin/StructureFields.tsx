import { GENDER_NAMES, type StructureDraft } from './tournamentStructureDraft'

export interface StructureFieldsProps {
  /** Keeps the ids unique when two forms could share a page. */
  idPrefix: string
  draft: StructureDraft
  onChange: (change: Partial<StructureDraft>) => void
}

/**
 * Size, goalkeepers, gender condition and money: the block the call form and
 * the template form share, because both write the same six columns.
 *
 * Plain text inputs rather than number inputs, on purpose: a number input
 * reads «15.000» differently depending on the browser's language and answers
 * an empty value for what it cannot read, so the operator would save a gap
 * without being told. Here the draft module reads what was typed and says
 * what is wrong.
 */
export function StructureFields({
  idPrefix,
  draft,
  onChange,
}: StructureFieldsProps) {
  const id = (name: string) => `${idPrefix}-${name}`

  return (
    <div className="editor__block">
      <h2 className="editor__block-title">Estructura y condiciones</h2>
      <p className="editor__hint">
        El torneo tiene un total fijo de jugadores y los equipos se arman con
        ese total. Hace falta un arquero por equipo, así que el mínimo de
        arqueros sale de la cantidad de equipos.
      </p>

      <p className="editor__field">
        <label htmlFor={id('total')}>Jugadores en total (opcional)</label>
        <input
          id={id('total')}
          inputMode="numeric"
          onChange={(event) => onChange({ totalPlayers: event.target.value })}
          value={draft.totalPlayers}
        />
      </p>

      <p className="editor__field">
        <label htmlFor={id('teams')}>Equipos (opcional)</label>
        <input
          id={id('teams')}
          inputMode="numeric"
          onChange={(event) => onChange({ teamCount: event.target.value })}
          value={draft.teamCount}
        />
      </p>

      <p className="editor__field">
        <label htmlFor={id('substitute-goalkeepers')}>
          Arqueros suplentes por equipo
        </label>
        <input
          id={id('substitute-goalkeepers')}
          inputMode="numeric"
          onChange={(event) =>
            onChange({ substituteGoalkeepersPerTeam: event.target.value })
          }
          value={draft.substituteGoalkeepersPerTeam}
        />
      </p>

      <fieldset className="calls__choices">
        <legend>Modalidad</legend>
        {(
          [
            ['', 'A confirmar'],
            ['mixed', GENDER_NAMES.mixed],
            ['women', GENDER_NAMES.women],
          ] as const
        ).map(([value, label]) => (
          <label
            className="calls__choice"
            htmlFor={id(`gender-${value || 'none'}`)}
            key={value || 'none'}
          >
            <input
              checked={draft.gender === value}
              id={id(`gender-${value || 'none'}`)}
              name={id('gender')}
              onChange={() => onChange({ gender: value })}
              type="radio"
            />
            {label}
          </label>
        ))}
      </fieldset>

      <p className="editor__field">
        <label htmlFor={id('deposit')}>Seña en pesos (opcional)</label>
        <input
          id={id('deposit')}
          inputMode="decimal"
          onChange={(event) => onChange({ deposit: event.target.value })}
          value={draft.deposit}
        />
      </p>

      <p className="editor__field">
        <label htmlFor={id('fee')}>Costo total en pesos (opcional)</label>
        <input
          id={id('fee')}
          inputMode="decimal"
          onChange={(event) => onChange({ totalFee: event.target.value })}
          value={draft.totalFee}
        />
      </p>
      <p className="editor__hint">
        La seña se paga para inscribirse y el resto al comenzar el torneo. Se
        escribe sin puntos de miles: 15000 o 15000,50.
      </p>
    </div>
  )
}
