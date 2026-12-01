const LOOPBACK_HOSTS = ['localhost', '127.0.0.1']

/** Enable the fixture accounts only against a loopback development stack. */
export function localLeagueSignIn(
  destination: 'admin' | 'mi-cuenta',
  hostname: string,
  env: {
    DEV: boolean
    VITE_LOCAL_TEST_SIGN_IN?: string
    VITE_SUPABASE_URL?: string
  },
): string | null {
  if (
    !env.DEV ||
    env.VITE_LOCAL_TEST_SIGN_IN !== 'true' ||
    !LOOPBACK_HOSTS.includes(hostname)
  )
    return null

  try {
    const api = new URL(env.VITE_SUPABASE_URL ?? '')
    if (api.protocol !== 'http:' || !LOOPBACK_HOSTS.includes(api.hostname))
      return null
  } catch {
    return null
  }

  const account = destination === 'admin' ? 'admin' : 'jugador'
  return `http://localhost:5186/entrar/${account}`
}
