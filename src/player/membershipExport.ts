type CsvCell = string | number | null | undefined

export function membershipCsv(rows: readonly (readonly CsvCell[])[]): string {
  const escape = (cell: CsvCell) => {
    const value = String(cell ?? '')
    const safe =
      typeof cell === 'string' && /^(?:\s*[=+@-]|[\t\r\n])/.test(value)
        ? "'" + value
        : value
    return '"' + safe.replaceAll('"', '""') + '"'
  }
  return (
    '\ufeff' +
    rows.map((row) => row.map(escape).join(',')).join('\r\n') +
    '\r\n'
  )
}
