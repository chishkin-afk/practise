/** Recover only a missing local installation, never an invalid OAuth token. */
export function installationRecovery(error: unknown, isAdmin: boolean): 'install' | 'administrator' | null {
  if (!error || typeof error !== 'object') return null
  const response = error as { statusCode?: unknown, data?: unknown }
  if (response.statusCode !== 401 || !response.data || typeof response.data !== 'object') return null
  const body = response.data as { error?: unknown }
  if (body.error !== 'Application is not installed on this portal') return null
  return isAdmin ? 'install' : 'administrator'
}
