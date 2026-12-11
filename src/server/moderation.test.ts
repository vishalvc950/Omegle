import test from 'node:test';
import assert from 'node:assert/strict';
import { moderateMessage } from './moderation';

test('allows normal friendly messages unchanged', () => {
  const res = moderateMessage('hey! what indie games are you playing lately?');
  assert.equal(res.action, 'allow');
  assert.equal(res.category, 'clean');
  assert.equal(res.sanitizedText, 'hey! what indie games are you playing lately?');
  assert.equal(res.severity, 0);
});

test('masks mild profanity before broadcast', () => {
  const res = moderateMessage('that boss fight was fucking hard');
  assert.equal(res.action, 'mask');
  assert.equal(res.category, 'profanity_or_slur');
  assert.equal(res.sanitizedText, 'that boss fight was f*****g hard');
  assert.equal(res.severity, 1);
});

test('hard-blocks severe slurs with strike severity', () => {
  const res = moderateMessage('you are a total chutiya');
  assert.equal(res.action, 'block');
  assert.equal(res.category, 'profanity_or_slur');
  assert.equal(res.severity, 2);
});

test('hard-blocks CSAM/explicit minor keywords with critical severity 3', () => {
  const res = moderateMessage('send underage nude pics');
  assert.equal(res.action, 'block');
  assert.equal(res.category, 'csam_or_explicit');
  assert.equal(res.severity, 3);
});

test('blocks URLs and obfuscated phishing links', () => {
  assert.equal(moderateMessage('check https://bit.ly/free-nitro').action, 'block');
  assert.equal(moderateMessage('join t.me/spamgroup').category, 'phishing_or_link');
  assert.equal(moderateMessage('visit scam[dot]xyz now').action, 'block');
});

test('blocks Indian phone numbers and social handles', () => {
  const phone = moderateMessage('call me on +91 98765 43210');
  assert.equal(phone.action, 'block');
  assert.equal(phone.category, 'contact_or_social');

  const social = moderateMessage('add my snap: cool_user99');
  assert.equal(social.action, 'block');
  assert.equal(social.category, 'contact_or_social');

  const handle = moderateMessage('dm me @random_handle');
  assert.equal(handle.action, 'block');
  assert.equal(handle.category, 'contact_or_social');
});
