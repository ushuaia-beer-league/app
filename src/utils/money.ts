/**
 * An amount stored in cents, said in Argentine pesos.
 *
 * The same format the membership statements use: the Argentine locale for
 * Spanish and the reader's own for the other languages, which keeps the peso
 * sign and only changes the separators.
 */
export function formatPesos(cents: number, language = 'es'): string {
  return new Intl.NumberFormat(language === 'es' ? 'es-AR' : language, {
    style: 'currency',
    currency: 'ARS',
  }).format(cents / 100)
}
