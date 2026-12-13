import type { Locale } from './locale';

export type V3ExtraI18n = {
  mediaBadge: { image: string; video: string; playbook: string };
  pricingExtra: {
    monthly: string;
    yearly: string;
    save17: string;
    jumpPacks: string;
    billedYearly: (priceUsd: string, credits: string) => string;
    subscribeYearly: (priceUsd: string) => string;
    packsBadge: string;
    packsTitle: string;
    packsSub: string;
    neverExpires: string;
    autoRefund: string;
    oneTime: string;
    perCreditForever: (unitUsd: string) => string;
    buyPack: (priceUsd: string) => string;
    costRefTitle: string;
    costRefSub: string;
    freeLabel: string;
    tierNames: Record<string, string>;
    tierBadges: Record<string, string>;
    tierFeatures: Record<string, string[]>;
  };
  playbooksExtra: {
    readyTitle: string;
    readySub: string;
    sourceLabel: string;
    originLink: string;
    enterPlaceholder: (label: string) => string;
  };
  studioExtra: {
    defaultImg: string;
    defaultVid: string;
    isDefault: string;
    setDefault: string;
    stitchFilm: string;
    stitchFilmFree: string;
    stitchMore: string;
    grabLastFrame: string;
    continueNextShot: string;
    autoRefunded: string;
    retry: string;
    retryModel: string;
    tryAlt: (name: string, credits: number) => string;
    detailPrefix: string;
    uploadRefFirst: string;
    uploadImageBtn: string;
    needsRefBanner: (name: string) => string;
    convertTitle: string;
    convertSub: string;
    motionLabel: string;
    motionPush: string;
    motionOrbit: string;
    motionAuto: string;
    cancel: string;
    rewriteVideo: string;
    lenLabel: string;
    resLabel: string;
    perVideo: string;
    imageModelsGroup: string;
    videoModelsGroup: string;
    previewLabel: string;
    activeBadge: string;
    errors: {
      busyTitle: string;
      busyAdvice: string;
      timeoutTitle: string;
      timeoutAdvice: string;
      personTitle: string;
      personAdvice: string;
      safetyTitle: string;
      safetyAdvice: string;
      refTitle: string;
      refAdvice: string;
      genericTitle: string;
      genericAdvice: string;
    };
  };
  billingEnums: Record<string, string>;
  footerExtra: {
    product: string;
    flagshipModels: string;
    useCases: string;
    allModels: string;
    allUseCases: string;
  };
};

const ZH: V3ExtraI18n = {
  mediaBadge: { image: '图片', video: '视频', playbook: '玩法模板' },
  pricingExtra: {
    monthly: '按月订阅',
    yearly: '按年订阅',
    save17: '买10送2 · 省17%',
    jumpPacks: '只想买积分包？↓',
    billedYearly: (price, credits) => `按年支付 $${price} / 年 · 一次性到账 ${credits} 积分`,
    subscribeYearly: (price) => `订阅年付 · $${price}/年`,
    packsBadge: '按需积分充值包 · 无需订阅',
    packsTitle: '随用随充，积分永久有效',
    packsSub:
      '不想绑定月/年订阅，或本月额度不够用？按需购买一次性积分包：无自动续费、永不过期，系统会优先消耗有有效期的订阅积分。',
    neverExpires: '永不过期',
    autoRefund: '失败自动退分',
    oneTime: '一次性',
    perCreditForever: (unit) => `约 $${unit} / 积分 · 永久有效`,
    buyPack: (price) => `立即购买 · $${price}`,
    costRefTitle: '热门模型积分消耗参考',
    costRefSub: 'AI 对话策划、全网调研与多段视频拼接均完全免费，仅真实生图/视频渲染扣分，失败自动全额退还。',
    freeLabel: '免费 · 0 积分',
    tierNames: {
      basic: '基础版 Basic',
      standard: '标准版 Standard',
      pro: '专业版 Pro',
      'pack-starter': '轻量体验包',
      'pack-creator': '创作加油包',
      'pack-studio': '商业大包',
    },
    tierBadges: {
      'standard-monthly': '最受欢迎',
      'pro-monthly': '重度创作 / 团队',
      'basic-yearly': '买10送2 · 省17%',
      'standard-yearly': '最具性价比 · 省17%',
      'pro-yearly': '立省 $198 / 年',
      'pack-creator-2200': '热门充值',
      'pack-studio-6000': '单价最省',
    },
    tierFeatures: {},
  },
  playbooksExtra: {
    readyTitle: '已就绪 · 可直接在 Studio 中一键生成',
    readySub: '在 AI 创意画板中适配你的产品与品牌配色，一键输出 2K/4K 商业成片。',
    sourceLabel: '来源：',
    originLink: '查看原始出处',
    enterPlaceholder: (label) => `输入你的${label}...`,
  },
  studioExtra: {
    defaultImg: '默认生图：',
    defaultVid: '默认视频：',
    isDefault: '默认',
    setDefault: '设为默认',
    stitchFilm: '拼接短片',
    stitchFilmFree: '拼接合成短片 (免费)',
    stitchMore: '继续拼接短片',
    grabLastFrame: '取尾帧续拍',
    continueNextShot: '取尾帧续拍下一镜',
    autoRefunded: '已自动退分',
    retry: '重试',
    retryModel: '重试当前模型',
    tryAlt: (name, credits) => `换 ${name} (${credits} 积分)`,
    detailPrefix: '接口返回：',
    uploadRefFirst: '请先上传 1 张参考图',
    uploadImageBtn: '+ 上传参考图',
    needsRefBanner: (name) => `${name} 需要先上传 1 张参考图才能生成`,
    convertTitle: '将当前图片创意转为视频方案',
    convertSub: '保留商品主体、构图与品牌色彩，由 AI 改写为含运镜、时间轴与声效的视频提示词。',
    motionLabel: '镜头运动：',
    motionPush: '缓慢推进',
    motionOrbit: '环绕拍摄',
    motionAuto: '自动推荐',
    cancel: '取消',
    rewriteVideo: '生成视频方案',
    lenLabel: '时长',
    resLabel: '画质',
    perVideo: '按条计费',
    imageModelsGroup: '生图模型',
    videoModelsGroup: '视频模型',
    previewLabel: '预览',
    activeBadge: '当前',
    errors: {
      busyTitle: '上游模型通道临时拥堵，本次渲染未成功',
      busyAdvice: '系统已自动全额退还积分（本次不扣费）。可直接重试，或一键切换下方更稳、更省积分的替代模型。',
      timeoutTitle: '上游生成响应超时',
      timeoutAdvice: '系统已自动全额退还积分。建议直接重试，或切换响应更快的替代模型继续生成。',
      personTitle: '所选模型不支持这类真人素材',
      personAdvice: '这是当前生成服务返回的限制，请检查人物素材和使用场景。',
      safetyTitle: '提示词或参考图触发了上游安全审核',
      safetyAdvice: '请核对场景、主体和参考图，在提示词编辑器中明确创作意图后再提交。',
      refTitle: '该模型需要先上传 1 张参考图',
      refAdvice: '系统未扣费。请先上传商品/首帧参考图，或直接切换下方支持纯文生的模型。',
      genericTitle: '本次渲染未能完成',
      genericAdvice: '系统已自动全额退还积分（本次不扣费）。你可以直接重试，或一键换用下方高性价比替代模型。',
    },
  },
  billingEnums: {
    active: '生效中',
    canceled: '已取消',
    completed: '已完成',
    failed: '失败（已退分）',
    pending: '排队中',
    processing: '生成中',
    grant: '入账',
    consume: '消耗',
    subscription: '订阅发放',
    renewal: '续费发放',
    payment: '积分包充值',
    refund: '失败自动退分',
    gift: '赠送积分',
    v3_image_generation: '生图消耗',
    v3_video_generation: '视频消耗',
    'v3-stitch': '免费视频拼接',
  },
  footerExtra: {
    product: '产品功能',
    flagshipModels: '旗舰模型库',
    useCases: '商业场景',
    allModels: '全部 AI 模型',
    allUseCases: '全部商业场景',
  },
};

const EN: V3ExtraI18n = {
  mediaBadge: { image: 'IMAGE', video: 'VIDEO', playbook: 'PLAYBOOK' },
  pricingExtra: {
    monthly: 'Monthly',
    yearly: 'Yearly',
    save17: 'Save 17%',
    jumpPacks: 'Need a one-time credit pack? ↓',
    billedYearly: (price, credits) => `Billed $${price}/yr · ${credits} credits upfront`,
    subscribeYearly: (price) => `Subscribe Yearly · $${price}/yr`,
    packsBadge: 'One-Time Credit Top-Up Packs',
    packsTitle: 'Pay once, keep your credits forever',
    packsSub:
      'No recurring billing or expiration dates. Great for occasional projects or topping up a busy launch — subscription credits are always used first.',
    neverExpires: 'Never expires',
    autoRefund: 'Auto-refund on error',
    oneTime: 'one-time',
    perCreditForever: (unit) => `~$${unit} / credit · never expires`,
    buyPack: (price) => `Buy Pack · $${price}`,
    costRefTitle: 'Popular Model Credit Reference',
    costRefSub: 'AI Director planning, live web research, and multi-scene video stitching are 100% free. Failed renders auto-refund.',
    freeLabel: 'Free · 0 cr',
    tierNames: {
      basic: 'Basic',
      standard: 'Standard',
      pro: 'Pro',
      'pack-starter': 'Starter Pack',
      'pack-creator': 'Creator Pack',
      'pack-studio': 'Studio Pack',
    },
    tierBadges: {
      'standard-monthly': 'Most Popular',
      'pro-monthly': 'Studio Power',
      'basic-yearly': '2 Months Free',
      'standard-yearly': 'Best Value · -17%',
      'pro-yearly': 'Save $198/yr',
      'pack-creator-2200': 'Popular Top-up',
      'pack-studio-6000': 'Lowest Pack Rate',
    },
    tierFeatures: {},
  },
  playbooksExtra: {
    readyTitle: 'Ready for Studio Rendering',
    readySub: 'Launch in Visual Studio to adapt your product & brand palette and render in 2K/4K.',
    sourceLabel: 'Source:',
    originLink: 'Original Source',
    enterPlaceholder: (label) => `Enter your ${label}...`,
  },
  studioExtra: {
    defaultImg: 'Default Img:',
    defaultVid: 'Default Vid:',
    isDefault: 'Default',
    setDefault: 'Set Default',
    stitchFilm: 'Stitch Film',
    stitchFilmFree: 'Stitch Videos (Free)',
    stitchMore: 'Stitch More Clips',
    grabLastFrame: 'Grab Last Frame',
    continueNextShot: 'Continue Next Shot',
    autoRefunded: 'Auto-refunded',
    retry: 'Retry',
    retryModel: 'Retry Model',
    tryAlt: (name, credits) => `Try ${name} (${credits} cr)`,
    detailPrefix: 'Detail: ',
    uploadRefFirst: 'Upload Reference Image First',
    uploadImageBtn: '+ Upload Image',
    needsRefBanner: (name) => `${name} requires a reference photo before generating`,
    convertTitle: 'Convert Image Concept to Video',
    convertSub: 'Preserves your product, framing & palette while rewriting the static prompt into a timed camera + foley script.',
    motionLabel: 'Motion:',
    motionPush: 'Slow Push-In',
    motionOrbit: '360° Orbit',
    motionAuto: 'Auto Director',
    cancel: 'Cancel',
    rewriteVideo: 'Rewrite as Video',
    lenLabel: 'Len',
    resLabel: 'Res',
    perVideo: 'per video',
    imageModelsGroup: 'Image Models',
    videoModelsGroup: 'Video Models',
    previewLabel: 'Preview',
    activeBadge: 'Active',
    errors: {
      busyTitle: 'Model engine is temporarily busy',
      busyAdvice: 'Credits were automatically refunded. Retry now or switch to a fast, affordable alternative below in 1 click.',
      timeoutTitle: 'Generation request timed out',
      timeoutAdvice: 'Credits were automatically refunded. Retry or switch to a faster model below.',
      personTitle: 'This model does not support this person reference',
      personAdvice: 'The selected generation service reported this restriction. Review the reference and intended use.',
      safetyTitle: 'Blocked by upstream safety filter',
      safetyAdvice: 'Review the scene, subject and reference images. Clarify the intended scene in the prompt editor before submitting again.',
      refTitle: 'This model requires a reference image',
      refAdvice: 'No credits charged. Upload a reference image first, or switch to a text-native model below.',
      genericTitle: 'Render could not complete',
      genericAdvice: 'Credits were automatically refunded. Retry now or switch to an alternative model below.',
    },
  },
  billingEnums: {
    active: 'Active',
    canceled: 'Canceled',
    completed: 'Completed',
    failed: 'Failed (Refunded)',
    pending: 'Pending',
    processing: 'Rendering',
    grant: 'Grant',
    consume: 'Consume',
    subscription: 'Subscription',
    renewal: 'Renewal',
    payment: 'Credit Pack',
    refund: 'Auto Refund',
    gift: 'Bonus',
    v3_image_generation: 'Image Render',
    v3_video_generation: 'Video Render',
    'v3-stitch': 'Free Video Stitch',
  },
  footerExtra: {
    product: 'Product',
    flagshipModels: 'Flagship Models',
    useCases: 'Use Cases',
    allModels: 'All AI Models',
    allUseCases: 'All Use Cases',
  },
};

const JA: V3ExtraI18n = {
  mediaBadge: { image: '画像', video: '動画', playbook: 'プレイブック' },
  pricingExtra: {
    monthly: '月払い',
    yearly: '年払い',
    save17: '2ヶ月分お得 · -17%',
    jumpPacks: '買い切りクレジットパック ↓',
    billedYearly: (price, credits) => `年額 $${price} 一括 · ${credits} クレジット即時付与`,
    subscribeYearly: (price) => `年払いで購読 · $${price}/年`,
    packsBadge: '買い切りクレジットパック · 定期課金なし',
    packsTitle: '必要な分だけ購入、有効期限なし',
    packsSub:
      'サブスク不要・自動更新なし。購入したクレジットは永久有効で、期限付きサブスク枠から優先消費されます。',
    neverExpires: '有効期限なし',
    autoRefund: 'エラー時自動返還',
    oneTime: '買い切り',
    perCreditForever: (unit) => `約 $${unit} / cr · 永久有効`,
    buyPack: (price) => `パックを購入 · $${price}`,
    costRefTitle: '人気モデルの消費クレジット目安',
    costRefSub: 'AI企画立案・Webリサーチ・動画結合は完全無料。失敗時はクレジットが自動全額返還されます。',
    freeLabel: '無料 · 0 cr',
    tierNames: {
      basic: 'ベーシック Basic',
      standard: 'スタンダード Standard',
      pro: 'プロ Pro',
      'pack-starter': 'スターターパック',
      'pack-creator': 'クリエイターパック',
      'pack-studio': 'スタジオ大容量パック',
    },
    tierBadges: {
      'standard-monthly': '一番人気',
      'pro-monthly': 'チーム・大量制作',
      'basic-yearly': '2ヶ月分無料',
      'standard-yearly': '最もお得 · -17%',
      'pro-yearly': '年間 $198 お得',
      'pack-creator-2200': '人気パック',
      'pack-studio-6000': '最安単価',
    },
    tierFeatures: {
      'basic-monthly': [
        '毎月 900 クレジット（Nano Banana 3 約128枚 / Veo 3.1 Lite 約52本）',
        'AIディレクター企画・Web調査・プレイブック応用が無制限',
        'ダイレクト生成 + 参考画像ロール固定（被写体 / スタイル / 開始フレーム）',
        '2K/4K/8K 商用ダウンロード & マイ作品ライブラリ',
      ],
      'standard-monthly': [
        '毎月 3,000 クレジット（Nano Banana 3 約428枚 / Veo 3.1 Lite 約176本）',
        'Kling 4.0・HappyWan・Seedream 5.5・GPT Image 2.6 など全モデル対応',
        'バックグラウンドWebhook動画レンダリング + 動画を30日間保存',
        'マルチターン一貫性ワークフロー & バージョン比較',
      ],
      'pro-monthly': [
        '毎月 6,000 クレジット（Nano Banana 3 約857枚 / Veo 3.1 Lite 約352本）',
        '4K商用動画バッチ・Kling 4.0シネマ広告向け優先キュー',
        '4K/8K印刷品質出力・ワンクリック背景透過・Topaz 4K拡大',
        '優先サポート & カスタムプレイブック対応',
      ],
      'basic-yearly': [
        '年間 10,800 クレジットを一括付与（900/月 × 12ヶ月分）',
        '月換算 $12.50 — 年間 $30 お得',
        'AI企画・ダイレクト生成・参考画像ロックをフル利用',
        '2K/4K/8K 商用ダウンロード & マイ作品ライブラリ',
      ],
      'standard-yearly': [
        '年間 36,000 クレジットを一括付与（3,000/月 × 12ヶ月分）',
        '月換算 $40.83 — 年間 $98 お得',
        '全フラッグシップ画像・4K動画モデル + 動画を30日間保存',
        'ブランド一貫性ワークフロー & バージョン履歴比較',
      ],
      'pro-yearly': [
        '年間 72,000 クレジットを一括付与（6,000/月 × 12ヶ月分）',
        '月換算 $82.50 — 年間 $198 お得（制作会社・ECチーム向け）',
        '優先動画キュー・4K/8K出力・背景透過・Topaz 4K拡大',
        '専任優先サポート & カスタムプレイブック作成',
      ],
      'pack-starter-800': [
        '800 クレジット · 買い切り（自動更新なし）',
        '有効期限なし — いつでも利用可能',
        'Nano Banana 3 約114枚 または Veo 3.1 Lite 約47本',
      ],
      'pack-creator-2200': [
        '2,200 クレジット · 買い切り（自動更新なし）',
        '有効期限なし — サブスクと併用可能',
        'Nano Banana 3 約314枚 または Veo 3.1 Lite 約129本',
      ],
      'pack-studio-6000': [
        '6,000 クレジット · 買い切り（自動更新なし）',
        '有効期限なし — 大型キャンペーンや4K動画量産に最適',
        'Nano Banana 3 約857枚 または Veo 3.1 Lite 約352本',
      ],
    },
  },
  playbooksExtra: {
    readyTitle: 'スタジオでそのまま生成可能',
    readySub: 'AIボードで自社商品に合わせて2K/4K商用ビジュアルを生成できます。',
    sourceLabel: '出典:',
    originLink: '元のソースを見る',
    enterPlaceholder: (label) => `${label}を入力...`,
  },
  studioExtra: {
    defaultImg: '既定画像:',
    defaultVid: '既定動画:',
    isDefault: '既定',
    setDefault: '既定にする',
    stitchFilm: '動画結合',
    stitchFilmFree: '動画を結合 (無料)',
    stitchMore: 'さらに動画を結合',
    grabLastFrame: '最終フレーム取得',
    continueNextShot: '最終フレームから続編',
    autoRefunded: '自動返還済',
    retry: '再試行',
    retryModel: 'このモデルで再試行',
    tryAlt: (name, credits) => `${name} に切替 (${credits} cr)`,
    detailPrefix: '詳細: ',
    uploadRefFirst: '先に参考画像をアップロード',
    uploadImageBtn: '+ 画像を追加',
    needsRefBanner: (name) => `${name} の生成には参考画像が1枚必要です`,
    convertTitle: '画像案を動画プランへ変換',
    convertSub: '被写体・構図・配色を維持したまま、カメラワークと効果音付きの動画プロンプトに変換します。',
    motionLabel: 'カメラ動き:',
    motionPush: 'スロープッシュ',
    motionOrbit: '360°周回',
    motionAuto: 'AIおまかせ',
    cancel: 'キャンセル',
    rewriteVideo: '動画プランを作成',
    lenLabel: '尺',
    resLabel: '画質',
    perVideo: '1本あたり',
    imageModelsGroup: '画像モデル',
    videoModelsGroup: '動画モデル',
    previewLabel: 'プレビュー',
    activeBadge: '使用中',
    errors: {
      busyTitle: 'モデルサーバーが一時的に混雑しています',
      busyAdvice: 'クレジットは自動返還されました。再試行するか、下の高速・低コストな代替モデルに切り替えてください。',
      timeoutTitle: '生成リクエストがタイムアウトしました',
      timeoutAdvice: 'クレジットは自動返還されました。再試行または高速モデルをお試しください。',
      personTitle: 'このモデルでは人物素材を使用できません',
      personAdvice: '生成サービスからの制限です。素材と用途をご確認ください。',
      safetyTitle: '安全フィルターによりブロックされました',
      safetyAdvice: '被写体、場面、参考画像を確認し、意図を明確にしてから再送信してください。',
      refTitle: 'このモデルには参考画像が必要です',
      refAdvice: '課金されていません。画像をアップロードするか、テキスト生成対応モデルに切り替えてください。',
      genericTitle: 'レンダリングを完了できませんでした',
      genericAdvice: 'クレジットは自動返還されました。再試行または下の代替モデルをお試しください。',
    },
  },
  billingEnums: {
    active: '有効',
    canceled: '解約済',
    completed: '完了',
    failed: '失敗（返還済）',
    pending: '待機中',
    processing: '生成中',
    grant: '付与',
    consume: '消費',
    subscription: 'サブスク付与',
    renewal: '更新付与',
    payment: 'クレジット購入',
    refund: '自動返還',
    gift: 'ボーナス',
    v3_image_generation: '画像生成',
    v3_video_generation: '動画生成',
    'v3-stitch': '無料動画結合',
  },
  footerExtra: {
    product: 'プロダクト',
    flagshipModels: '主要モデル',
    useCases: '活用シーン',
    allModels: 'すべてのAIモデル',
    allUseCases: 'すべての活用シーン',
  },
};

const KO: V3ExtraI18n = {
  mediaBadge: { image: '이미지', video: '비디오', playbook: '플레이북' },
  pricingExtra: {
    monthly: '월간 구독',
    yearly: '연간 구독',
    save17: '2개월 무료 · -17%',
    jumpPacks: '1회성 크레딧 팩 보기 ↓',
    billedYearly: (price, credits) => `연 $${price} 일시 결제 · ${credits} 크레딧 즉시 지급`,
    subscribeYearly: (price) => `연간 구독 · $${price}/년`,
    packsBadge: '1회성 크레딧 충전 팩 · 구독 없음',
    packsTitle: '필요할 때만 충전, 평생 만료 없음',
    packsSub:
      '자동 결제나 만료 기한이 없습니다. 가끔 사용하거나 캠페인 시 추가 충전하기 좋으며, 구독 크레딧이 먼저 차감됩니다.',
    neverExpires: '영구 유효',
    autoRefund: '실패 시 자동 환불',
    oneTime: '1회 결제',
    perCreditForever: (unit) => `약 $${unit} / cr · 영구 유효`,
    buyPack: (price) => `팩 구매 · $${price}`,
    costRefTitle: '인기 모델 크레딧 소모 안내',
    costRefSub: 'AI 디렉터 기획, 실시간 웹 리서치, 멀티 씬 영상 이어붙이기는 완전 무료이며 실패 시 자동 환불됩니다.',
    freeLabel: '무료 · 0 cr',
    tierNames: {
      basic: '베이직 Basic',
      standard: '스탠다드 Standard',
      pro: '프로 Pro',
      'pack-starter': '스타터 팩',
      'pack-creator': '크리에이터 팩',
      'pack-studio': '스튜디오 대용량 팩',
    },
    tierBadges: {
      'standard-monthly': '가장 인기',
      'pro-monthly': '팀 / 대량 제작',
      'basic-yearly': '2개월 무료',
      'standard-yearly': '최고 가성비 · -17%',
      'pro-yearly': '연 $198 절약',
      'pack-creator-2200': '인기 충전',
      'pack-studio-6000': '최저 단가',
    },
    tierFeatures: {
      'basic-monthly': [
        '매월 900 크레딧 (Nano Banana 3 약 128장 / Veo 3.1 Lite 약 52편)',
        'AI 크리에이티브 디렉터 기획·리서치·리믹스 무제한',
        '바로 생성 + 참고 이미지 역할 고정 (제품 / 스타일 / 첫 프레임)',
        '2K/4K/8K 상업용 다운로드 및 내 작품 라이브러리',
      ],
      'standard-monthly': [
        '매월 3,000 크레딧 (Nano Banana 3 약 428장 / Veo 3.1 Lite 약 176편)',
        'Kling 4.0, HappyWan, Seedream 5.5, GPT Image 2.6 등 전체 모델 이용',
        '백그라운드 Webhook 영상 렌더링 + 영상 30일 보관',
        '브랜드 일관성 멀티턴 워크플로우 및 버전 비교',
      ],
      'pro-monthly': [
        '매월 6,000 크레딧 (Nano Banana 3 약 857장 / Veo 3.1 Lite 약 352편)',
        '4K 상업용 영상 배치 및 Kling 4.0 시네마 광고 우선 큐',
        '4K/8K 인쇄용 출력, 원클릭 누끼 제거, Topaz 4K 업스케일',
        '우선 고객 지원 및 맞춤형 플레이북 요청',
      ],
      'basic-yearly': [
        '연간 10,800 크레딧 일괄 지급 (900/월 × 12개월)',
        '월 환산 $12.50 — 연간 $30 절약',
        'AI 기획·바로 생성·참고 이미지 역할 고정 전체 지원',
        '2K/4K/8K 상업용 다운로드 및 내 작품 라이브러리',
      ],
      'standard-yearly': [
        '연간 36,000 크레딧 일괄 지급 (3,000/월 × 12개월)',
        '월 환산 $40.83 — 연간 $98 절약',
        '전체 플래그십 이미지·4K 영상 모델 + 영상 30일 보관',
        '브랜드 일관성 워크플로우 및 버전 히스토리 비교',
      ],
      'pro-yearly': [
        '연간 72,000 크레딧 일괄 지급 (6,000/월 × 12개월)',
        '월 환산 $82.50 — 연간 $198 절약 (에이전시·커머스 팀 추천)',
        '우선 동시 영상 큐, 4K/8K 출력, 누끼 제거, Topaz 4K 확대',
        '전담 우선 지원 및 맞춤 상업용 플레이북 구성',
      ],
      'pack-starter-800': [
        '800 크레딧 · 1회성 결제 (자동 갱신 없음)',
        '영구 유효 — 원할 때 언제든 사용',
        'Nano Banana 3 약 114장 또는 Veo 3.1 Lite 약 47편',
      ],
      'pack-creator-2200': [
        '2,200 크레딧 · 1회성 결제 (자동 갱신 없음)',
        '영구 유효 — 기존 구독과 합산 사용 가능',
        'Nano Banana 3 약 314장 또는 Veo 3.1 Lite 약 129편',
      ],
      'pack-studio-6000': [
        '6,000 크레딧 · 1회성 결제 (자동 갱신 없음)',
        '영구 유효 — 대형 캠페인 및 4K 영상 집중 제작에 최적',
        'Nano Banana 3 약 857장 또는 Veo 3.1 Lite 약 352편',
      ],
    },
  },
  playbooksExtra: {
    readyTitle: '스튜디오에서 바로 렌더링 가능',
    readySub: 'AI 보드에서 내 제품에 맞게 2K/4K 상업용 비주얼로 변환해 보세요.',
    sourceLabel: '출처:',
    originLink: '원본 보기',
    enterPlaceholder: (label) => `${label} 입력...`,
  },
  studioExtra: {
    defaultImg: '기본 이미지:',
    defaultVid: '기본 영상:',
    isDefault: '기본값',
    setDefault: '기본 설정',
    stitchFilm: '영상 합치기',
    stitchFilmFree: '영상 이어붙이기 (무료)',
    stitchMore: '영상 더 합치기',
    grabLastFrame: '마지막 프레임 추출',
    continueNextShot: '끝 프레임으로 다음 컷',
    autoRefunded: '자동 환불됨',
    retry: '재시도',
    retryModel: '현재 모델 재시도',
    tryAlt: (name, credits) => `${name} 전환 (${credits} cr)`,
    detailPrefix: '상세: ',
    uploadRefFirst: '먼저 참고 이미지를 업로드하세요',
    uploadImageBtn: '+ 이미지 업로드',
    needsRefBanner: (name) => `${name} 모델은 참고 이미지 1장이 필요합니다`,
    convertTitle: '이미지 시안을 영상 플랜으로 변환',
    convertSub: '제품과 구도·색상을 유지한 채 카메라 무빙과 사운드가 포함된 영상 프롬프트로 재작성합니다.',
    motionLabel: '카메라 무빙:',
    motionPush: '천천히 줌인',
    motionOrbit: '360° 회전',
    motionAuto: 'AI 추천',
    cancel: '취소',
    rewriteVideo: '영상 시안 생성',
    lenLabel: '길이',
    resLabel: '화질',
    perVideo: '편당',
    imageModelsGroup: '이미지 모델',
    videoModelsGroup: '영상 모델',
    previewLabel: '미리보기',
    activeBadge: '현재',
    errors: {
      busyTitle: '모델 서버가 일시적으로 혼잡합니다',
      busyAdvice: '크레딧이 자동 환불되었습니다. 바로 재시도하거나 아래 빠르고 저렴한 대체 모델로 전환해 보세요.',
      timeoutTitle: '생성 요청 시간이 초과되었습니다',
      timeoutAdvice: '크레딧이 자동 환불되었습니다. 재시도하거나 더 빠른 모델로 전환해 보세요.',
      personTitle: '이 모델에서는 해당 인물 자료를 지원하지 않습니다',
      personAdvice: '생성 서비스에서 반환한 제한입니다. 자료와 사용 목적을 확인하세요.',
      safetyTitle: '안전 필터에 의해 차단되었습니다',
      safetyAdvice: '장면과 피사체, 참고 이미지를 확인하고 의도를 명확하게 작성한 뒤 다시 제출하세요.',
      refTitle: '이 모델은 참고 이미지가 필요합니다',
      refAdvice: '크레딧이 차감되지 않았습니다. 이미지를 먼저 업로드하거나 텍스트 생성 모델로 전환하세요.',
      genericTitle: '렌더링을 완료하지 못했습니다',
      genericAdvice: '크레딧이 자동 환불되었습니다. 재시도하거나 아래 대체 모델로 전환해 보세요.',
    },
  },
  billingEnums: {
    active: '활성',
    canceled: '취소됨',
    completed: '완료',
    failed: '실패 (환불됨)',
    pending: '대기 중',
    processing: '생성 중',
    grant: '지급',
    consume: '사용',
    subscription: '구독 지급',
    renewal: '갱신 지급',
    payment: '크레딧 팩',
    refund: '자동 환불',
    gift: '보너스',
    v3_image_generation: '이미지 생성',
    v3_video_generation: '영상 생성',
    'v3-stitch': '무료 영상 병합',
  },
  footerExtra: {
    product: '제품',
    flagshipModels: '플래그십 모델',
    useCases: '활용 사례',
    allModels: '전체 AI 모델',
    allUseCases: '전체 활용 사례',
  },
};

const ES: V3ExtraI18n = {
  mediaBadge: { image: 'IMAGEN', video: 'VIDEO', playbook: 'GUÍA' },
  pricingExtra: {
    monthly: 'Mensual',
    yearly: 'Anual',
    save17: 'Ahorra 17%',
    jumpPacks: '¿Prefieres un paquete único? ↓',
    billedYearly: (price, credits) => `Facturado $${price}/año · ${credits} créditos al instante`,
    subscribeYearly: (price) => `Suscripción Anual · $${price}/año`,
    packsBadge: 'Paquetes de Créditos Sin Suscripción',
    packsTitle: 'Paga una vez, tus créditos nunca caducan',
    packsSub:
      'Sin renovación automática ni fecha de vencimiento. Ideal para proyectos puntuales o recargas; los créditos de suscripción se usan primero.',
    neverExpires: 'No caducan',
    autoRefund: 'Reembolso automático en error',
    oneTime: 'pago único',
    perCreditForever: (unit) => `~$${unit} / crédito · sin caducidad`,
    buyPack: (price) => `Comprar Paquete · $${price}`,
    costRefTitle: 'Referencia de Créditos por Modelo',
    costRefSub: 'La estrategia IA, búsqueda web y unión de escenas en video son 100% gratis. Los fallos se reembolsan automáticamente.',
    freeLabel: 'Gratis · 0 cr',
    tierNames: {
      basic: 'Básico',
      standard: 'Estándar',
      pro: 'Pro',
      'pack-starter': 'Paquete Inicial',
      'pack-creator': 'Paquete Creador',
      'pack-studio': 'Paquete Estudio',
    },
    tierBadges: {
      'standard-monthly': 'Más Popular',
      'pro-monthly': 'Estudio / Equipo',
      'basic-yearly': '2 Meses Gratis',
      'standard-yearly': 'Mejor Valor · -17%',
      'pro-yearly': 'Ahorra $198/año',
      'pack-creator-2200': 'Recarga Popular',
      'pack-studio-6000': 'Mejor Tarifa',
    },
    tierFeatures: {
      'basic-monthly': [
        '900 créditos/mes (~128 imágenes Nano Banana 3 o ~52 videos Veo 3.1 Lite)',
        'Director Creativo IA, búsqueda web y remixes ilimitados',
        'Generación Directa + Roles de Referencia (Sujeto / Estilo / Primer Frame)',
        'Descargas comerciales 2K/4K/8K y Biblioteca de Obras',
      ],
      'standard-monthly': [
        '3,000 créditos/mes (~428 imágenes Nano Banana 3 o ~176 videos Veo 3.1 Lite)',
        'Acceso total a Kling 4.0, HappyWan, Seedream 5.5 y GPT Image 2.6',
        'Renderizado de video en segundo plano + vídeos guardados 30 días',
        'Flujos de coherencia de marca y comparador de versiones',
      ],
      'pro-monthly': [
        '6,000 créditos/mes (~857 imágenes Nano Banana 3 o ~352 videos Veo 3.1 Lite)',
        'Cola prioritaria para lotes de video 4K y anuncios Kling 4.0',
        'Exportaciones 4K/8K, recorte en 1 clic y escalado Topaz 4K',
        'Soporte prioritario y plantillas comerciales a medida',
      ],
      'basic-yearly': [
        '10,800 créditos anuales al instante (900/mes × 12)',
        'Solo $12.50/mes pagado anualmente — ahorra $30 al año',
        'Director Creativo IA, Generación Directa y bloqueo de referencias',
        'Descargas comerciales 2K/4K/8K y Biblioteca de Obras',
      ],
      'standard-yearly': [
        '36,000 créditos anuales al instante (3,000/mes × 12)',
        'Solo $40.83/mes pagado anualmente — ahorra $98 al año',
        'Todos los modelos insignia de Imagen y Video 4K + vídeos guardados 30 días',
        'Flujos de coherencia de marca y comparación de versiones',
      ],
      'pro-yearly': [
        '72,000 créditos anuales al instante (6,000/mes × 12)',
        'Solo $82.50/mes — ideal para agencias y equipos de alto volumen',
        'Cola prioritaria de video, exportaciones 4K/8K y Topaz 4K',
        'Soporte prioritario dedicado y guías comerciales a medida',
      ],
      'pack-starter-800': [
        '800 créditos · Pago único, sin suscripción',
        'Nunca caducan — úsalos a tu ritmo',
        '~114 imágenes Nano Banana 3 o ~47 videos Veo 3.1 Lite',
      ],
      'pack-creator-2200': [
        '2,200 créditos · Pago único, sin suscripción',
        'Nunca caducan — compatibles con cualquier suscripción',
        '~314 imágenes Nano Banana 3 o ~129 videos Veo 3.1 Lite',
      ],
      'pack-studio-6000': [
        '6,000 créditos · Pago único, sin suscripción',
        'Nunca caducan — ideal para lanzamientos y campañas 4K',
        '~857 imágenes Nano Banana 3 o ~352 videos Veo 3.1 Lite',
      ],
    },
  },
  playbooksExtra: {
    readyTitle: 'Listo para Renderizar en el Estudio',
    readySub: 'Abre este playbook en el Estudio IA para adaptarlo a tu producto en 2K/4K.',
    sourceLabel: 'Fuente:',
    originLink: 'Fuente Original',
    enterPlaceholder: (label) => `Escribe tu ${label}...`,
  },
  studioExtra: {
    defaultImg: 'Img Predet.:',
    defaultVid: 'Vid Predet.:',
    isDefault: 'Predet.',
    setDefault: 'Fijar Predet.',
    stitchFilm: 'Unir Escenas',
    stitchFilmFree: 'Unir Videos (Gratis)',
    stitchMore: 'Unir Más Clips',
    grabLastFrame: 'Capturar Último Frame',
    continueNextShot: 'Continuar Siguiente Escena',
    autoRefunded: 'Reembolsado',
    retry: 'Reintentar',
    retryModel: 'Reintentar Modelo',
    tryAlt: (name, credits) => `Probar ${name} (${credits} cr)`,
    detailPrefix: 'Detalle: ',
    uploadRefFirst: 'Sube una Imagen de Referencia',
    uploadImageBtn: '+ Subir Imagen',
    needsRefBanner: (name) => `${name} requiere subir 1 imagen de referencia`,
    convertTitle: 'Convertir Concepto de Imagen a Video',
    convertSub: 'Conserva tu producto y paleta mientras reescribe el prompt en un guion con cámara y sonido.',
    motionLabel: 'Movimiento:',
    motionPush: 'Acercamiento Lento',
    motionOrbit: 'Órbita 360°',
    motionAuto: 'Automático',
    cancel: 'Cancelar',
    rewriteVideo: 'Crear Guion de Video',
    lenLabel: 'Dur.',
    resLabel: 'Cal.',
    perVideo: 'por video',
    imageModelsGroup: 'Modelos de Imagen',
    videoModelsGroup: 'Modelos de Video',
    previewLabel: 'Ver',
    activeBadge: 'Activo',
    errors: {
      busyTitle: 'El motor del modelo está temporalmente ocupado',
      busyAdvice: 'Tus créditos se reembolsaron automáticamente. Reintenta o cambia a una alternativa rápida abajo.',
      timeoutTitle: 'Tiempo de espera agotado',
      timeoutAdvice: 'Tus créditos se reembolsaron automáticamente. Reintenta o prueba un modelo más rápido.',
      personTitle: 'Este modelo no admite esta referencia personal',
      personAdvice: 'Es una restricción del servicio de generación. Revisa la referencia y su uso.',
      safetyTitle: 'Bloqueado por filtro de seguridad',
      safetyAdvice: 'Revisa la escena, el sujeto y las referencias. Aclara tu intención antes de volver a enviar.',
      refTitle: 'Este modelo requiere una imagen de referencia',
      refAdvice: 'No se cobraron créditos. Sube una imagen o cambia a un modelo de texto.',
      genericTitle: 'No se pudo completar el renderizado',
      genericAdvice: 'Tus créditos se reembolsaron automáticamente. Reintenta o cambia a otro modelo abajo.',
    },
  },
  billingEnums: {
    active: 'Activo',
    canceled: 'Cancelado',
    completed: 'Completado',
    failed: 'Fallido (Reembolsado)',
    pending: 'Pendiente',
    processing: 'Generando',
    grant: 'Abono',
    consume: 'Consumo',
    subscription: 'Suscripción',
    renewal: 'Renovación',
    payment: 'Paquete Créditos',
    refund: 'Reembolso',
    gift: 'Bono',
    v3_image_generation: 'Imagen',
    v3_video_generation: 'Video',
    'v3-stitch': 'Unión Gratis',
  },
  footerExtra: {
    product: 'Producto',
    flagshipModels: 'Modelos Insignia',
    useCases: 'Casos de Uso',
    allModels: 'Todos los Modelos IA',
    allUseCases: 'Todos los Casos de Uso',
  },
};

const FR: V3ExtraI18n = {
  mediaBadge: { image: 'IMAGE', video: 'VIDÉO', playbook: 'GUIDE' },
  pricingExtra: {
    monthly: 'Mensuel',
    yearly: 'Annuel',
    save17: 'Économisez 17%',
    jumpPacks: 'Besoin d’un pack sans abonnement ? ↓',
    billedYearly: (price, credits) => `Facturé $${price}/an · ${credits} crédits immédiatement`,
    subscribeYearly: (price) => `S’abonner à l’année · $${price}/an`,
    packsBadge: 'Packs de Crédits Sans Abonnement',
    packsTitle: 'Payez une fois, crédits valables à vie',
    packsSub:
      'Aucun renouvellement automatique ni date d’expiration. Idéal pour des projets ponctuels — les crédits d’abonnement sont utilisés en priorité.',
    neverExpires: 'Sans expiration',
    autoRefund: 'Remboursement auto en cas d’erreur',
    oneTime: 'paiement unique',
    perCreditForever: (unit) => `~$${unit} / crédit · valable à vie`,
    buyPack: (price) => `Acheter le Pack · $${price}`,
    costRefTitle: 'Coût Indicatif par Modèle Populaire',
    costRefSub: 'Stratégie IA, recherche web et assemblage multi-scènes vidéo sont 100% gratuits. Remboursement auto en cas d’échec.',
    freeLabel: 'Gratuit · 0 cr',
    tierNames: {
      basic: 'Basique',
      standard: 'Standard',
      pro: 'Pro',
      'pack-starter': 'Pack Découverte',
      'pack-creator': 'Pack Créateur',
      'pack-studio': 'Pack Studio',
    },
    tierBadges: {
      'standard-monthly': 'Plus Populaire',
      'pro-monthly': 'Studio / Équipe',
      'basic-yearly': '2 Mois Offerts',
      'standard-yearly': 'Meilleur Choix · -17%',
      'pro-yearly': 'Économisez $198/an',
      'pack-creator-2200': 'Pack Populaire',
      'pack-studio-6000': 'Meilleur Tarif',
    },
    tierFeatures: {
      'basic-monthly': [
        '900 crédits/mois (~128 visuels Nano Banana 3 ou ~52 vidéos Veo 3.1 Lite)',
        'Directeur Créatif IA, recherche web et remixes illimités',
        'Génération Directe + Rôles de Référence (Sujet / Style / Image Début)',
        'Téléchargements commerciaux 2K/4K/8K & Bibliothèque d’Œuvres',
      ],
      'standard-monthly': [
        '3 000 crédits/mois (~428 visuels Nano Banana 3 ou ~176 vidéos Veo 3.1 Lite)',
        'Accès complet à Kling 4.0, HappyWan, Seedream 5.5 et GPT Image 2.6',
        'Rendu vidéo Webhook en arrière-plan + vidéos conservées 30 jours',
        'Cohérence de marque multi-tours et comparaison de versions',
      ],
      'pro-monthly': [
        '6 000 crédits/mois (~857 visuels Nano Banana 3 ou ~352 vidéos Veo 3.1 Lite)',
        'File prioritaire pour vidéos commerciales 4K et pubs Kling 4.0',
        'Exports 4K/8K, détourage 1 clic et upscaling Topaz 4K',
        'Support prioritaire et playbooks commerciaux sur mesure',
      ],
      'basic-yearly': [
        '10 800 crédits annuels crédités d’avance (900/mois × 12)',
        'Seulement $12.50/mois en annuel — économisez $30 par an',
        'Directeur Créatif IA, Génération Directe et verrouillage de références',
        'Téléchargements commerciaux 2K/4K/8K & Bibliothèque d’Œuvres',
      ],
      'standard-yearly': [
        '36 000 crédits annuels crédités d’avance (3 000/mois × 12)',
        'Seulement $40.83/mois en annuel — économisez $98 par an',
        'Tous les modèles phares Image & Vidéo 4K + vidéos conservées 30 jours',
        'Workflows de marque multi-tours et comparateur de versions',
      ],
      'pro-yearly': [
        '72 000 crédits annuels crédités d’avance (6 000/mois × 12)',
        'Seulement $82.50/mois — conçu pour agences et équipes créatives',
        'File vidéo prioritaire, exports 4K/8K, détourage & Topaz 4K',
        'Support dédié prioritaire et playbooks commerciaux personnalisés',
      ],
      'pack-starter-800': [
        '800 crédits · Paiement unique, sans abonnement',
        'Sans expiration — utilisez-les à votre rythme',
        '~114 visuels Nano Banana 3 ou ~47 vidéos Veo 3.1 Lite',
      ],
      'pack-creator-2200': [
        '2 200 crédits · Paiement unique, sans abonnement',
        'Sans expiration — cumulable avec tout abonnement',
        '~314 visuels Nano Banana 3 ou ~129 vidéos Veo 3.1 Lite',
      ],
      'pack-studio-6000': [
        '6 000 crédits · Paiement unique, sans abonnement',
        'Sans expiration — idéal pour campagnes et rafales vidéo 4K',
        '~857 visuels Nano Banana 3 ou ~352 vidéos Veo 3.1 Lite',
      ],
    },
  },
  playbooksExtra: {
    readyTitle: 'Prêt pour le Rendu Studio',
    readySub: 'Ouvrez dans le Studio IA pour adapter à votre produit et générer en 2K/4K.',
    sourceLabel: 'Source :',
    originLink: 'Source Originale',
    enterPlaceholder: (label) => `Saisissez votre ${label}...`,
  },
  studioExtra: {
    defaultImg: 'Img Défaut :',
    defaultVid: 'Vid Défaut :',
    isDefault: 'Défaut',
    setDefault: 'Par défaut',
    stitchFilm: 'Assembler Vidéo',
    stitchFilmFree: 'Assembler Vidéos (Gratuit)',
    stitchMore: 'Assembler Plus de Clips',
    grabLastFrame: 'Capturer Fin',
    continueNextShot: 'Plan Suivant (Fin)',
    autoRefunded: 'Remboursé',
    retry: 'Réessayer',
    retryModel: 'Réessayer ce Modèle',
    tryAlt: (name, credits) => `Essayer ${name} (${credits} cr)`,
    detailPrefix: 'Détail : ',
    uploadRefFirst: 'Ajoutez d’abord une Image Réf',
    uploadImageBtn: '+ Ajouter Image',
    needsRefBanner: (name) => `${name} nécessite une image de référence`,
    convertTitle: 'Convertir le Concept Image en Vidéo',
    convertSub: 'Conserve votre produit et palette tout en réécrivant le prompt avec caméra et bande sonore.',
    motionLabel: 'Mouvement :',
    motionPush: 'Zoom Lent',
    motionOrbit: 'Orbite 360°',
    motionAuto: 'Automatique',
    cancel: 'Annuler',
    rewriteVideo: 'Créer Scénario Vidéo',
    lenLabel: 'Durée',
    resLabel: 'Qual.',
    perVideo: 'par vidéo',
    imageModelsGroup: 'Modèles Image',
    videoModelsGroup: 'Modèles Vidéo',
    previewLabel: 'Aperçu',
    activeBadge: 'Actif',
    errors: {
      busyTitle: 'Le moteur du modèle est temporairement saturé',
      busyAdvice: 'Vos crédits ont été remboursés automatiquement. Réessayez ou passez sur une alternative ci-dessous.',
      timeoutTitle: 'Délai d’attente dépassé',
      timeoutAdvice: 'Vos crédits ont été remboursés. Réessayez ou choisissez un modèle plus rapide.',
      personTitle: 'Ce modèle refuse cette référence de personne',
      personAdvice: 'Le service de génération signale cette restriction. Vérifiez la référence et son usage.',
      safetyTitle: 'Bloqué par le filtre de sécurité',
      safetyAdvice: 'Vérifiez la scène, le sujet et les références. Précisez votre intention avant de renvoyer la demande.',
      refTitle: 'Ce modèle nécessite une image de référence',
      refAdvice: 'Aucun crédit débité. Importez une image ou passez à un modèle texte.',
      genericTitle: 'Le rendu n’a pas pu aboutir',
      genericAdvice: 'Vos crédits ont été remboursés automatiquement. Réessayez ou essayez un autre modèle ci-dessous.',
    },
  },
  billingEnums: {
    active: 'Actif',
    canceled: 'Annulé',
    completed: 'Terminé',
    failed: 'Échec (Remboursé)',
    pending: 'En attente',
    processing: 'En cours',
    grant: 'Crédit',
    consume: 'Débit',
    subscription: 'Abonnement',
    renewal: 'Renouvellement',
    payment: 'Pack Crédits',
    refund: 'Remboursement',
    gift: 'Bonus',
    v3_image_generation: 'Rendu Image',
    v3_video_generation: 'Rendu Vidéo',
    'v3-stitch': 'Assemblage Gratuit',
  },
  footerExtra: {
    product: 'Produit',
    flagshipModels: 'Modèles Phares',
    useCases: 'Cas d’Usage',
    allModels: 'Tous les Modèles IA',
    allUseCases: 'Tous les Cas d’Usage',
  },
};

const MAP: Record<Locale, V3ExtraI18n> = {
  zh: ZH,
  en: EN,
  ja: JA,
  ko: KO,
  es: ES,
  fr: FR,
};

export function getV3ExtraI18n(locale: Locale): V3ExtraI18n {
  return MAP[locale] || EN;
}
