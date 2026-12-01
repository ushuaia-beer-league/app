import { useCallback, useState, type FormEvent } from 'react'
import type { Tables } from '../data/database.types'
import {
  loadMembershipEditor,
  saveLeagueMembership,
  saveMembershipPaymentDetails,
} from '../player/memberDirectoryQueries'
import { usePlayerResource } from '../player/usePlayerResource'

type Statement = Tables<'membership_statements'>
type Details = Awaited<ReturnType<typeof loadMembershipEditor>>

export function MembershipDetailsEditor({
  statement,
  playerId,
  name,
  onClose,
}: {
  statement: Statement | null
  playerId: string | null
  name: string
  onClose: () => void
}) {
  const id = statement?.id ?? null
  const load = useCallback(
    () => loadMembershipEditor(id, playerId),
    [id, playerId],
  )
  const { data, failed, reload } = usePlayerResource(load)
  return (
    <section className="player-card">
      <h2>{name}</h2>
      {failed && (
        <>
          <p role="alert">No pudimos cargar los datos.</p>
          <button type="button" className="player-action" onClick={reload}>
            Reintentar
          </button>
        </>
      )}
      {!data && !failed && <p role="status">Cargando datos…</p>}
      {data && playerId && (
        <MembershipForm playerId={playerId} details={data} />
      )}
      {data && statement && (
        <PaymentForm statement={statement} details={data} />
      )}
      <button
        type="button"
        className="player-action player-action--quiet"
        onClick={onClose}
      >
        Cerrar edición
      </button>
    </section>
  )
}

function MembershipForm({
  playerId,
  details,
}: {
  playerId: string
  details: Details
}) {
  const [active, setActive] = useState(details.membership_active)
  const [status, setStatus] = useState<'idle' | 'busy' | 'saved' | 'failed'>(
    'idle',
  )
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const input = new FormData(event.currentTarget).get('fee')
    const fee = active && input ? Math.round(Number(input) * 100) : null
    setStatus('busy')
    try {
      await saveLeagueMembership(playerId, active, fee)
      setStatus('saved')
    } catch {
      setStatus('failed')
    }
  }
  return (
    <form className="player-card" onSubmit={submit}>
      <h3>Membresía</h3>
      <label className="player-checkbox">
        <input
          type="checkbox"
          checked={active}
          disabled={status === 'busy'}
          onChange={(event) => {
            setActive(event.target.checked)
            setStatus('idle')
          }}
        />{' '}
        Socio activo
      </label>
      {active && (
        <label>
          Cuota social (ARS)
          <input
            name="fee"
            type="number"
            step="0.01"
            min="0.01"
            max="21474836.47"
            defaultValue={details.fee_cents ? details.fee_cents / 100 : ''}
            disabled={status === 'busy'}
            onChange={() => setStatus('idle')}
          />
        </label>
      )}
      <button
        type="submit"
        className="player-action"
        disabled={status === 'busy'}
      >
        Guardar membresía
      </button>
      {status === 'saved' && <p role="status">Membresía guardada.</p>}
      {status === 'failed' && (
        <p role="alert">No pudimos guardar la membresía.</p>
      )}
    </form>
  )
}

function PaymentForm({
  statement,
  details,
}: {
  statement: Statement
  details: Details
}) {
  const [status, setStatus] = useState<'idle' | 'busy' | 'saved' | 'failed'>(
    'idle',
  )
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const methods = statement.payments_cents.map(
      (_, index) => String(fields.get(`method-${index}`) ?? '').trim() || null,
    )
    const dates = statement.payments_cents.map(
      (_, index) => String(fields.get(`date-${index}`) ?? '') || null,
    )
    setStatus('busy')
    try {
      await saveMembershipPaymentDetails(
        statement.id,
        methods,
        dates,
        String(fields.get('dueOn') ?? ''),
      )
      setStatus('saved')
    } catch {
      setStatus('failed')
    }
  }
  return (
    <form className="player-card" onSubmit={submit}>
      <h3>Pagos y vencimiento</h3>
      {statement.payments_cents.map((amount, index) => (
        <fieldset
          className="player-card"
          key={index}
          disabled={status === 'busy'}
        >
          <legend>
            Pago {index + 1} ·{' '}
            {new Intl.NumberFormat('es-AR', {
              style: 'currency',
              currency: 'ARS',
            }).format(amount / 100)}
          </legend>
          <label>
            Medio de pago
            <input
              name={`method-${index}`}
              maxLength={60}
              defaultValue={details.payment_methods?.[index] ?? ''}
            />
          </label>
          <label>
            Fecha de pago
            <input
              name={`date-${index}`}
              type="date"
              defaultValue={details.payment_dates?.[index] ?? ''}
            />
          </label>
        </fieldset>
      ))}
      <label>
        Vencimiento
        <input
          name="dueOn"
          type="date"
          defaultValue={details.due_on ?? ''}
          disabled={status === 'busy'}
        />
      </label>
      <button
        type="submit"
        className="player-action"
        disabled={status === 'busy'}
      >
        Guardar pagos y vencimiento
      </button>
      {status === 'saved' && <p role="status">Datos de pago guardados.</p>}
      {status === 'failed' && (
        <p role="alert">No pudimos guardar los datos del pago.</p>
      )}
    </form>
  )
}
