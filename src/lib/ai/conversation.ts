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
