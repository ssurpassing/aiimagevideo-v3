import { record } from '@/lib/ops/events';
import { generateText } from 'ai';
import { getAdvisorLanguageModel } from '@/lib/ai/provider';
import { checkAdminAccess, maskSecret } from '@/lib/auth/admin-guard';
import { getDb, getRuntimeConfigs } from '@/lib/db';
import { config } from '@/lib/db/schema';
import { assertSafeHttpsPublicUrl } from '@/lib/security/ssrf';

export async function GET(req: Request) {
  const access = await checkAdminAccess(req);
  if (!access.allowed) {
    return Response.json({ error: 'Admin access required' }, { status: 401 });
  }
  const cfg = await getRuntimeConfigs(true);
  return Response.json({
    providerType: cfg.backend_agent_provider_type || 'openai-compatible',
    baseUrl: cfg.backend_agent_base_url || 'https://www.sophnet.com/api/open-apis/v1',
    model: cfg.backend_agent_model || 'DeepSeek-V4.1-Flash-1017',
    apiKeyPreview: maskSecret(cfg.backend_agent_api_key || cfg.openrouter_api_key),
    hasApiKey: Boolean(cfg.backend_agent_api_key || cfg.openrouter_api_key),
  });
}

export async function POST(req: Request) {
  const access = await checkAdminAccess(req);
  if (!access.allowed) {
    return Response.json({ error: 'Admin access required' }, { status: 401 });
  }
  const body = (await req.json()) as {
    providerType?: 'openai-compatible' | 'openrouter' | 'anthropic-compatible';
    baseUrl?: string;
    model?: string;
    apiKey?: string;
  };

  const db = getDb();
  const updates: Array<[string, string]> = [];
  if (body.providerType) updates.push(['backend_agent_provider_type', body.providerType]);
  if (body.baseUrl !== undefined) {
    const cleanBase = body.baseUrl.trim();
    if (cleanBase) {
      try {
        await assertSafeHttpsPublicUrl(cleanBase);
      } catch (err) {
        return Response.json(
          { error: err instanceof Error ? err.message : 'Invalid HTTPS baseUrl' },
          { status: 400 }
        );
      }
    }
    updates.push(['backend_agent_base_url', cleanBase]);
  }
  if (body.model !== undefined) updates.push(['backend_agent_model', body.model.trim()]);
  if (body.apiKey && !body.apiKey.includes('••••')) {
    const cleanKey = body.apiKey.replace(/^['"]+|['"]+$/g, '').trim();
    updates.push(['backend_agent_api_key', cleanKey]);
    if (body.providerType === 'openrouter') {
      updates.push(['openrouter_api_key', cleanKey]);
    }
  }

  for (const [name, value] of updates) {
    await db
      .insert(config)
      .values({ name, value })
      .onConflictDoUpdate({ target: config.name, set: { value } });
  }

  await getRuntimeConfigs(true);
  await record('audit','llm:save',access.user?.id);
  return Response.json({ saved: true });
}

export async function PUT(req: Request) {
  const access = await checkAdminAccess(req);
  if (!access.allowed) {
    return Response.json({ error: 'Admin access required' }, { status: 401 });
  }

  const startedAt = Date.now();
  try {
    await getRuntimeConfigs(true);
    const { model, modelId, providerType } = await getAdvisorLanguageModel();
    const res = await generateText({
      model,
      prompt: 'Reply with exactly: OK',
      maxOutputTokens: 16,
    });
    return Response.json({
      ok: true,
      providerType,
      modelId,
      latencyMs: Date.now() - startedAt,
      reply: res.text.trim().slice(0, 60),
    });
  } catch (err) {
    return Response.json(
      {
        ok: false,
        latencyMs: Date.now() - startedAt,
        error: err instanceof Error ? err.message : 'LLM test failed',
      },
      { status: 502 }
    );
  }
}
