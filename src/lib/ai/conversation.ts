// A selection or question can advance the conversation, but cannot itself authorize a render.
// The director interprets the actual brief using the message history.
export function conversationOnly(raw: string) {
  const s = raw.trim().toLowerCase();
  return (
    !s ||
    /[?？]\s*$/.test(s) ||
    /^(?:(?:option|choice|第|选择|选|就选|方案)\s*)?(?:[\d.、,，\s]+|[a-d]|[一二三四五六七八九十]+)(?:个|张|号|款|条|版)?[.!。！]?$/.test(
      s,
    ) ||
    /^(?:hi|hey|hello|ok(?:ay)?|yes|no|thanks|你好|在吗|好[的啊]?|可以|对|继续|谢谢|这个|就这个|どうも|はい|네|sí|oui)[!！。.]*$/.test(
      s,
    ) ||
    /先不|不要生成|别生成|先聊|先讨论|先分析|先看看|怎么做|多少钱|多少积分|你觉得|有什么建议|\b(?:do not (?:render|generate)|don't (?:render|generate)|discuss|brainstorm|how much|what do you think)\b/.test(
      s,
    )
  );
}

// Constrain the result, never infer authorization to spend from a quantity.
export function singleOutput(text: string) {
  const request = text.normalize('NFKC').replace(/(?:一|1)张(?:上传的)?参考(?:照片|图片|图)/g, '参考图');
  if (/[两二三四2-4]\s*(?:套|种|版|个方向|个方案|条视频|张图)|\b(?:two|three|four|[2-4])\s+(?:options|versions|concepts|directions|videos|images)\b/i.test(request)) return;
  const matches = [...request.matchAll(/(?<![\d第])(?:一|1)\s*(?:部|条|支|段|张|幅|个)[^，。！？\n,!?]{0,24}?(广告片|短片|影片|宣传片|视频|动画|海报|照片|插画|图片|主图)|\b(?:single|one|1)\s+(?:[\w-]+\s+){0,5}(video|film|commercial|poster|photo|image|illustration)\b/gi)];
  if (matches.length !== 1) return;
  const subject = matches[0][1] || matches[0][2];
  const mediaType = /广告片|短片|影片|宣传片|视频|动画|video|film|commercial/i.test(subject)
    ? 'video' as const : 'image' as const;
  return { mediaType, ratio: requestedRatio(request) };
}

function requestedRatio(request: string) {
  const ratios = new Set(request.match(/(?<!\d)(?:9:16|16:9|1:1|4:5|5:4|3:4|4:3|3:2|2:3|21:9)(?!\d)/g));
  return ratios.size === 1 ? [...ratios][0] : undefined;
}

// Only standalone, production-ready descriptions take the local draft path.
// Context-dependent edits, questions, research and concept sets stay with the director.
export function readyPrompt(raw: string) {
  const text = raw.trim();
  const request = text.normalize('NFKC');
  if (conversationOnly(text) || /[?？]|https?:|调研|分析|策划|分镜|方案|创意方向|建议|对比|推荐|报价|预算|脚本|上一|刚才|继续|改成|如何|能否|能不能|可以吗|帮我想|不确定|没想好|合适吗|怎么样|什么|几个方向|多套|多种|\b(?:research|analy[sz]e|compare|ideas?|concepts?|options?|variants?|versions?|strategy|storyboard|script|plan|previous|instead|suggest|cost|price|how|should|could you explain)\b/i.test(request)) return;
  if (/[两二三四五六七八九2-9]\s*(?:张|套|款|幅|条|部|支|版|个方向|段视频)|\b(?:two|three|four|[2-9])\s+(?:images|videos|posters|photos|clips|films)\b/i.test(request)) return;
  const single = singleOutput(text);
  const video = /广告片|短片|视频|动画|运镜|\b(?:video|film|commercial|animation)\b/i.test(request);
  const image = /海报|主图|插画|封面|肖像|摄影|照片|图片|\b(?:poster|photo|portrait|image|illustration)\b/i.test(request.replace(/参考(?:照片|图片)|照片级|reference (?:image|photo)/gi, ''));
  if (!single && video === image) return;
  if (video && image && /(?:和|以及|再做|同时|\+|\band\b)/i.test(request)) return;
  const ratio = requestedRatio(request);
  const duration = request.match(/(?<![\d.])(\d{1,3})\s*(?:秒|s\b|seconds?\b)/i);
  const resolution = request.match(/(?<!\d)(?:[1248]K|(?:480|720|1080)p)\b/i)?.[0];
  const details = request.split(/[,，。;；\n]|[.!]\s+/).filter(part => part.trim());
  const specificSubject = single && /(?:一|1)(?:张|幅|条|部|支).{3,}(?:海报|主图|插画|肖像|广告片|短片|视频|动画)|\b(?:one|single)\s+\w+\s+\w+\s+(?:poster|photo|video|film)\b/i.test(request);
  if (!ratio && !duration && !resolution && details.length < 2 && !specificSubject) return;
  // Preserve the exact words, negatives, numbers and language. Only separate sentences.
  const prompt = text.replace(/“[^”]*”|"[^"\n]*"|「[^」]*」|([。；]|[.;](?=\s))[ \t]*(?=\S)/g,
    (match, end) => end ? end + '\n' : match);
  return {
    prompt, mediaType: single?.mediaType ?? (video ? 'video' : 'image'), ratio,
    durationSec: duration ? Number(duration[1]) : undefined, resolution,
  } as const;
}
