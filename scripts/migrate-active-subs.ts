import fs from 'fs';
import postgres from 'postgres';

function readEnvFile(filePath: string): Record<string, string> {
  const map: Record<string, string> = {};
  if (!fs.existsSync(filePath)) return map;
  for (const line of fs.readFileSync(filePath, 'utf-8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    let val = m[2].trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    map[m[1]] = val;
  }
  return map;
}

const legacyEnv = readEnvFile('D:\\Projects\\velocentra_media_pro\\.env');
const v3Env = readEnvFile('D:\\Projects\\aiimagevideo-v3\\.env.local');

if (!legacyEnv.DATABASE_URL || !v3Env.DATABASE_URL) {
  throw new Error('Both legacy and V3 DATABASE_URL must be configured');
}
if (legacyEnv.DATABASE_URL === v3Env.DATABASE_URL) {
  throw new Error('Legacy and V3 DATABASE_URL are identical; aborting');
}

const src = postgres(legacyEnv.DATABASE_URL, { prepare: false, max: 3 });
const dst = postgres(v3Env.DATABASE_URL, { prepare: false, max: 3 });

async function main() {
  // 1. Identify ONLY the active Stripe subscribers + admin users
  const activeSubs = await src`
    SELECT * FROM "public"."subscription"
    WHERE status = 'active' AND payment_provider = 'stripe'
  `;
  const adminLinks = await src`
    SELECT ur.user_id, r.name as role_name
    FROM "public"."user_role" ur
    JOIN "public"."role" r ON r.id = ur.role_id
  `;

  const userIds = Array.from(
    new Set([
      ...activeSubs.map((s) => String(s.user_id)),
      ...adminLinks.map((a) => String(a.user_id)),
    ])
  );

  let migratedUsers = 0;
  let migratedAccounts = 0;
  let migratedSubs = 0;
  let migratedCredits = 0;
  let migratedConfigs = 0;

  if (userIds.length > 0) {
    const users = await src`SELECT * FROM "public"."user" WHERE id = ANY(${userIds})`;
    for (const u of users) {
      await dst`
        INSERT INTO "public"."user" (id, name, email, email_verified, image, created_at, updated_at)
        VALUES (${u.id}, ${u.name}, ${u.email}, ${u.email_verified}, ${u.image}, ${u.created_at}, ${u.updated_at})
        ON CONFLICT (id) DO NOTHING
      `;
      migratedUsers++;
    }

    const accounts = await src`SELECT * FROM "public"."account" WHERE user_id = ANY(${userIds})`;
    for (const a of accounts) {
      await dst`
        INSERT INTO "public"."account" (
          id, account_id, provider_id, user_id, access_token, refresh_token, id_token,
          access_token_expires_at, refresh_token_expires_at, scope, password, created_at, updated_at
        ) VALUES (
          ${a.id}, ${a.account_id}, ${a.provider_id}, ${a.user_id}, ${a.access_token}, ${a.refresh_token}, ${a.id_token},
          ${a.access_token_expires_at}, ${a.refresh_token_expires_at}, ${a.scope}, ${a.password}, ${a.created_at}, ${a.updated_at}
        )
        ON CONFLICT (id) DO NOTHING
      `;
      migratedAccounts++;
    }

    for (const s of activeSubs) {
      await dst`
        INSERT INTO "public"."subscription" (
          id, subscription_no, user_id, user_email, status, payment_provider, subscription_id,
          subscription_result, product_id, description, amount, currency, interval, interval_count,
          current_period_start, current_period_end, created_at, updated_at, plan_name, billing_url,
          product_name, credits_amount, credits_valid_days, payment_product_id, payment_user_id,
          canceled_at, canceled_end_at
        ) VALUES (
          ${s.id}, ${s.subscription_no}, ${s.user_id}, ${s.user_email}, ${s.status}, ${s.payment_provider}, ${s.subscription_id},
          ${s.subscription_result}, ${s.product_id}, ${s.description}, ${s.amount}, ${s.currency}, ${s.interval}, ${s.interval_count},
          ${s.current_period_start}, ${s.current_period_end}, ${s.created_at}, ${s.updated_at}, ${s.plan_name}, ${s.billing_url},
          ${s.product_name}, ${s.credits_amount}, ${s.credits_valid_days}, ${s.payment_product_id}, ${s.payment_user_id},
          ${s.canceled_at}, ${s.canceled_end_at}
        )
        ON CONFLICT (id) DO NOTHING
      `;
      migratedSubs++;
    }

    // Active unspent credit grants for these users
    const grants = await src`
      SELECT * FROM "public"."credit"
      WHERE user_id = ANY(${userIds})
        AND transaction_type = 'grant'
        AND status = 'active'
        AND remaining_credits > 0
        AND (expires_at IS NULL OR expires_at > NOW())
    `;
    for (const c of grants) {
      await dst`
        INSERT INTO "public"."credit" (
          id, user_id, user_email, user_ip, order_no, subscription_no, transaction_no,
          transaction_type, transaction_scene, credits, remaining_credits, description,
          expires_at, status, created_at, updated_at, consumed_detail, metadata
        ) VALUES (
          ${c.id}, ${c.user_id}, ${c.user_email}, ${c.user_ip}, ${c.order_no}, ${c.subscription_no}, ${c.transaction_no},
          ${c.transaction_type}, ${c.transaction_scene}, ${c.credits}, ${c.remaining_credits}, ${c.description},
          ${c.expires_at}, ${c.status}, ${c.created_at}, ${c.updated_at}, ${c.consumed_detail}, ${c.metadata}
        )
        ON CONFLICT (id) DO NOTHING
      `;
      migratedCredits++;
    }

    // Preserve admin role binding
    for (const al of adminLinks) {
      await dst`
        INSERT INTO "public"."user_role" (id, user_id, role_id)
        VALUES (${`ur_admin_${String(al.user_id).slice(0, 8)}`}, ${al.user_id}, 'role-admin')
        ON CONFLICT (id) DO NOTHING
      `;
    }
  }

  // 2. Copy essential runtime config keys (Stripe, R2, Kie, Google OAuth, Agent LLM, Resend)
  const configKeys = [
    'app_url',
    'default_payment_provider',
    'stripe_enabled',
    'stripe_publishable_key',
    'stripe_secret_key',
    'stripe_signing_secret',
    'stripe_allow_promotion_codes',
    'stripe_payment_methods',
    'google_auth_enabled',
    'google_client_id',
    'google_client_secret',
    'email_auth_enabled',
    'r2_account_id',
    'r2_access_key',
    'r2_secret_key',
    'r2_bucket_name',
    'r2_domain',
    'kie_api_key',
    'openrouter_api_key',
    'backend_agent_provider_type',
    'backend_agent_api_key',
    'backend_agent_base_url',
    'backend_agent_model',
    'backend_agent_auth_mode',
    'frontend_chat_provider_type',
    'frontend_chat_api_key',
    'frontend_chat_base_url',
    'frontend_chat_model',
    'resend_api_key',
    'resend_sender_email',
  ];

  const cfgRows = await src`
    SELECT name, value FROM "public"."config" WHERE name = ANY(${configKeys})
  `;
  for (const row of cfgRows) {
    await dst`
      INSERT INTO "public"."config" (name, value)
      VALUES (${row.name}, ${row.value})
      ON CONFLICT (name) DO UPDATE SET value = EXCLUDED.value
    `;
    migratedConfigs++;
  }

  console.log(
    JSON.stringify({
      ok: true,
      migratedUsers,
      migratedAccounts,
      migratedActiveStripeSubscriptions: migratedSubs,
      migratedActiveCreditGrants: migratedCredits,
      migratedRuntimeConfigKeys: migratedConfigs,
    })
  );
}

main()
  .catch((err) => {
    console.error('Migration failed:', err.message);
    process.exit(1);
  })
  .finally(async () => {
    await src.end();
    await dst.end();
  });
