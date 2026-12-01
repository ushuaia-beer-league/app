import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  COMPETITION_LABELS,
  competitionLabel,
} from '../components/competitions'
import { formatDate } from '../components/dates'
import { VENUES } from '../components/fixture-lines'
import type { TournamentCallStatus } from '../utils/tournament-phase'
import type { Result } from './adminQueries'
import { ROLE_NAMES } from './adminsDraft'
import { QuotaRulesEditor } from './QuotaRulesEditor'
import {
  loadQuotaRules,
  removeQuotaRule,
  saveQuotaRule,
} from './quotaRuleQueries'
import {
  rulesSummary,
  type QuotaOwner,
  type QuotaRuleRecord,
  type QuotaRuleRow,
} from './quotaRulesDraft'
import { StructureFields } from './StructureFields'
import {
  loadTournamentCalls,
  saveTournamentCall,
  setTournamentCallStatus,
} from './tournamentCallQueries'
import {
  CALL_NAME_MAX,
  CALL_STATUS_NAMES,
  CALL_VENUE_NOTE_MAX,
  callProblems,
  callRow,
  callTransitions,
  callWarnings,
  draftFromCall,
  emptyCallDraft,
  sortedCalls,
  type CallTransition,
  type TournamentCallDraft,
  type TournamentCallRecord,
  type TournamentCallRow,
} from './tournamentCallsDraft'
import { structureFacts } from './tournamentStructureDraft'
import type { AdminRole } from './useAdminSession'
import './contentPanel.css'
import './TournamentCallsScreen.css'

export interface TournamentCallsScreenProps {
  /** The signed-in person's role, so the screen can say why it offers no form. */
  role: AdminRole
  /**
   * How the calls reach the database. Props so the screen can be driven by
   * fakes; the database enforces the same rules again with row level security.
   */
  load?: () => Promise<Result<TournamentCallRecord[]>>
  save?: (id: string | null, row: TournamentCallRow) => Promise<Result<null>>
  setStatus?: (
    id: string,
    status: TournamentCallStatus,
  ) => Promise<Result<null>>
  /** The quota rules, read by the general administrator and sporting management. */
  loadRules?: () => Promise<Result<QuotaRuleRecord[]>>
  saveRule?: (
    owner: QuotaOwner,
    id: string | null,
    row: QuotaRuleRow,
    sortOrder: number,
  ) => Promise<Result<null>>
  removeRule?: (id: string) => Promise<Result<null>>
}

/** Where, as the public card will say it, or the gap in words. */
function whereOf(call: TournamentCallRecord): string {
  const parts = [
    call.venue === null ? null : VENUES[call.venue],
    call.venueNote,
  ].filter((part): part is string => part !== null && part.trim() !== '')
  return parts.length === 0 ? 'Lugar a confirmar' : parts.join(' · ')
}

type Notice = { tone: 'saved' | 'refused'; text: string }

/**
 * Convocatorias: the calls for the next tournaments.
 *
 * A call is created as a draft, which nobody outside administración general
 * can see, and goes public with «Publicar». From that moment the public home
 * announces it and folds the current season into «Torneos anteriores», which is
 * why publishing and cancelling ask first.
 *
 * Only the general administrator writes, and `tournament_calls`' policies are
 * what enforce it. Any other role gets the published list and an explanation
 * instead of a form that would fail on submit.
 *
 * Each call also carries its structure (size, teams, goalkeepers, gender
 * condition, deposit and fee) and its quotas. The quotas are not public:
 * sporting management reads those of published calls, because it forms the
 * teams, and communications does not read them at all.
 */
export function TournamentCallsScreen({
  role,
  load = loadTournamentCalls,
  save = saveTournamentCall,
  setStatus = setTournamentCallStatus,
  loadRules = loadQuotaRules,
  saveRule = saveQuotaRule,
  removeRule = removeQuotaRule,
}: TournamentCallsScreenProps) {
  const [calls, setCalls] = useState<readonly TournamentCallRecord[] | null>(
    null,
  )
  const [because, setBecause] = useState<string | null>(null)
  const [editing, setEditing] = useState<string | null>(null)
  const [draft, setDraft] = useState<TournamentCallDraft>(emptyCallDraft)
  const [busy, setBusy] = useState(false)
  const [formNotice, setFormNotice] = useState<Notice | null>(null)
  const [listNotice, setListNotice] = useState<Notice | null>(null)
  /** The step waiting for the operator to confirm it. */
  const [pending, setPending] = useState<{
    call: TournamentCallRecord
    transition: CallTransition
  } | null>(null)
  const [rules, setRules] = useState<readonly QuotaRuleRecord[]>([])
  const [rulesBecause, setRulesBecause] = useState<string | null>(null)

  const canReadRules =
    role === 'general_administrator' || role === 'sporting_management'

  const readRules = useCallback(async () => {
    const result = await loadRules()
    if (result.ok) {
      setRules(result.data)
      setRulesBecause(null)
    } else {
      setRulesBecause(result.because)
    }
  }, [loadRules])

  const read = useCallback(async () => {
    const result = await load()
    if (result.ok) {
      setCalls(result.data)
      setBecause(null)
    } else {
      setBecause(result.because)
    }
    return result.ok
  }, [load])

  useEffect(() => {
    let current = true
    void load().then((result) => {
      if (!current) return
      if (result.ok) setCalls(result.data)
      else setBecause(result.because)
    })
    return () => {
      current = false
    }
  }, [load])

  useEffect(() => {
    if (!canReadRules) return
    let current = true
    void loadRules().then((result) => {
      if (!current) return
      if (result.ok) setRules(result.data)
      else setRulesBecause(result.because)
    })
    return () => {
      current = false
    }
  }, [canReadRules, loadRules])

  const canWrite = role === 'general_administrator'

  const header = (
    <header className="editor__header">
      <h1 className="editor__title">Convocatorias</h1>
      <p className="editor__hint">
        Una convocatoria anuncia el próximo torneo: nombre, cuándo empieza y
        dónde. Se crea como borrador, que no ve nadie fuera de la administración
        general, y se hace pública con «Publicar».
      </p>
      <p className="editor__hint">
        Mientras haya una convocatoria publicada para un torneo que todavía no
        empezó, o un torneo en curso, el inicio del sitio lo anuncia y pliega la
        temporada actual en «Torneos anteriores». La fecha y el lugar pueden
        faltar: el sitio dice que están a confirmar.
      </p>
      <p className="editor__hint">
        El sitio también muestra la modalidad, el total de jugadores y la seña
        cuando están cargados. Los equipos, los arqueros suplentes, el costo
        total y los cupos quedan en el panel.
      </p>
      <Link className="admin__help" to="/admin/manual#convocatorias">
        ¿Cómo funciona?
      </Link>
    </header>
  )

  if (calls === null) {
    return (
      <section className="calls">
        {header}
        {because === null ? (
          <p className="editor__waiting" aria-live="polite">
            Cargando las convocatorias…
          </p>
        ) : (
          <div className="editor__refused" role="alert">
            <p>No pudimos leer las convocatorias: {because}</p>
            <button
              className="editor__retire"
              onClick={() => {
                setBecause(null)
                void read()
              }}
              type="button"
            >
              Reintentar
            </button>
          </div>
        )}
      </section>
    )
  }

  const rows = sortedCalls(calls)
  const problems = callProblems(draft)
  const warnings = callWarnings(draft)
  const editingName = rows.find((call) => call.id === editing)?.name ?? null
  /* An empty name is not yet a mistake, so a fresh form does not open
   * complaining. The save button is disabled either way. */
  const shown = problems.filter((problem) => problem.kind !== 'name-missing')

  const resetForm = () => {
    setEditing(null)
    setDraft(emptyCallDraft())
  }

  const onSubmit = async () => {
    const row = callRow(draft)
    if (busy || row === null) return

    setBusy(true)
    setFormNotice(null)
    const result = await save(editing, row)
    if (result.ok) {
      await read()
      setFormNotice({
        tone: 'saved',
        text:
          editing === null
            ? 'Guardamos la convocatoria como borrador. Publicala cuando esté lista.'
            : 'Guardamos los cambios.',
      })
      resetForm()
    } else {
      setFormNotice({
        tone: 'refused',
        text: `No pudimos guardar la convocatoria: ${result.because} Lo que cargaste sigue en pantalla.`,
      })
    }
    setBusy(false)
  }

  const move = async (
    call: TournamentCallRecord,
    transition: CallTransition,
  ) => {
    setBusy(true)
    setPending(null)
    setListNotice(null)
    const result = await setStatus(call.id, transition.to)
    if (result.ok) {
      await read()
      setListNotice({
        tone: 'saved',
        text: `«${call.name}» quedó en «${CALL_STATUS_NAMES[transition.to]}».`,
      })
    } else {
      setListNotice({
        tone: 'refused',
        text: `No pudimos cambiar «${call.name}»: ${result.because}`,
      })
    }
    setBusy(false)
  }

  const update = (change: Partial<TournamentCallDraft>) =>
    setDraft((current) => ({ ...current, ...change }))

  const quotasOf = (callId: string) => {
    const summary = rulesSummary(rules.filter((rule) => rule.callId === callId))
    return summary === null ? 'Sin cupos' : `Cupos: ${summary}`
  }

  return (
    <section className="calls">
      {header}

      {because !== null && (
        <p className="editor__refused" role="alert">
          No pudimos volver a leer las convocatorias: {because}
        </p>
      )}

      {rulesBecause !== null && (
        <p className="editor__refused" role="alert">
          No pudimos leer los cupos: {rulesBecause}
        </p>
      )}

      {rows.length === 0 && (
        <p className="editor__count">
          {canWrite
            ? 'Todavía no hay convocatorias. El inicio del sitio se ve como siempre hasta que publiques una.'
            : 'No hay convocatorias publicadas.'}
        </p>
      )}

      <ul className="editor__rows">
        {rows.map((call) => (
          <li className="editor__row" key={call.id}>
            <div className="editor__row-head">
              <span className="editor__row-title">{call.name}</span>
              <span className={`editor__chip calls__state--${call.status}`}>
                {CALL_STATUS_NAMES[call.status]}
              </span>
            </div>
            <p className="calls__facts">
              {call.startsOn === null
                ? 'Fecha a confirmar'
                : `Empieza el ${formatDate(call.startsOn)}`}
              {' · '}
              {whereOf(call)}
              {call.competitionKey !== null &&
                ` · ${competitionLabel(call.competitionKey)}`}
              {call.registrationClosesOn !== null &&
                ` · Inscripción hasta el ${formatDate(call.registrationClosesOn)}`}
            </p>
            <p className="calls__facts">{structureFacts(call).join(' · ')}</p>
            {canReadRules && (
              <p className="calls__facts">{quotasOf(call.id)}</p>
            )}

            {canWrite && (
              <div className="editor__row-actions">
                <button
                  aria-label={`Editar «${call.name}»`}
                  className="editor__move"
                  disabled={busy}
                  onClick={() => {
                    setFormNotice(null)
                    setEditing(call.id)
                    setDraft(draftFromCall(call))
                  }}
                  type="button"
                >
                  Editar
                </button>
                {callTransitions(call.status).map((transition) => (
                  <button
                    aria-label={`${transition.label}: «${call.name}»`}
                    className={
                      transition.to === 'cancelled'
                        ? 'editor__remove'
                        : 'editor__move'
                    }
                    disabled={busy}
                    key={transition.to}
                    onClick={() => {
                      if (transition.confirm === undefined)
                        void move(call, transition)
                      else setPending({ call, transition })
                    }}
                    type="button"
                  >
                    {transition.label}
                  </button>
                ))}
              </div>
            )}

            {pending !== null && pending.call.id === call.id && (
              <div
                className="calls__confirm"
                role="group"
                aria-label="Confirmar"
              >
                <p>
                  {pending.transition.label} «{call.name}»?{' '}
                  {pending.transition.confirm}
                </p>
                <div className="editor__row-actions">
                  <button
                    className="editor__save"
                    disabled={busy}
                    onClick={() => void move(call, pending.transition)}
                    type="button"
                  >
                    Sí, {pending.transition.label.toLowerCase()}
                  </button>
                  <button
                    className="editor__move"
                    disabled={busy}
                    onClick={() => setPending(null)}
                    type="button"
                  >
                    No
                  </button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>

      {listNotice !== null && (
        <p
          className={
            listNotice.tone === 'saved' ? 'editor__saved' : 'editor__refused'
          }
          role={listNotice.tone === 'saved' ? 'status' : 'alert'}
        >
          {listNotice.text}
        </p>
      )}

      {!canWrite && (
        <p className="editor__hint">
          Tu rol es {ROLE_NAMES[role]}, así que podés ver las convocatorias
          publicadas y no crearlas, editarlas ni publicarlas: la base solo
          acepta esos cambios de la administración general.
        </p>
      )}

      {canWrite && (
        <form
          className="editor__form calls__form"
          onSubmit={(event) => {
            event.preventDefault()
            void onSubmit()
          }}
        >
          <div className="editor__block">
            <h2 className="editor__block-title">
              {editingName === null
                ? 'Nueva convocatoria'
                : `Editar «${editingName}»`}
            </h2>

            <p className="editor__field">
              <label htmlFor="calls-name">Nombre del torneo</label>
              <input
                id="calls-name"
                maxLength={CALL_NAME_MAX + 20}
                onChange={(event) => update({ name: event.target.value })}
                value={draft.name}
              />
            </p>

            <p className="editor__field">
              <label htmlFor="calls-competition">Competencia (opcional)</label>
              <select
                id="calls-competition"
                onChange={(event) =>
                  update({
                    competitionKey: event.target
                      .value as TournamentCallDraft['competitionKey'],
                  })
                }
                value={draft.competitionKey}
              >
                <option value="">Ninguna todavía</option>
                {COMPETITION_LABELS.map((competition) => (
                  <option key={competition.key} value={competition.key}>
                    {competition.label}
                  </option>
                ))}
              </select>
            </p>

            <p className="editor__field">
              <label htmlFor="calls-starts">Empieza (opcional)</label>
              <input
                id="calls-starts"
                onChange={(event) => update({ startsOn: event.target.value })}
                type="date"
                value={draft.startsOn}
              />
            </p>

            <fieldset className="calls__choices">
              <legend>Cabecera</legend>
              {(
                [
                  ['', 'A confirmar u otro lugar'],
                  ['bahia', VENUES.bahia],
                  ['poli', VENUES.poli],
                ] as const
              ).map(([value, label]) => (
                <label
                  className="calls__choice"
                  htmlFor={`calls-venue-${value || 'none'}`}
                  key={value || 'none'}
                >
                  <input
                    checked={draft.venue === value}
                    id={`calls-venue-${value || 'none'}`}
                    name="calls-venue"
                    onChange={() => update({ venue: value })}
                    type="radio"
                  />
                  {label}
                </label>
              ))}
            </fieldset>

            <p className="editor__field">
              <label htmlFor="calls-venue-note">
                Otro lugar o aclaración (opcional)
              </label>
              <input
                id="calls-venue-note"
                maxLength={CALL_VENUE_NOTE_MAX + 20}
                onChange={(event) => update({ venueNote: event.target.value })}
                value={draft.venueNote}
              />
            </p>

            <p className="editor__field">
              <label htmlFor="calls-closes">
                Cierre de inscripción (opcional)
              </label>
              <input
                id="calls-closes"
                onChange={(event) =>
                  update({ registrationClosesOn: event.target.value })
                }
                type="date"
                value={draft.registrationClosesOn}
              />
            </p>
          </div>

          <StructureFields
            draft={draft.structure}
            idPrefix="calls"
            onChange={(change) =>
              setDraft((current) => ({
                ...current,
                structure: { ...current.structure, ...change },
              }))
            }
          />

          {editing === null && (
            <p className="editor__hint">
              Los cupos por categoría y por posición se cargan después de
              guardar la convocatoria, con «Editar».
            </p>
          )}

          {shown.length > 0 && (
            <div className="editor__problems">
              <ul>
                {shown.map((problem) => (
                  <li key={problem.kind}>{problem.message}</li>
                ))}
              </ul>
            </div>
          )}

          {warnings.map((warning) => (
            <p className="calls__warning" key={warning}>
              {warning}
            </p>
          ))}

          <div className="editor__actions">
            <button
              className="editor__save"
              disabled={busy || problems.length > 0}
              type="submit"
            >
              {busy
                ? 'Guardando…'
                : editing === null
                  ? 'Guardar como borrador'
                  : 'Guardar los cambios'}
            </button>
            {editing !== null && (
              <button
                className="editor__move"
                disabled={busy}
                onClick={() => {
                  resetForm()
                  setFormNotice(null)
                }}
                type="button"
              >
                Cancelar la edición
              </button>
            )}
          </div>

          {formNotice !== null && (
            <p
              className={
                formNotice.tone === 'saved'
                  ? 'editor__saved'
                  : 'editor__refused'
              }
              role={formNotice.tone === 'saved' ? 'status' : 'alert'}
            >
              {formNotice.text}
            </p>
          )}
        </form>
      )}

      {canWrite && editing !== null && editingName !== null && (
        <QuotaRulesEditor
          idPrefix="calls-quota"
          key={editing}
          onChanged={readRules}
          ownerName={editingName}
          remove={removeRule}
          rules={rules.filter((rule) => rule.callId === editing)}
          save={(id, row, sortOrder) =>
            saveRule({ kind: 'call', id: editing }, id, row, sortOrder)
          }
          totalPlayers={
            rows.find((call) => call.id === editing)?.totalPlayers ?? null
          }
        />
      )}
    </section>
  )
}
