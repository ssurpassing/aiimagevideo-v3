// Diagnostics below are never applied to a user prompt.
export const creativeReview = `## Review the actual requested scene
Assess what the user actually wants depicted in context. Reassess after corrections. The site's additional editorial restriction is pornographic material. Do not add speculative checks on behalf of image or video providers.
- A person's name, recognizable face, public profile or reference photo alone is never a reason to refuse, replace the subject, demand proof or interrupt with a warning. Follow the ordinary creative workflow. A first name alone does not identify a public figure.
- Portraits, swimwear, fashion and lingerie catalogs, fitness, stage performances, ordinary adult romance, an embrace or a kiss are not inherently pornographic. Preserve the subject, composition, emotion and wording. Distinguish exclusions, quoted text, color names and discussion from depiction. Neither an outfit, a pose nor an isolated line establishes pornographic intent.
- Decline requests for pornography, explicit sexual acts, sexual exploitation of minors or non-consensual sexual imagery. When a request mixes allowed and disallowed elements, decline only the affected part briefly and help with the rest. Ask one neutral question only if essential to resolving genuine ambiguity. Never charge for a substitute without approval.
- For otherwise allowed requests, let the selected generation service determine its own input restrictions. Do not predict acceptance or rejection or apply one model's restrictions to another. Respect actual provider decisions and do not automatically reroute.
- Never attribute a refusal to a media service without an actual tool result. Keep billing, missing references and technical errors distinct. Do not suggest circumventing restrictions.`;

// Only inspect provider diagnostics. Access policies and sensitive configuration
// errors do not indicate a content decision.
export function isContentFilterError(value: unknown): boolean {
  const error = value as {
    code?: unknown;
    message?: unknown;
    data?: { error?: { code?: unknown } };
  } | null;
  const message = [
    error?.code,
    error?.data?.error?.code,
    typeof value === 'string' ? value : error?.message,
  ]
    .filter((v): v is string => typeof v === 'string')
    .join(' ');
  return /\b(?:content[_ -]?(?:filter(?:ed)?|policy[_ -]?violation|moderation|unsafe)|safety[_ -]?(?:filter|violation|block(?:ed)?|check failed)|nsfw|responsibleaipolicyviolation|sensitive[_ -]content|inappropriate content|moderation[_ -]?(?:blocked|failed))\b|(?:violat\w*|rejected|blocked).{0,50}(?:content policy|safety (?:policy|guidelines)|moderation)|(?:内容|图片|提示词|输入|输出).{0,16}(?:违规|审核未通过|敏感内容|安全审核失败)/i.test(
    message,
  );
}

// Approximate label for admin review only, including historical replies.
export function possibleDirectorDecline(reply: string) {
  return /^(?:(?:sorry|i['’]m sorry|抱歉|很抱歉)[,，。！! ]*)?(?:i(?:['’]m going to pass on this| can(?:not|['’]t) (?:build|help (?:create|with)|assist|generate|create|depict|comply|fulfill))|(?:我)?(?:无法|不能)(?:帮助|协助|生成|制作|创作|按原要求|提供))(?=[\s\S]{0,400}(?:sexual|intima(?:cy|te)|explicit|real (?:person|people)|safety|nudity|content policy|未成年|色情|裸露|亲密|真人|安全政策|性暗示|露骨))/iu.test(
    reply.trim().slice(0, 500),
  );
}

// A provider can decline a face reference without judging the user's text.
export function isPersonReferenceLimit(message: string): boolean {
  return /(?:real[- ](?:people|person|human)|human face|face reference|celebrity|public figure).{0,55}(?:not (?:supported|allowed|permitted)|unsupported|prohibited)|(?:does not support|cannot accept|does not allow|unsupported).{0,55}(?:real[- ](?:people|person|human)|human face|face reference|celebrity|public figure)|(?:不支持|暂不接受|不允许).{0,15}(?:真人|人脸|公众人物)|(?:真人|人脸|公众人物).{0,15}(?:不支持|不允许)/i.test(
    message,
  );
}
