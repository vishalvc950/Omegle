import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BanManager,
  FloodRateLimiter,
  RETENTION_DAYS,
  computeRetainUntilIso,
  getGrievanceSlaHours,
  hashIdentifier,
} from './safety';

test('hashIdentifier produces deterministic non-plaintext HMAC-SHA256 digest', () => {
  const h1 = hashIdentifier('192.168.1.42', 'secret-salt');
  const h2 = hashIdentifier('192.168.1.42', 'secret-salt');
  const h3 = hashIdentifier('192.168.1.42', 'different-salt');
  assert.equal(h1, h2);
  assert.notEqual(h1, h3);
  assert.equal(h1.length, 64);
  assert.ok(!h1.includes('192.168'));
});

test('FloodRateLimiter blocks rapid message spam and sets cooldown', () => {
  const limiter = new FloodRateLimiter(3, 5000, 4000);
  const t0 = 1_000_000;
  assert.equal(limiter.check('user1', t0).allowed, true);
  assert.equal(limiter.check('user1', t0 + 100).allowed, true);
  assert.equal(limiter.check('user1', t0 + 200).allowed, true);

  const blocked = limiter.check('user1', t0 + 300);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.floodStrikes, 1);
  assert.equal(blocked.retryAfterMs, 4000);

  // After cooldown and window expire, user can send again
  const recovered = limiter.check('user1', t0 + 6000);
  assert.equal(recovered.allowed, true);
});

test('BanManager escalates strikes from shadowban -> temp_banned -> perm_banned', () => {
  const bm = new BanManager();
  const now = 1_700_000_000_000;

  // 1st mild strike: no ban yet
  const r1 = bm.recordOffense({ ipHash: 'ip1', fingerprintHash: 'fp1', weight: 1, reason: 'spam', now });
  assert.equal(r1, null);
  assert.equal(bm.getActiveBan('ip1', 'fp1', now), null);

  // 2nd strike: shadowban
  const r2 = bm.recordOffense({ ipHash: 'ip1', fingerprintHash: 'fp1', weight: 1, reason: 'spam', now });
  assert.equal(r2?.status, 'shadowbanned');
  assert.equal(bm.isShadowbanned('ip1', 'fp1', now), true);

  // 3rd strike: 24h temp ban
  const r3 = bm.recordOffense({ ipHash: 'ip1', fingerprintHash: 'fp1', weight: 1, reason: 'abuse', now });
  assert.equal(r3?.status, 'temp_banned');
  assert.equal(bm.getActiveBan('ip1', 'fp1', now)?.status, 'temp_banned');

  // Critical weight (5): immediate permanent ban
  const rCrit = bm.recordOffense({ ipHash: 'ip2', fingerprintHash: 'fp2', weight: 5, reason: 'underage/csam', now });
  assert.equal(rCrit?.status, 'perm_banned');
  assert.equal(rCrit?.expiresAt, null);
});

test('BanManager blocks re-matching between reported pairs', () => {
  const bm = new BanManager();
  bm.blockPair('hashA', 'hashB');
  assert.equal(bm.isPairBlocked('hashA', 'hashB'), true);
  assert.equal(bm.isPairBlocked('hashB', 'hashA'), true);
  assert.equal(bm.isPairBlocked('hashA', 'hashC'), false);
});

test('180-day retention calculation and IT Rules SLA hours are accurate', () => {
  const now = Date.UTC(2026, 0, 1);
  const retainIso = computeRetainUntilIso(now);
  const diffDays = (Date.parse(retainIso) - now) / (24 * 60 * 60 * 1000);
  assert.equal(diffDays, RETENTION_DAYS);
  assert.equal(RETENTION_DAYS, 180);

  assert.equal(getGrievanceSlaHours('non_consensual_intimate'), 24);
  assert.equal(getGrievanceSlaHours('impersonation'), 24);
  assert.equal(getGrievanceSlaHours('csam_minor_safety'), 24);
  assert.equal(getGrievanceSlaHours('harassment_defamation'), 72);
});
