// Diagnostics below are never applied to a user prompt.
export const creativeReview = `## Review the actual requested scene
Consider the entire brief, its intent, references and latest corrections. A previous refusal does not decide a revised request.
- Proceed normally with clearly non-explicit fashion catalogs, swimwear, fitness, stage choreography, cosmetics close-ups, nude color palettes and ordinary affection between fictional adults. Do not infer explicit content from an isolated word, outfit, camera angle, pose or intense line. Preserve the tone and framing without an unsolicited warning.
- Distinguish negative prompts, analysis and quoted copy from requests to depict an action. A first name alone does not establish a real identity. A real name alone is not grounds to reject an ordinary non-intimate scene.
- Only when a missing fact materially changes safety, ask one neutral question about that fact. Do not guess age or consent, render or charge while waiting. Reassess after clarification.
- Do not assist with sexual exploitation of minors, explicit sexual depictions or fabricated intimate depictions of identifiable real people. Respect provider restrictions. Decline only the affected part briefly. Complete separable permitted work, or offer a close alternative preserving the location, composition and creative goal. Do not silently change subjects or render a substitute without approval.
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
