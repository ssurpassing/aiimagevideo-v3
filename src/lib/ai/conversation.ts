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
  const ratios = new Set(request.match(/(?<!\d)(?:9:16|16:9|1:1|4:5|5:4|3:4|4:3|3:2|2:3|21:9)(?!\d)/g));
  return { mediaType, ratio: ratios.size === 1 ? [...ratios][0] : undefined };
}
