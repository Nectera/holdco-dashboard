import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'crypto'
import { hashPassword, legacySha256, verifyPassword } from '../app/lib/password.js'
import { authenticateCredentials, toPublicUser } from '../app/lib/user-auth.js'

describe('password hashing', { concurrency: 1 }, () => {
  test('scrypt hashes use a random 16-byte salt and verify with timing-safe compare', async () => {
    const first = await hashPassword('correct horse')
    const second = await hashPassword('correct horse')
    assert.match(first, /^scrypt\$[0-9a-f]+\$[0-9a-f]+$/)
    assert.equal(Buffer.from(first.split('$')[1], 'hex').length, 16)
    assert.notEqual(first, second)
    assert.ok(first.length < 255)

    const ok = await verifyPassword('correct horse', first)
    assert.deepEqual(ok, { ok: true, needsUpgrade: false })
    const bad = await verifyPassword('wrong horse', first)
    assert.deepEqual(bad, { ok: false, needsUpgrade: false })
    const malformed = await verifyPassword('correct horse', 'scrypt$zz$not-hex')
    assert.equal(malformed.ok, false)
  })

  test('legacy SHA-256 hashes still verify and are marked for upgrade', async () => {
    const legacy = legacySha256('existing-password')
    assert.equal(legacy, createHash('sha256').update('existing-password' + 'nectera_salt_2026').digest('hex'))

    const ok = await verifyPassword('existing-password', legacy)
    assert.deepEqual(ok, { ok: true, needsUpgrade: true })
    const bad = await verifyPassword('nope', legacy)
    assert.deepEqual(bad, { ok: false, needsUpgrade: false })
    const short = await verifyPassword('existing-password', 'abc')
    assert.equal(short.ok, false)
  })

  test('a successful legacy login upgrades the stored hash to scrypt without a reset', async () => {
    const legacy = legacySha256('shared-secret')
    let stored = legacy
    const saves = []
    const user = {
      id: 2,
      name: 'Jenna',
      username: 'jenna',
      role: 'admin',
      email: 'jenna@example.com',
      password_hash: stored,
    }

    const first = await authenticateCredentials({
      identifier: 'jenna',
      password: 'shared-secret',
      findUser: async () => ({ ...user, password_hash: stored }),
      saveHash: async (id, hash) => {
        saves.push({ id, hash })
        stored = hash
      },
    })

    assert.equal(first.ok, true)
    assert.equal(first.user.password_hash, undefined)
    assert.deepEqual(Object.keys(first.user).sort(), ['email', 'id', 'name', 'role', 'username'])
    assert.equal(saves.length, 1)
    assert.equal(saves[0].id, 2)
    assert.match(saves[0].hash, /^scrypt\$/)

    const upgraded = await verifyPassword('shared-secret', stored)
    assert.deepEqual(upgraded, { ok: true, needsUpgrade: false })

    const second = await authenticateCredentials({
      identifier: 'Jenna',
      password: 'shared-secret',
      findUser: async () => ({ ...user, password_hash: stored }),
      saveHash: async () => { throw new Error('should not upgrade a scrypt hash') },
    })
    assert.equal(second.ok, true)
  })

  test('failed login does not upgrade, and a failed upgrade write still signs the user in', async () => {
    const legacy = legacySha256('shared-secret')
    let saved = false
    const rejected = await authenticateCredentials({
      identifier: 'cody',
      password: 'wrong',
      findUser: async () => ({ id: 1, name: 'Cody', username: 'cody', role: 'admin', email: 'c@x.com', password_hash: legacy }),
      saveHash: async () => { saved = true },
    })
    assert.equal(rejected.ok, false)
    assert.equal(saved, false)

    const missing = await authenticateCredentials({
      identifier: 'nobody',
      password: 'wrong',
      findUser: async () => null,
      saveHash: async () => { throw new Error('no write') },
    })
    assert.equal(missing.ok, false)

    const upgradeFailed = await authenticateCredentials({
      identifier: 'cody',
      password: 'shared-secret',
      findUser: async () => ({ id: 1, name: 'Cody', username: 'cody', role: 'admin', email: 'c@x.com', password_hash: legacy }),
      saveHash: async () => { throw new Error('database unavailable') },
    })
    assert.equal(upgradeFailed.ok, true)
    assert.equal(upgradeFailed.user.name, 'Cody')
    assert.equal(toPublicUser({ ...upgradeFailed.user, password_hash: 'secret', access_token: 'nope' }).password_hash, undefined)
  })
})
