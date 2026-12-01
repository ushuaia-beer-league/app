import { useState } from 'react'
import { SPORT_POSITIONS } from '../player/sportLevels'
import type { Result } from './adminQueries'
import {
  boundsLabel,
  draftFromRule,
  emptyRuleDraft,
  ruleLabel,
  ruleProblems,
  ruleRow,
  rulesWarnings,
  sortedRules,
  type QuotaRuleDraft,
  type QuotaRuleRecord,
  type QuotaRuleRow,
} from './quotaRulesDraft'

export interface QuotaRulesEditorProps {
  /** Keeps the ids unique, and names the owner in the heading. */
  idPrefix: string
  ownerName: string
  /** The rules this call or template already has. */
  rules: readonly QuotaRuleRecord[]
  /** The saved total, to warn when the category floors cannot all be met. */
  totalPlayers: number | null
  save: (
    id: string | null,
    row: QuotaRuleRow,
    sortOrder: number,
  ) => Promise<Result<null>>
  remove: (id: string) => Promise<Result<null>>
  /** Reads the rules again after a change landed. */
  onChanged: () => Promise<unknown>
}

type Notice = { tone: 'saved' | 'refused'; text: string }

/**
 * The quotas of one call or one template: by category or by position, with a
 * minimum, a maximum or both.
 *
 * Its own form, so it can sit beside the call's or the template's form rather
 * than inside it (a form inside a form is not HTML). Each rule is saved as it
 * is added, edited or removed, one row at a time, so nothing is lost if the
 * operator leaves before saving the rest.
 *
 * Over a quota nobody is rejected; the hint says so, because a «máximo» reads
 * like a refusal and is not one.
 */
export function QuotaRulesEditor({
  idPrefix,
  ownerName,
  rules,
  totalPlayers,
  save,
  remove,
  onChanged,
}: QuotaRulesEditorProps) {
  const [draft, setDraft] = useState<QuotaRuleDraft>(emptyRuleDraft)
  const [editing, setEditing] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(null)

  const id = (name: string) => `${idPrefix}-${name}`
  const rows = sortedRules(rules)
  const problems = ruleProblems(draft, rules, editing)
  const pristine =
    draft.matchValue.trim() === '' &&
    draft.minCount.trim() === '' &&
    draft.maxCount.trim() === ''
  /* A fresh form does not open complaining; the button is disabled anyway. */
  const shown = pristine ? [] : problems
  const warnings = rulesWarnings(totalPlayers, rules)

  const reset = () => {
    setEditing(null)
    setDraft(emptyRuleDraft())
  }

  const update = (change: Partial<QuotaRuleDraft>) =>
    setDraft((current) => ({ ...current, ...change }))

  const onSubmit = async () => {
    const row = ruleRow(draft, rules, editing)
    if (busy || row === null) return

    setBusy(true)
    setNotice(null)
    const nextOrder = Math.max(-1, ...rules.map((rule) => rule.sortOrder)) + 1
    const result = await save(editing, row, nextOrder)
    if (result.ok) {
      await onChanged()
      setNotice({
        tone: 'saved',
        text: editing === null ? 'Agregamos el cupo.' : 'Guardamos el cupo.',
      })
      reset()
    } else {
      setNotice({
        tone: 'refused',
        text: `No pudimos guardar el cupo: ${result.because} Lo que cargaste sigue en pantalla.`,
      })
    }
    setBusy(false)
  }

  const onRemove = async (rule: QuotaRuleRecord) => {
    setBusy(true)
    setNotice(null)
    const result = await remove(rule.id)
    if (result.ok) {
      await onChanged()
      if (editing === rule.id) reset()
      setNotice({
        tone: 'saved',
        text: `Quitamos el cupo de ${ruleLabel(rule).toLowerCase()}.`,
      })
    } else {
      setNotice({
        tone: 'refused',
        text: `No pudimos quitar el cupo: ${result.because}`,
      })
    }
    setBusy(false)
  }

  return (
    <form
      aria-label={`Cupos de «${ownerName}»`}
      className="editor__form calls__form"
      onSubmit={(event) => {
        event.preventDefault()
        void onSubmit()
      }}
    >
      <div className="editor__block">
        <h2 className="editor__block-title">Cupos de «{ownerName}»</h2>
        <p className="editor__hint">
          Por categoría o por posición, con un mínimo, un máximo o los dos.
          Pasarse de un cupo no deja a nadie afuera: cuando exista la
          inscripción, quien sobra queda como suplente o en lista de espera.
          Quien juega en dos posiciones cuenta para las dos.
        </p>

        {rows.length === 0 ? (
          <p className="editor__count">Todavía no tiene cupos.</p>
        ) : (
          <ul className="editor__rows">
            {rows.map((rule) => (
              <li className="editor__row" key={rule.id}>
                <div className="editor__row-head">
                  <span className="editor__row-title">{ruleLabel(rule)}</span>
                  <span className="calls__facts">{boundsLabel(rule)}</span>
                </div>
                <div className="editor__row-actions">
                  <button
                    aria-label={`Editar el cupo de ${ruleLabel(rule).toLowerCase()}`}
                    className="editor__move"
                    disabled={busy}
                    onClick={() => {
                      setNotice(null)
                      setEditing(rule.id)
                      setDraft(draftFromRule(rule))
                    }}
                    type="button"
                  >
                    Editar
                  </button>
                  <button
                    aria-label={`Quitar el cupo de ${ruleLabel(rule).toLowerCase()}`}
                    className="editor__remove"
                    disabled={busy}
                    onClick={() => void onRemove(rule)}
                    type="button"
                  >
                    Quitar
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}

        {warnings.map((warning) => (
          <p className="calls__warning" key={warning}>
            {warning}
          </p>
        ))}

        <h3 className="editor__block-title">
          {editing === null ? 'Nuevo cupo' : 'Editar el cupo'}
        </h3>

        <p className="editor__field">
          <label htmlFor={id('dimension')}>Cupo por</label>
          <select
            id={id('dimension')}
            onChange={(event) =>
              update({
                dimension:
                  event.target.value === 'position' ? 'position' : 'category',
                matchValue: '',
              })
            }
            value={draft.dimension}
          >
            <option value="category">Categoría</option>
            <option value="position">Posición</option>
          </select>
        </p>

        {draft.dimension === 'category' ? (
          <p className="editor__field">
            <label htmlFor={id('category')}>Número de categoría</label>
            <input
              id={id('category')}
              inputMode="numeric"
              onChange={(event) => update({ matchValue: event.target.value })}
              value={draft.matchValue}
            />
          </p>
        ) : (
          <p className="editor__field">
            <label htmlFor={id('position')}>Posición</label>
            <select
              id={id('position')}
              onChange={(event) => update({ matchValue: event.target.value })}
              value={draft.matchValue}
            >
              <option value="">Elegí una</option>
              {SPORT_POSITIONS.map((position) => (
                <option key={position.value} value={position.value}>
                  {position.label}
                </option>
              ))}
            </select>
          </p>
        )}

        <p className="editor__field">
          <label htmlFor={id('min')}>Mínimo (opcional)</label>
          <input
            id={id('min')}
            inputMode="numeric"
            onChange={(event) => update({ minCount: event.target.value })}
            value={draft.minCount}
          />
        </p>

        <p className="editor__field">
          <label htmlFor={id('max')}>Máximo (opcional)</label>
          <input
            id={id('max')}
            inputMode="numeric"
            onChange={(event) => update({ maxCount: event.target.value })}
            value={draft.maxCount}
          />
        </p>
      </div>

      {shown.length > 0 && (
        <div className="editor__problems">
          <ul>
            {shown.map((problem) => (
              <li key={problem.kind}>{problem.message}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="editor__actions">
        <button
          className="editor__save"
          disabled={busy || problems.length > 0}
          type="submit"
        >
          {busy
            ? 'Guardando…'
            : editing === null
              ? 'Agregar el cupo'
              : 'Guardar el cupo'}
        </button>
        {editing !== null && (
          <button
            className="editor__move"
            disabled={busy}
            onClick={() => {
              reset()
              setNotice(null)
            }}
            type="button"
          >
            Cancelar la edición del cupo
          </button>
        )}
      </div>

      {notice !== null && (
        <p
          className={
            notice.tone === 'saved' ? 'editor__saved' : 'editor__refused'
          }
          role={notice.tone === 'saved' ? 'status' : 'alert'}
        >
          {notice.text}
        </p>
      )}
    </form>
  )
}
