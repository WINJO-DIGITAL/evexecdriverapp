import "jsr:@supabase/functions-js/edge-runtime.d.ts"
import { createClient } from "jsr:@supabase/supabase-js@2"
// @ts-ignore - no type declarations published for this package
import webpush from "npm:web-push@3.6.7"
import { handleOfferPush, type OfferPush } from './handler.ts'
import { VAPID_SUBJECT } from '../_shared/platform.ts'

// Marketplace notifications to drivers; see handler.ts. Deploy with JWT
// verification off: the database calls it with its own shared secret.

const VAPID_PUBLIC_KEY = Deno.env.get('VAPID_PUBLIC_KEY') ?? ''
const VAPID_PRIVATE_KEY = Deno.env.get('VAPID_PRIVATE_KEY') ?? ''

if (VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY) webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY)

Deno.serve((req: Request) => {
  const supabase = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '')
  return handleOfferPush(req, {
    loadWebhookSecret: async () => {
      const { data, error } = await supabase.rpc('driver_alert_webhook_secrets')
      if (error) throw error
      return (data as string[] | null) ?? null
    },
    loadPush: async (offerId, event) => {
      const { data, error } = await supabase.rpc('job_offer_push', { p_offer_id: offerId, p_event: event })
      if (error) throw error
      return (data as OfferPush | null) ?? null
    },
    sendPush: (s, payload) =>
      webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth_key } }, payload, { urgency: 'high', TTL: 3600 }),
    deleteSubscriptions: async (ids) => { await supabase.from('push_subscriptions').delete().in('id', ids) },
    recordReached: async (offerId, count) => { await supabase.from('job_offers').update({ notified: count }).eq('id', offerId) },
  })
})
