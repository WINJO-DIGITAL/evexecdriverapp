// Marketplace notifications: only the database may ask for them, and the
// request can never choose the phones or the wording.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { handleOfferPush, type OfferPushDeps, type OfferPush } from '../job-offer-push/handler.ts'

const OFFER = 'cccccccc-0000-0000-0000-0000000000a1'
const PUSH: OfferPush = {
  title: 'Job available: £55', body: '10:00 01/01/2030 · Blackpool (FY1) → Manchester Airport', url: '/available', tag: `offer-${OFFER}`,
  subscriptions: ['ann', 'bob', 'old'].map((id) => ({ id, endpoint: `https://push.example/${id}`, p256dh: 'k', auth_key: 'a' })),
}
const post = (body: unknown, secret = 's') =>
  new Request('http://localhost/fn', { method: 'POST', headers: { 'x-webhook-secret': secret }, body: typeof body === 'string' ? body : JSON.stringify(body) })

function setup(push: OfferPush | null = PUSH) {
  const calls = { sent: [] as string[], payloads: [] as string[], deleted: [] as string[], reached: [] as number[] }
  const deps: OfferPushDeps = {
    loadWebhookSecret: async () => ['s'],
    loadPush: async () => push,
    sendPush: async (s, p) => {
      if (s.id === 'old') throw Object.assign(new Error('gone'), { statusCode: 410 })
      calls.sent.push(s.id); calls.payloads.push(p)
    },
    deleteSubscriptions: async (ids) => { calls.deleted.push(...ids) },
    recordReached: async (_id, n) => { calls.reached.push(n) },
  }
  return { calls, deps }
}

test('job-offer-push: refuses anyone without the secret, and bad requests', async () => {
  const { calls, deps } = setup()
  assert.equal((await handleOfferPush(post({ offer_id: OFFER, event: 'offered' }, 'guess'), deps)).status, 401)
  assert.equal((await handleOfferPush(post('nope'), deps)).status, 400)
  assert.equal((await handleOfferPush(post({ offer_id: 'x', event: 'offered' }), deps)).status, 400)
  assert.equal((await handleOfferPush(post({ offer_id: OFFER, event: 'other' }), deps)).status, 400)
  assert.deepEqual(calls.sent, [])
})

test('job-offer-push: tells every phone, forgets dead ones, records how many were reached', async () => {
  const { calls, deps } = setup()
  const res = await handleOfferPush(post({ offer_id: OFFER, event: 'offered', title: 'FAKE', subscriptions: [] }), deps)
  assert.deepEqual(await res.json(), { sent: 2, total: 3 })
  assert.deepEqual(calls.sent, ['ann', 'bob'])
  assert.deepEqual(calls.deleted, ['old'])
  assert.deepEqual(calls.reached, [2])
  assert.deepEqual(JSON.parse(calls.payloads[0]), { title: PUSH.title, body: PUSH.body, url: '/available', tag: PUSH.tag })
})

test('job-offer-push: a job that has gone notifies nobody; a moved job does not change the count', async () => {
  const gone = setup(null)
  assert.deepEqual(await (await handleOfferPush(post({ offer_id: OFFER, event: 'offered' }), gone.deps)).json(), { sent: 0 })
  assert.deepEqual(gone.calls.reached, [])
  const moved = setup()
  await handleOfferPush(post({ offer_id: OFFER, event: 'moved' }), moved.deps)
  assert.deepEqual(moved.calls.sent, ['ann', 'bob'])
  assert.deepEqual(moved.calls.reached, [])
})
