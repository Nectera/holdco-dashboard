import { hashPassword, verifyPassword } from './password.js'

export function toPublicUser(user) {
  if (!user) return null
  return {
    id: user.id,
    name: user.name ?? '',
    username: user.username ?? '',
    role: user.role ?? 'member',
    email: user.email ?? '',
  }
}

let dummyHashPromise
function dummyHash() {
  if (!dummyHashPromise) dummyHashPromise = hashPassword('nectera-timing-pad')
  return dummyHashPromise
}

/**
 * Check credentials and, on a successful legacy SHA-256 match, return a new
 * scrypt hash for the caller to persist. A failed upgrade write must not
 * block the login.
 */
export async function authenticateCredentials({ identifier, password, findUser, saveHash }) {
  const normalized = String(identifier || '').trim()
  if (!normalized || typeof password !== 'string' || password.length === 0 || password.length > 256 || normalized.length > 255) {
    return { ok: false, error: 'Invalid username or password' }
  }

  const user = await findUser(normalized)
  if (!user || typeof user.password_hash !== 'string' || !user.password_hash) {
    await verifyPassword(password, await dummyHash())
    return { ok: false, error: 'Invalid username or password' }
  }

  const result = await verifyPassword(password, user.password_hash)
  if (!result.ok) {
    if (!user.password_hash.startsWith('scrypt$')) {
      await verifyPassword(password, await dummyHash())
    }
    return { ok: false, error: 'Invalid username or password' }
  }

  if (result.needsUpgrade && saveHash) {
    try {
      const upgraded = await hashPassword(password)
      await saveHash(user.id, upgraded)
    } catch (err) {
      console.error('Password hash upgrade failed:', err?.message || err)
    }
  }

  return { ok: true, user: toPublicUser(user) }
}
