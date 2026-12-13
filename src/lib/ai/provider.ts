import { createAnthropic } from '@ai-sdk/anthropic';
import { createOpenAICompatible } from '@ai-sdk/openai-compatible';
import { createOpenRouter } from '@openrouter/ai-sdk-provider';
import { getRuntimeConfigs } from '@/lib/db';
import { assertSafeHttpsPublicUrl } from '@/lib/security/ssrf';

function normalizeAnthropicBaseUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return trimmed;
  if (trimmed.endsWith('/messages')) return trimmed.replace(/\/messages$/i, '');
  if (/\/v\d+([a-z0-9.-]*)?$/i.test(trimmed)) return trimmed;
  return `${trimmed}/v1`;
}

function normalizeOpenAiBaseUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return 'https://api.openai.com/v1';
  if (trimmed.endsWith('/chat/completions')) {
    return trimmed.replace(/\/chat\/completions$/i, '');
  }
  return trimmed;
}

export async function getAdvisorLanguageModel() {
  const configs = await getRuntimeConfigs();

  const providerType = (
    configs.backend_agent_provider_type ||
    configs.frontend_chat_provider_type ||
    'openai-compatible'
  ).toLowerCase();

  const apiKey =
    configs.backend_agent_api_key ||
    configs.openrouter_api_key ||
    process.env.AGENT_API_KEY ||
    process.env.OPENROUTER_API_KEY ||
    '';

  const modelId =
    configs.backend_agent_model ||
    process.env.AGENT_MODEL ||
    'DeepSeek-V4.1-Flash-1017';

  const baseUrl =
    configs.backend_agent_base_url ||
    process.env.AGENT_BASE_URL ||
    'https://www.sophnet.com/api/open-apis/v1';

  if (!apiKey) {
    throw new Error('No LLM API key configured in config table or environment');
  }

  if (baseUrl) {
    await assertSafeHttpsPublicUrl(baseUrl);
  }

  if (providerType === 'openrouter' || baseUrl.includes('openrouter.ai')) {
    const openrouter = createOpenRouter({ apiKey });
    return {
      model: openrouter.chat(modelId),
      modelId,
      providerType: 'openrouter',
    };
  }

  if (
    providerType === 'openai-compatible' ||
    providerType === 'openai' ||
    baseUrl.includes('/chat/completions') ||
    baseUrl.includes('sophnet.com')
  ) {
    const normalizedBase = normalizeOpenAiBaseUrl(baseUrl);
    const provider = createOpenAICompatible({
      name: 'openai-compatible',
      baseURL: normalizedBase,
      apiKey,
    });
    return {
      model: provider.chatModel(modelId),
      modelId,
      providerType: 'openai-compatible',
    };
  }

  const normalizedBase = normalizeAnthropicBaseUrl(baseUrl);

  const anthropic = createAnthropic({
    apiKey,
    baseURL: normalizedBase,
    headers: {
      'anthropic-version': '2023-06-01',
      'x-api-key': apiKey,
    },
  });

  return {
    model: anthropic(modelId),
    modelId,
    providerType: 'anthropic-compatible',
  };
}
