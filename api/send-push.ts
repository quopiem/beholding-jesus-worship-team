import * as webpush from 'web-push';
import { createClient } from '@supabase/supabase-js';
import { createECDH } from 'node:crypto';

const DEFAULT_VAPID_PUBLIC_KEY =
  'BCykR7uJot_OyVgiG_UVZlgqyRvVvFXhtrgXkAv7mKxpbK61PaNh1jw9nZTUoDEJLu1dSWZ3xHlaU64KOeCgxGE';
const DEFAULT_VAPID_SUBJECT = 'mailto:worship@beholdingjesus.org';

function cleanEnv(value?: string): string {
  return (value || '').trim().replace(/^['"]|['"]$/g, '').trim();
}

function getSupabaseUrl(): string {
  let url = cleanEnv(
    process.env.VITE_SUPABASE_URL ||
      process.env.SUPABASE_URL ||
      'https://qemwqoamnvswfffzxqkv.supabase.co'
  );

  // Discard dead/obsolete project URLs
  if (url.includes('rhdonxpn') || url.includes('rpeevqhw')) {
    url = 'https://qemwqoamnvswfffzxqkv.supabase.co';
  }

  // Auto-fix typo like ttps://
  if (url.startsWith('ttps://')) {
    url = 'h' + url;
  } else if (!url.startsWith('http://') && !url.startsWith('https://')) {
    url = 'https://' + url;
  }

  return url;
}

function getSupabaseKey(): string {
  return cleanEnv(
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.VITE_SUPABASE_ANON_KEY ||
      'sb_publishable_Tv9Zb_xjkXsGN3bvQ-Z9NA_5VAJvGUs'
  );
}

export function resolveVapidConfig(env: NodeJS.ProcessEnv = process.env):
  | { configured: true; publicKey: string; privateKey: string; subject: string }
  | { configured: false; publicKey: string; subject: string; error: string } {
  const privateKey = cleanEnv(env.VAPID_PRIVATE_KEY);
  const configuredPublic = cleanEnv(env.VAPID_PUBLIC_KEY || env.VITE_VAPID_PUBLIC_KEY);
  const subject = cleanEnv(env.VAPID_SUBJECT) || DEFAULT_VAPID_SUBJECT;
  const fallbackPublicKey = configuredPublic || DEFAULT_VAPID_PUBLIC_KEY;

  if (!privateKey) {
    return {
      configured: false,
      publicKey: fallbackPublicKey,
      subject,
      error:
        'Push delivery is not configured. Add VAPID_PRIVATE_KEY to your server environment variables.',
    };
  }

  try {
    const rawPrivate = Buffer.from(privateKey, 'base64url');
    if (rawPrivate.length !== 32) {
      return {
        configured: false,
        publicKey: fallbackPublicKey,
        subject,
        error: 'Invalid VAPID_PRIVATE_KEY format (expected a 32-byte base64url P-256 key).',
      };
    }

    const ecdh = createECDH('prime256v1');
    ecdh.setPrivateKey(rawPrivate);
    const derivedPublicKey = ecdh.getPublicKey().toString('base64url');

    if (configuredPublic && configuredPublic !== derivedPublicKey) {
      return {
        configured: false,
        publicKey: derivedPublicKey,
        subject,
        error: 'VAPID_PUBLIC_KEY does not match VAPID_PRIVATE_KEY.',
      };
    }

    // Validate subject & keypair against web-push
    webpush.setVapidDetails(subject, derivedPublicKey, privateKey);

    return {
      configured: true,
      publicKey: derivedPublicKey,
      privateKey,
      subject,
    };
  } catch (err: any) {
    return {
      configured: false,
      publicKey: fallbackPublicKey,
      subject,
      error: `Invalid VAPID configuration: ${err?.message || 'check VAPID_PRIVATE_KEY'}`,
    };
  }
}

export default async function handler(req: any, res: any) {
  res.setHeader('Cache-Control', 'no-store');

  // CORS Preflight
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    return res.status(200).end();
  }

  if (req.method === 'GET') {
    const vapid = resolveVapidConfig();
    return res.status(200).json({
      configured: vapid.configured,
      publicKey: vapid.publicKey,
      ...(vapid.configured ? {} : { error: vapid.error }),
    });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed. Use GET or POST.' });
  }

  try {
    let bodyData = req.body;
    if (typeof bodyData === 'string') {
      try {
        bodyData = JSON.parse(bodyData);
      } catch (e) {
        // ignore parse error
      }
    }

    const { title, body, url, category, notification_id } = bodyData || {};

    if (!title || !body) {
      return res.status(400).json({ error: 'title and body are required.' });
    }

    // Configure web-push with VAPID keys
    const vapid = resolveVapidConfig();
    if (!vapid.configured) {
      return res.status(503).json({ error: vapid.error });
    }
    webpush.setVapidDetails(vapid.subject, vapid.publicKey, vapid.privateKey);

    const supabase = createClient(getSupabaseUrl(), getSupabaseKey(), {
      auth: { persistSession: false },
    });

    // 1. Fetch all registered device subscriptions
    const { data: subscriptions, error: subError } = await supabase
      .from('push_subscriptions')
      .select('*');

    if (subError) {
      console.error('Failed to query push_subscriptions:', subError);
      return res.status(500).json({
        error: 'Database error fetching subscriptions',
        details: subError.message,
      });
    }

    if (!subscriptions || subscriptions.length === 0) {
      return res.status(200).json({
        success: true,
        message: 'No push subscriptions currently registered.',
        sentCount: 0,
        failedCount: 0,
        total: 0,
      });
    }

    // 2. Fetch user preferences to check opt-outs
    const { data: preferences } = await supabase
      .from('push_preferences')
      .select('*');

    const prefMap = new Map<string, any>();
    if (preferences) {
      for (const p of preferences) {
        prefMap.set(p.user_id, p);
      }
    }

    // 3. Filter subscriptions based on user preferences
    const targetCategory = category || 'general';
    const eligibleSubscriptions = subscriptions.filter((sub) => {
      const userPref = prefMap.get(sub.user_id);
      if (userPref) {
        if (userPref.push_enabled === false) return false;
        if (
          targetCategory &&
          userPref.categories &&
          userPref.categories[targetCategory] === false
        ) {
          return false;
        }
      }
      return true;
    });

    // 4. Construct Web Push payload
    const pushPayload = JSON.stringify({
      title: title,
      body: body,
      url: url || '/',
      category: targetCategory,
      notification_id: notification_id || `push-${Date.now()}`,
    });

    let sentCount = 0;
    let failedCount = 0;
    let keyMismatchCount = 0;
    const pruneEndpoints: string[] = [];

    // 5. Broadcast to each device
    const sendPromises = eligibleSubscriptions.map(async (sub) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: {
              p256dh: sub.p256dh,
              auth: sub.auth,
            },
          },
          pushPayload,
          {
            TTL: 60 * 60 * 24, // 24 hours
          }
        );
        sentCount++;
      } catch (err: any) {
        failedCount++;
        console.warn(
          `Push failed for endpoint ${sub.endpoint.slice(0, 30)}...:`,
          err?.message || err
        );
        // If Apple APNs / Google FCM reports endpoint is dead (404 or 410 Gone)
        if (err?.statusCode === 404 || err?.statusCode === 410) {
          pruneEndpoints.push(sub.endpoint);
        } else if (err?.statusCode === 401 || err?.statusCode === 403) {
          keyMismatchCount++;
        }
      }
    });

    await Promise.all(sendPromises);

    // Prune dead subscriptions in background
    if (pruneEndpoints.length > 0) {
      await supabase
        .from('push_subscriptions')
        .delete()
        .in('endpoint', pruneEndpoints);
    }

    const message =
      sentCount === 0 && keyMismatchCount > 0
        ? 'Subscribed device(s) use an older VAPID key. Reconnect notifications in Notification Settings on each device.'
        : sentCount === 0 && eligibleSubscriptions.length === 0
        ? 'No eligible push subscriptions matched notification preferences.'
        : undefined;

    return res.status(200).json({
      success: true,
      sentCount,
      failedCount,
      keyMismatchCount,
      total: eligibleSubscriptions.length,
      ...(message ? { message } : {}),
    });
  } catch (err: any) {
    console.error('send-push handler exception:', err);
    return res.status(500).json({
      error: 'Internal push dispatch error',
      details: err?.message || 'Unknown error',
    });
  }
}
