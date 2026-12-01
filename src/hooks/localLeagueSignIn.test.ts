import { describe, expect, it } from 'vitest'
import { localLeagueSignIn } from './localLeagueSignIn'

describe('local league sign-in', () => {
  const env = {
    DEV: true,
    VITE_LOCAL_TEST_SIGN_IN: 'true',
    VITE_SUPABASE_URL: 'http://127.0.0.1:55321',
  }

  it('uses the demo account for each local screen', () => {
    expect(localLeagueSignIn('admin', 'localhost', env)).toBe(
      'http://localhost:5186/entrar/admin',
    )
    expect(localLeagueSignIn('mi-cuenta', '127.0.0.1', env)).toBe(
      'http://localhost:5186/entrar/jugador',
    )
  })

  it('requires explicit development opt-in and a loopback frontend and API', () => {
    expect(
      localLeagueSignIn('admin', 'localhost', { ...env, DEV: false }),
    ).toBeNull()
    expect(
      localLeagueSignIn('admin', 'localhost', {
        ...env,
        VITE_LOCAL_TEST_SIGN_IN: undefined,
      }),
    ).toBeNull()
    expect(localLeagueSignIn('admin', 'ubl.com.ar', env)).toBeNull()
    expect(
      localLeagueSignIn('admin', 'localhost', {
        ...env,
        VITE_SUPABASE_URL: 'https://example.supabase.co',
      }),
    ).toBeNull()
    expect(
      localLeagueSignIn('admin', 'localhost', {
        ...env,
        VITE_SUPABASE_URL: 'invalid',
      }),
    ).toBeNull()
  })
})
