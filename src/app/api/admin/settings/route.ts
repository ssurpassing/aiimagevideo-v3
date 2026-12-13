import { record } from '@/lib/ops/events';
import { checkAdminAccess, maskSecret } from '@/lib/auth/admin-guard';
import { getDb, getRuntimeConfigs } from '@/lib/db';
import { config } from '@/lib/db/schema';
import { assertSafeHttpsPublicUrl } from '@/lib/security/ssrf';
import { R2_ACCOUNT_ID_RE, R2_BUCKET_NAME_RE } from '@/lib/storage/r2';

export type SettingFieldDef = {
  key: string;
  label: string;
  labelZh: string;
  group: 'llm' | 'image' | 'search' | 'storage' | 'stripe' | 'oauth';
  secret?: boolean;
  placeholder?: string;
};

const SETTING_DEFS: SettingFieldDef[] = [
  // Agent LLM
  {
    key: 'backend_agent_provider_type',
    label: 'LLM Provider Type',
    labelZh: 'Agent 模型协议类型',
    group: 'llm',
    placeholder: 'openai-compatible | openrouter | anthropic-compatible',
  },
  {
    key: 'backend_agent_base_url',
    label: 'LLM Base URL',
    labelZh: 'Agent 模型 Base URL',
    group: 'llm',
    placeholder: 'https://www.sophnet.com/api/open-apis/v1',
  },
  {
    key: 'backend_agent_model',
    label: 'LLM Model ID',
    labelZh: 'Agent 模型名称',
    group: 'llm',
    placeholder: 'DeepSeek-V4.1-Flash-1017',
  },
  {
    key: 'backend_agent_api_key',
    label: 'LLM API Key',
    labelZh: 'Agent 模型 API Key',
    group: 'llm',
    secret: true,
    placeholder: 'Paste API Key',
  },
  // Nano Banana & Multi-Model Video (Kie)
  {
    key: 'kie_api_key',
    label: 'Kie All-Models API Key (Live Image + Video Flagships)',
    labelZh: 'Kie 全模型生图/视频 API Key（旗舰模型库）',
    group: 'image',
    secret: true,
    placeholder: 'Paste Kie API Key',
  },
  // Live Web & Visual Search (Serper)
  {
    key: 'serper_api_key',
    label: 'Serper.dev Google Search & Images API Key',
    labelZh: 'Serper 全网搜索与图库 API Key',
    group: 'search',
    secret: true,
    placeholder: 'Paste Serper API Key',
  },
  // Cloudflare R2
  {
    key: 'r2_account_id',
    label: 'Cloudflare Account ID',
    labelZh: 'Cloudflare R2 Account ID',
    group: 'storage',
    placeholder: '32-char account id',
  },
  {
    key: 'r2_bucket_name',
    label: 'R2 Bucket Name',
    labelZh: 'R2 存储桶名称',
    group: 'storage',
    placeholder: 'aiimagevideo-assets',
  },
  {
    key: 'r2_domain',
    label: 'R2 Public CDN Domain',
    labelZh: 'R2 公网访问域名',
    group: 'storage',
    placeholder: 'https://cdn.aiimagevideo.io',
  },
  {
    key: 'r2_access_key',
    label: 'R2 Access Key ID',
    labelZh: 'R2 Access Key ID',
    group: 'storage',
    secret: true,
  },
  {
    key: 'r2_secret_key',
    label: 'R2 Secret Access Key',
    labelZh: 'R2 Secret Access Key',
    group: 'storage',
    secret: true,
  },
  // Stripe Payments
  {
    key: 'stripe_publishable_key',
    label: 'Stripe Publishable Key',
    labelZh: 'Stripe 公钥 (pk_...)',
    group: 'stripe',
    placeholder: 'pk_live_...',
  },
  {
    key: 'stripe_secret_key',
    label: 'Stripe Secret Key',
    labelZh: 'Stripe 密钥 (sk_...)',
    group: 'stripe',
    secret: true,
    placeholder: 'sk_live_...',
  },
  {
    key: 'stripe_signing_secret',
    label: 'Stripe Webhook Signing Secret (whsec_...)',
    labelZh: 'Stripe Webhook 签名密钥 (whsec_...)',
    group: 'stripe',
    secret: true,
    placeholder: 'whsec_...',
  },
  // Google OAuth
  {
    key: 'google_client_id',
    label: 'Google OAuth Client ID',
    labelZh: 'Google 登录 Client ID',
    group: 'oauth',
  },
  {
    key: 'google_client_secret',
    label: 'Google OAuth Client Secret',
    labelZh: 'Google 登录 Client Secret',
    group: 'oauth',
    secret: true,
  },
];

const ALLOWED_KEYS = new Set(SETTING_DEFS.map((d) => d.key));

export async function GET(req: Request) {
  const access = await checkAdminAccess(req);
  if (!access.allowed) {
    return Response.json({ error: 'Admin access required' }, { status: 401 });
  }

  const cfg = await getRuntimeConfigs(true);
  const items = SETTING_DEFS.map((def) => {
    const raw = cfg[def.key] || '';
    return {
      ...def,
      configured: Boolean(raw.trim()),
      value: def.secret ? maskSecret(raw) : raw,
    };
  });

  return Response.json({ settings: items });
}

export async function POST(req: Request) {
  const access = await checkAdminAccess(req);
  if (!access.allowed) {
    return Response.json({ error: 'Admin access required' }, { status: 401 });
  }

  const body = (await req.json()) as { values?: Record<string, string> };
  const entries = Object.entries(body.values || {});

  const db = getDb();
  let updatedCount = 0;

  for (const [key, rawVal] of entries) {
    if (!ALLOWED_KEYS.has(key)) continue;
    if (typeof rawVal !== 'string') continue;
    // Skip untouched masked secrets
    if (rawVal.includes('••••')) continue;
    const cleanVal = rawVal.replace(/^['"]+|['"]+$/g, '').trim();
    if (!cleanVal && SETTING_DEFS.find((d) => d.key === key)?.secret) {
      continue;
    }

    if (cleanVal) {
      if (key === 'r2_account_id' && !R2_ACCOUNT_ID_RE.test(cleanVal)) {
        return Response.json({ error: 'Invalid r2_account_id format' }, { status: 400 });
      }
      if (key === 'r2_bucket_name' && !R2_BUCKET_NAME_RE.test(cleanVal)) {
        return Response.json({ error: 'Invalid r2_bucket_name format' }, { status: 400 });
      }
      if (key === 'backend_agent_base_url') {
        try {
          await assertSafeHttpsPublicUrl(cleanVal);
        } catch (err) {
          return Response.json(
            { error: err instanceof Error ? err.message : 'Invalid backend_agent_base_url' },
            { status: 400 }
          );
        }
      }
    }

    await db
      .insert(config)
      .values({ name: key, value: cleanVal })
      .onConflictDoUpdate({ target: config.name, set: { value: cleanVal } });
    updatedCount++;
  }

  await getRuntimeConfigs(true);
  await record('audit', 'settings:' + req.method, access.user?.id, {target: 'config', updatedCount});
  return Response.json({ ok: true, updatedCount });
}
