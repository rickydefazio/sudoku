import assert from 'node:assert/strict';
import test from 'node:test';
import { setImmediate } from 'node:timers/promises';
import { keepScreenAwake } from '../lib/wake-lock.ts';

function createPage() {
  const page = new EventTarget();
  page.visibilityState = 'hidden';
  page.show = (visible) => {
    page.visibilityState = visible ? 'visible' : 'hidden';
    page.dispatchEvent(new Event('visibilitychange'));
  };
  return page;
}

test('only visible play holds a lock and cleanup stops future requests', async () => {
  const page = createPage();
  const events = [];
  const stop = keepScreenAwake(page, {
    async request(type) {
      events.push(type);
      return { release: () => events.push('release') };
    },
  });
  assert.deepEqual(events, []);
  page.show(true);
  page.show(true);
  page.show(false);
  await setImmediate();
  assert.deepEqual(events, ['screen', 'release']);
  page.show(true);
  stop();
  page.show(false);
  page.show(true);
  await setImmediate();
  assert.deepEqual(events, ['screen', 'release', 'screen', 'release']);
});

test('a lock granted after play stops is released immediately', async () => {
  const page = createPage();
  page.show(true);
  const request = Promise.withResolvers();
  const released = Promise.withResolvers();
  const stop = keepScreenAwake(page, { request: () => request.promise });
  stop();
  request.resolve({ release: released.resolve });
  await released.promise;
});

test('unsupported and denied wake locks do not interrupt play', () => {
  const page = createPage();
  page.show(true);
  assert.equal(keepScreenAwake(page, undefined), undefined);
  let attempts = 0;
  const stop = keepScreenAwake(page, {
    async request() {
      attempts++;
      throw new DOMException('Denied', 'NotAllowedError');
    },
  });
  page.show(false);
  page.show(true);
  stop();
  assert.equal(attempts, 2);
});
