import { useState } from 'react'
import { loadMemberDirectory } from '../player/memberDirectoryQueries'
import { membershipCsv } from '../player/membershipExport'
import { SPORT_LEVELS, sportPositionLabels } from '../player/sportLevels'

const HEADERS = [
  'Nombre',
  'Documento',
  'Fecha de nacimiento',
  'Correo electrónico',
  'Teléfono',
  'Posición deportiva',
  'Nivel deportivo',
  'Se anota como',
  'Suplente si no hay cupo',
  'Quiere ser árbitro',
  'Quiere ser mesa',
  'Torneo declarado',
  'Torneo activo',
  'Declaró ser socio',
  'Socio activo',
  'Cuota social (ARS)',
  'Temporada de cuenta',
  'Competencia de cuenta',
  ...[1, 2, 3].flatMap((number) => [
    `Pago ${number} (ARS)`,
    `Medio de pago ${number}`,
    `Fecha de pago ${number}`,
  ]),
  'Saldo pendiente (ARS)',
  'Vencimiento',
]

const tournamentNames: Record<string, string> = {
  beer: 'Beer League',
  wubl: 'Women’s Beer League',
  both: 'Ambos torneos',
  none: 'Ningún torneo',
}
const roleNames: Record<string, string> = {
  player: 'Jugador',
  substitute: 'Suplente',
}
const amount = (cents: number | null) =>
  cents == null ? '' : (cents / 100).toFixed(2)
const yesNo = (value: boolean | null) =>
  value == null ? '' : value ? 'Sí' : 'No'

export function MemberDirectoryExport() {
  const [status, setStatus] = useState<'idle' | 'loading' | 'failed'>('idle')

  async function download() {
    setStatus('loading')
    try {
      const directory = await loadMemberDirectory()
      const rows = directory.map((member) => [
        member.full_name,
        member.document,
        member.birth_date,
        member.email,
        member.phone,
        sportPositionLabels(member.sport_position),
        SPORT_LEVELS.find((level) => level.value === member.sport_level)
          ?.label ?? member.sport_level,
        roleNames[member.registration_role] ?? '',
        member.registration_role === 'player'
          ? yesNo(member.substitute_if_full)
          : '',
        yesNo(member.wants_referee),
        yesNo(member.wants_table),
        tournamentNames[member.declared_tournament] ?? '',
        member.active_tournaments,
        yesNo(member.declared_member),
        member.player_id ? yesNo(member.membership_active) : '',
        amount(member.fee_cents),
        member.season_year,
        member.competition,
        ...[0, 1, 2].flatMap((index) => [
          amount(member.payments_cents?.[index] ?? null),
          member.payment_methods?.[index],
          member.payment_dates?.[index],
        ]),
        amount(member.balance_cents),
        member.due_on,
      ])
      const url = URL.createObjectURL(
        new Blob([membershipCsv([HEADERS, ...rows])], {
          type: 'text/csv;charset=utf-8',
        }),
      )
      const link = document.createElement('a')
      link.href = url
      link.download = 'cuentas-corrientes-beerleague.csv'
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      setStatus('idle')
    } catch {
      setStatus('failed')
    }
  }

  return (
    <div>
      <button
        type="button"
        className="player-action"
        disabled={status === 'loading'}
        onClick={() => void download()}
      >
        {status === 'loading' ? 'Preparando CSV…' : 'Exportar CSV'}
      </button>
      {status === 'failed' && (
        <p role="alert">No pudimos exportar las cuentas corrientes.</p>
      )}
    </div>
  )
}
