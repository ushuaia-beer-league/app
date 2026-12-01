import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  COMPETITION_LABELS,
  competitionLabel,
} from '../components/competitions'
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
import { CALL_NAME_MAX } from './tournamentCallsDraft'
import { structureFacts } from './tournamentStructureDraft'
import {
  launchTournamentCall,
  loadTournamentTemplates,
  removeTournamentTemplate,
  saveTournamentTemplate,
} from './tournamentTemplateQueries'
import {
  draftFromTemplate,
  emptyTemplateDraft,
  sortedTemplates,
  templateProblems,
  templateRow,
  templateWarnings,
  type TournamentTemplateDraft,
  type TournamentTemplateRecord,
  type TournamentTemplateRow,
} from './tournamentTemplatesDraft'
import type { AdminRole } from './useAdminSession'
import './contentPanel.css'
import './TournamentCallsScreen.css'

export interface TournamentTemplatesScreenProps {
  role: AdminRole
  /**
   * How templates and their quotas reach the database. Props so the screen
   * can be driven by fakes; row level security enforces the same rules.
   */
  load?: () => Promise<Result<TournamentTemplateRecord[]>>
  save?: (
    id: string | null,
    row: TournamentTemplateRow,
  ) => Promise<Result<null>>
  remove?: (id: string) => Promise<Result<null>>
  launch?: (templateId: string) => Promise<Result<string>>
  loadRules?: () => Promise<Result<QuotaRuleRecord[]>>
  saveRule?: (
    owner: QuotaOwner,
    id: string | null,
    row: QuotaRuleRow,
    sortOrder: number,
  ) => Promise<Result<null>>
  removeRule?: (id: string) => Promise<Result<null>>
}

type Notice = { tone: 'saved' | 'refused'; text: string }

/**
 * Plantillas de torneo: a tournament's structure kept for reuse.
 *
 * A template holds what a call would carry (size, teams, goalkeepers, gender
 * condition, deposit, fee) and its quotas. «Lanzar convocatoria desde
 * plantilla» copies all of it into a new draft call in one step. It is a copy:
 * editing or removing the template afterwards never changes a call, published
 * or not, which is the point of keeping them apart.
 *
 * The general administrator's alone. Any other role gets an explanation, and
 * the screen does not even ask the database, which would answer nothing.
 */
export function TournamentTemplatesScreen({
  role,
  load = loadTournamentTemplates,
  save = saveTournamentTemplate,
  remove = removeTournamentTemplate,
  launch = launchTournamentCall,
  loadRules = loadQuotaRules,
  saveRule = saveQuotaRule,
  removeRule = removeQuotaRule,
}: TournamentTemplatesScreenProps) {
  const canWrite = role === 'general_administrator'

  const [templates, setTemplates] = useState<
    readonly TournamentTemplateRecord[] | null
  >(null)
  const [because, setBecause] = useState<string | null>(null)
  const [rules, setRules] = useState<readonly QuotaRuleRecord[]>([])
  const [rulesBecause, setRulesBecause] = useState<string | null>(null)
  const [editing, setEditing] = useState<string | null>(null)
  const [draft, setDraft] =
    useState<TournamentTemplateDraft>(emptyTemplateDraft)
  const [busy, setBusy] = useState(false)
  const [formNotice, setFormNotice] = useState<Notice | null>(null)
  const [listNotice, setListNotice] = useState<
    (Notice & { launched?: boolean }) | null
  >(null)
  const [removing, setRemoving] = useState<string | null>(null)

  const read = useCallback(async () => {
    const result = await load()
    if (result.ok) {
      setTemplates(result.data)
      setBecause(null)
    } else {
      setBecause(result.because)
    }
  }, [load])

  const readRules = useCallback(async () => {
    const result = await loadRules()
    if (result.ok) {
      setRules(result.data)
      setRulesBecause(null)
    } else {
      setRulesBecause(result.because)
    }
  }, [loadRules])

  useEffect(() => {
    if (!canWrite) return
    let current = true
    void Promise.all([load(), loadRules()]).then(([loaded, ruled]) => {
      if (!current) return
      if (loaded.ok) setTemplates(loaded.data)
      else setBecause(loaded.because)
      if (ruled.ok) setRules(ruled.data)
      else setRulesBecause(ruled.because)
    })
    return () => {
      current = false
    }
  }, [canWrite, load, loadRules])

  const header = (
    <header className="editor__header">
      <h1 className="editor__title">Plantillas de torneo</h1>
      <p className="editor__hint">
        Una plantilla guarda la estructura de un torneo que se repite: el total
        de jugadores, los equipos, los arqueros suplentes, la modalidad, la
        seña, el costo y los cupos por categoría y por posición.
      </p>
      <p className="editor__hint">
        «Lanzar convocatoria desde plantilla» crea una convocatoria en borrador
        con una copia de todo eso. Cambiar o quitar la plantilla después no
        cambia las convocatorias que ya se lanzaron.
      </p>
      <Link className="admin__help" to="/admin/manual#convocatorias">
        ¿Cómo funciona?
      </Link>
    </header>
  )

  if (!canWrite) {
    return (
      <section className="calls">
        {header}
        <p className="editor__hint">
          Tu rol es {ROLE_NAMES[role]}, así que no podés ver ni usar las
          plantillas: la base solo se las muestra a la administración general.
        </p>
      </section>
    )
  }

  if (templates === null) {
    return (
      <section className="calls">
        {header}
        {because === null ? (
          <p className="editor__waiting" aria-live="polite">
            Cargando las plantillas…
          </p>
        ) : (
          <div className="editor__refused" role="alert">
            <p>No pudimos leer las plantillas: {because}</p>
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

  const rows = sortedTemplates(templates)
  const problems = templateProblems(draft)
  const warnings = templateWarnings(draft)
  const editingTemplate = rows.find((template) => template.id === editing)
  const shown = problems.filter((problem) => problem.kind !== 'name-missing')

  const resetForm = () => {
    setEditing(null)
    setDraft(emptyTemplateDraft())
  }

  const quotasOf = (templateId: string) => {
    const summary = rulesSummary(
      rules.filter((rule) => rule.templateId === templateId),
    )
    return summary === null ? 'Sin cupos' : `Cupos: ${summary}`
  }

  const onSubmit = async () => {
    const row = templateRow(draft)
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
            ? 'Guardamos la plantilla. Para cargarle cupos, tocá «Editar».'
            : 'Guardamos los cambios de la plantilla.',
      })
      resetForm()
    } else {
      setFormNotice({
        tone: 'refused',
        text: `No pudimos guardar la plantilla: ${result.because} Lo que cargaste sigue en pantalla.`,
      })
    }
    setBusy(false)
  }

  const onLaunch = async (template: TournamentTemplateRecord) => {
    setBusy(true)
    setListNotice(null)
    const result = await launch(template.id)
    setListNotice(
      result.ok
        ? {
            tone: 'saved',
            launched: true,
            text: `Creamos la convocatoria «${template.name}» en borrador, con la estructura y los cupos de la plantilla. Falta completar la fecha y el lugar, y publicarla.`,
          }
        : {
            tone: 'refused',
            text: `No pudimos lanzar la convocatoria desde «${template.name}»: ${result.because}`,
          },
    )
    setBusy(false)
  }

  const onRemove = async (template: TournamentTemplateRecord) => {
    setBusy(true)
    setRemoving(null)
    setListNotice(null)
    const result = await remove(template.id)
    if (result.ok) {
      await Promise.all([read(), readRules()])
      if (editing === template.id) resetForm()
      setListNotice({
        tone: 'saved',
        text: `Quitamos la plantilla «${template.name}». Las convocatorias lanzadas desde ella siguen igual.`,
      })
    } else {
      setListNotice({
        tone: 'refused',
        text: `No pudimos quitar «${template.name}»: ${result.because}`,
      })
    }
    setBusy(false)
  }

  return (
    <section className="calls">
      {header}

      {because !== null && (
        <p className="editor__refused" role="alert">
          No pudimos volver a leer las plantillas: {because}
        </p>
      )}
      {rulesBecause !== null && (
        <p className="editor__refused" role="alert">
          No pudimos leer los cupos: {rulesBecause}
        </p>
      )}

      {rows.length === 0 && (
        <p className="editor__count">
          Todavía no hay plantillas. Las convocatorias se pueden crear igual,
          una por una.
        </p>
      )}

      <ul className="editor__rows">
        {rows.map((template) => (
          <li className="editor__row" key={template.id}>
            <div className="editor__row-head">
              <span className="editor__row-title">{template.name}</span>
              {template.competitionKey !== null && (
                <span className="editor__chip">
                  {competitionLabel(template.competitionKey)}
                </span>
              )}
            </div>
            <p className="calls__facts">
              {structureFacts(template).join(' · ')}
            </p>
            <p className="calls__facts">{quotasOf(template.id)}</p>

            <div className="editor__row-actions">
              <button
                aria-label={`Lanzar convocatoria desde «${template.name}»`}
                className="editor__save"
                disabled={busy}
                onClick={() => void onLaunch(template)}
                type="button"
              >
                Lanzar convocatoria desde plantilla
              </button>
              <button
                aria-label={`Editar «${template.name}»`}
                className="editor__move"
                disabled={busy}
                onClick={() => {
                  setFormNotice(null)
                  setEditing(template.id)
                  setDraft(draftFromTemplate(template))
                }}
                type="button"
              >
                Editar
              </button>
              <button
                aria-label={`Quitar «${template.name}»`}
                className="editor__remove"
                disabled={busy}
                onClick={() => setRemoving(template.id)}
                type="button"
              >
                Quitar
              </button>
            </div>

            {removing === template.id && (
              <div
                className="calls__confirm"
                role="group"
                aria-label="Confirmar"
              >
                <p>
                  ¿Quitar la plantilla «{template.name}» y sus cupos? Las
                  convocatorias que ya se lanzaron desde ella no cambian.
                </p>
                <div className="editor__row-actions">
                  <button
                    className="editor__save"
                    disabled={busy}
                    onClick={() => void onRemove(template)}
                    type="button"
                  >
                    Sí, quitar la plantilla
                  </button>
                  <button
                    className="editor__move"
                    disabled={busy}
                    onClick={() => setRemoving(null)}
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
        <div
          className={
            listNotice.tone === 'saved' ? 'editor__saved' : 'editor__refused'
          }
          role={listNotice.tone === 'saved' ? 'status' : 'alert'}
        >
          <p>{listNotice.text}</p>
          {listNotice.launched && (
            <Link to="/admin/convocatorias">Ir a Convocatorias</Link>
          )}
        </div>
      )}

      <form
        className="editor__form calls__form"
        onSubmit={(event) => {
          event.preventDefault()
          void onSubmit()
        }}
      >
        <div className="editor__block">
          <h2 className="editor__block-title">
            {editingTemplate === undefined
              ? 'Nueva plantilla'
              : `Editar «${editingTemplate.name}»`}
          </h2>

          <p className="editor__field">
            <label htmlFor="templates-name">Nombre de la plantilla</label>
            <input
              id="templates-name"
              maxLength={CALL_NAME_MAX + 20}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  name: event.target.value,
                }))
              }
              value={draft.name}
            />
          </p>

          <p className="editor__field">
            <label htmlFor="templates-competition">
              Competencia (opcional)
            </label>
            <select
              id="templates-competition"
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  competitionKey: event.target
                    .value as TournamentTemplateDraft['competitionKey'],
                }))
              }
              value={draft.competitionKey}
            >
              <option value="">Ninguna</option>
              {COMPETITION_LABELS.map((competition) => (
                <option key={competition.key} value={competition.key}>
                  {competition.label}
                </option>
              ))}
            </select>
          </p>
        </div>

        <StructureFields
          draft={draft.structure}
          idPrefix="templates"
          onChange={(change) =>
            setDraft((current) => ({
              ...current,
              structure: { ...current.structure, ...change },
            }))
          }
        />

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
                ? 'Guardar la plantilla'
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
              formNotice.tone === 'saved' ? 'editor__saved' : 'editor__refused'
            }
            role={formNotice.tone === 'saved' ? 'status' : 'alert'}
          >
            {formNotice.text}
          </p>
        )}
      </form>

      {editingTemplate !== undefined && (
        <QuotaRulesEditor
          idPrefix="templates-quota"
          key={editingTemplate.id}
          onChanged={readRules}
          ownerName={editingTemplate.name}
          remove={removeRule}
          rules={rules.filter((rule) => rule.templateId === editingTemplate.id)}
          save={(id, row, sortOrder) =>
            saveRule(
              { kind: 'template', id: editingTemplate.id },
              id,
              row,
              sortOrder,
            )
          }
          totalPlayers={editingTemplate.totalPlayers}
        />
      )}
    </section>
  )
}
