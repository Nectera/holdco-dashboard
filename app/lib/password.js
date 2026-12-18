import { createHash, randomBytes, scrypt, timingSafeEqual } from 'crypto'
import { promisify } from 'util'

const scryptAsync = promisify(scrypt)
const SCRYPT_KEYLEN = 32
const SCRYPT_OPTIONS = { N: 16384, r: 8, p: 1 }
const LEGACY_SALT = 'nectera_salt_2026'

export function legacySha256(password) {
  return createHash('sha256').update(String(password) + LEGACY_SALT).digest('hex')
}

export async function hashPassword(password) {
  const salt = randomBytes(16)
  const derived = await scryptAsync(String(password), salt, SCRYPT_KEYLEN, SCRYPT_OPTIONS)
  return `scrypt$${salt.toString('hex')}$${derived.toString('hex')}`
}

function verifyLegacy(password, stored) {
  const actual = legacySha256(password)
  const left = Buffer.from(actual, 'utf8')
  const right = Buffer.from(String(stored), 'utf8')
  if (left.length !== right.length) return false
  return timingSafeEqual(left, right)
}

async function verifyScrypt(password, stored) {
  const parts = String(stored).split('$')
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false
  const salt = Buffer.from(parts[1], 'hex')
  const expected = Buffer.from(parts[2], 'hex')
  if (salt.length !== 16 || expected.length !== SCRYPT_KEYLEN) return false
  const actual = await scryptAsync(String(password), salt, expected.length, SCRYPT_OPTIONS)
  if (actual.length !== expected.length) return false
  return timingSafeEqual(actual, expected)
}

/**
 * Verify a stored password hash.
 * Existing SHA-256 hashes still succeed and report needsUpgrade so login can
 * rewrite them as scrypt without forcing a reset.
 */
export async function verifyPassword(password, stored) {
  if (typeof password !== 'string' || typeof stored !== 'string' || !stored) {
    return { ok: false, needsUpgrade: false }
  }
  if (stored.startsWith('scrypt$')) {
    const ok = await verifyScrypt(password, stored)
    return { ok, needsUpgrade: false }
  }
  const ok = verifyLegacy(password, stored)
  return { ok, needsUpgrade: ok }
}
