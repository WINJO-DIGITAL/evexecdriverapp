// Marketplace notifications to drivers: a job is available, or a job they had
// accepted has been moved by the office. Called only by the database
// (private.push_drivers in evexec's driver_marketplace migration).
//
// The request says only which offer and what happened. The wording and the
// phones come from the database (job_offer_push), so a request body can never
// choose who is notified or what it says.

import { isTrustedTrigger, UUID_RE, type SecretLoader } from '../_shared/webhookAuth.ts'

export interface OfferSub { id: string; endpoint: string; p256dh: string; auth_key: string }
export interface OfferPush { title: string; body: string; url: string; tag: string; subscriptions: OfferSub[] }

export interface OfferPushDeps {
  loadWebhookSecret: SecretLoader
  loadPush: (offerId: string, event: string) => Promise<OfferPush | null>
  sendPush: (sub: OfferSub, payload: string) => Promise<unknown>
  deleteSubscriptions: (ids: string[]) => Promise<void>
  /** Saves how many phones were reached, so the office can see it worked. */
  recordReached: (offerId: string, count: number) => Promise<void>
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

export async function handleOfferPush(req: Request, deps: OfferPushDeps): Promise<Response> {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 })
  if (!(await isTrustedTrigger(req.headers, deps.loadWebhookSecret))) return json({ error: 'Unauthorized' }, 401)

  let body: { offer_id?: unknown; event?: unknown }
  try { body = await req.json() } catch { return new Response('Invalid JSON', { status: 400 }) }
  const { offer_id: offerId, event } = body ?? {}
  if (typeof offerId !== 'string' || !UUID_RE.test(offerId)) return json({ error: 'Invalid offer id' }, 400)
  if (event !== 'offered' && event !== 'moved') return json({ error: 'Unknown event' }, 400)

  const push = await deps.loadPush(offerId, event)
  if (!push) return json({ sent: 0 }) // already taken, taken back or moved on

  const payload = JSON.stringify({ title: push.title, body: push.body, url: push.url, tag: push.tag })
  const results = await Promise.allSettled(push.subscriptions.map((s) => deps.sendPush(s, payload)))

  const gone = push.subscriptions.filter((_s, i) => {
    const r = results[i]
    return r.status === 'rejected' && [404, 410].includes((r as PromiseRejectedResult).reason?.statusCode)
  })
  if (gone.length > 0) await deps.deleteSubscriptions(gone.map((s) => s.id))

  const sent = results.filter((r) => r.status === 'fulfilled').length
  const failures = results.flatMap((r) => (r.status === 'rejected' ? [r.reason?.statusCode ?? String(r.reason?.message ?? r.reason)] : []))
  console.log('[job-offer-push]', JSON.stringify({ event, sent, total: results.length, failures }))
  if (event === 'offered') await deps.recordReached(offerId, sent)
  return json({ sent, total: results.length })
}
