import type { Locale } from './locale';
import { MODEL_COUNTS } from '@/lib/ai/model-catalog';

const MC = MODEL_COUNTS.total;

export type UiDictionary = {
  nav: {
    studio: string;
    playbooks: string;
    pricing: string;
    admin: string;
    signIn: string;
    startFree: string;
  };
  landing: {
    eyebrowPrefix: string;
    eyebrowSuffix: string;
    heroLine1: string;
    heroLine2Pre: string;
    heroHighlight: string;
    heroLine2Post: string;
    heroSub: string;
    inputPlaceholder: string;
    launchBtn: string;
    tryBrief: string;
    openBoard: string;
    teardown: string;
    remix: string;
    pillarsEyebrow: string;
    pillarsTitle: string;
    pillarsSub: string;
    galleryEyebrow: string;
    galleryTitle: string;
    feedEyebrow: string;
    feedBrowseAll: string;
    ctaBadge: string;
    ctaTitle: string;
    ctaSub: string;
    ctaPrimary: string;
    ctaSecondary: string;
    footerTagline: string;
    billing: string;
  };
  studio: {
    boards: string;
    newBoard: string;
    playbooks: string;
    composing: string;
    badge: string;
    headline: string;
    sub: string;
    startersTitle: string;
    startersHint: string;
    launchCard: string;
    runBtn: string;
    directBtn: string;
    placeholderDefault: string;
    placeholderSelected: string;
  };
  admin: {
    consoleTitle: string;
    localMode: string;
    verified: string;
    overview: string;
    telemetry: string;
    analytics: string;
    playbooks: string;
    kb: string;
    users: string;
    billing: string;
    tasks: string;
    settings: string;
    backStudio: string;
  };
};

export const MESSAGES: Record<Locale, UiDictionary> = {
  en: {
    nav: {
      studio: 'Studio',
      playbooks: 'Explore',
      pricing: 'Pricing',
      admin: 'Admin',
      signIn: 'Sign in',
      startFree: 'Start Free',
    },
    landing: {
      eyebrowPrefix: 'Daily Multimodal Playbooks ·',
      eyebrowSuffix: `Image & Video Workflows · ${MC} AI Models`,
      heroLine1: 'Stop guessing prompts.',
      heroLine2Pre: 'Direct',
      heroHighlight: 'studio visuals & video',
      heroLine2Post: 'with an Agent.',
      heroSub:
        'Tell our AI Creative Director your goal. It runs live web research, pulls daily-curated Nano Banana, Veo 3.1, Kling 4.0 & Seedance playbooks, builds a Spatial Project Board, and renders 2K/4K visuals and video in one click.',
      inputPlaceholder:
        'Describe your visual or video brief — e.g., 4K commercial reveal for a matte ceramic matcha set...',
      launchBtn: 'Direct This Visual',
      tryBrief: 'Try a brief:',
      openBoard: 'Open This Board in Studio',
      teardown: 'Teardown',
      remix: 'Remix in Studio',
      pillarsEyebrow: 'BEYOND PROMPT CHATBOXES',
      pillarsTitle: 'Research, art-direct, and render — images & video on one board.',
      pillarsSub:
        `Most AI tools hand you an empty box. AIImageVideo combines live web research, daily-harvested image & video playbooks, and ${MC} flagship models into one spatial studio.`,
      galleryEyebrow: 'VERIFIED MULTIMODAL PLAYBOOKS',
      galleryTitle: 'Every visual and film comes with its complete strategy teardown.',
      feedEyebrow: 'FRESH FROM GITHUB & SERPER PIPELINE',
      feedBrowseAll: 'Explore all inspiration',
      ctaBadge: 'FREE TO PLAN & RESEARCH · PAY ONLY WHEN YOU RENDER',
      ctaTitle: 'Direct your next visual & video campaign in minutes, not hours.',
      ctaSub:
        'Plan on the Spatial Board and research live market trends free. Existing AIImageVideo subscribers automatically keep their active plan and credit balance.',
      ctaPrimary: 'Launch Visual Studio Free',
      ctaSecondary: 'View Credit Plans',
      footerTagline: 'AI Creative Director Board & Multimodal Playbook Studio',
      billing: 'Billing',
    },
    studio: {
      boards: 'Boards',
      newBoard: 'New Board',
      playbooks: 'Explore',
      composing: 'AI Director is planning...',
      badge: `AI Visual & Video Creative Director · ${MC} Studio Models`,
      headline: 'Describe your idea. Your AI Creative Director plans & renders it.',
      sub: 'Chat naturally about your product or campaign. Your Agent automatically pulls live trend insights & curated inspiration to craft ready-to-render image and video concepts.',
      startersTitle: '1-Click Creative Starters',
      startersHint: 'Click any starter to launch the split-pane Creative Director',
      launchCard: 'Launch Studio →',
      runBtn: 'Run',
      directBtn: 'Create',
      placeholderDefault:
        'Describe an image, poster, or 4K video — or paste a competitor URL / drop a reference photo...',
      placeholderSelected: 'Refine this card (change backdrop, switch to video, edit copy)...',
    },
    admin: {
      consoleTitle: 'V3 Admin Console',
      localMode: 'Localhost Dev Mode',
      verified: 'Admin Verified',
      overview: 'Overview',
      telemetry: 'Health & Tokens',
      analytics: 'Growth & AI Analyst',
      playbooks: 'Playbooks CMS',
      kb: 'Harvester & LLM',
      users: 'Users & Credits',
      billing: 'Subs & Billing',
      tasks: 'Tasks & Boards',
      settings: 'System Config',
      backStudio: 'Back to Visual Studio',
    },
  },
  zh: {
    nav: {
      studio: 'Agent 画板',
      playbooks: '灵感广场',
      pricing: '定价',
      admin: '管理后台',
      signIn: '登录',
      startFree: '免费开始',
    },
    landing: {
      eyebrowPrefix: '每日自动采集多模态知识库 · 已收录',
      eyebrowSuffix: `套生图与视频攻略 · 接入 ${MC} 款最新旗舰模型`,
      heroLine1: '你的 AI 视觉与视频总监，',
      heroLine2Pre: '把需求直接铺成',
      heroHighlight: '商业级图文与短片',
      heroLine2Post: '',
      heroSub:
        '告诉 Agent 你的产品或营销目标。它会自动全网调研趋势、检索每日更新的 Nano Banana / Veo 3.1 / Kling 4.0 / Seedance 玩法库，在空间画板输出策略简报与 3 套方案，一键渲染 2K 大片与 4K 商业视频。',
      inputPlaceholder:
        '输入你的视觉或视频任务，例如：调研冷萃茶饮爆款广告趋势，并铺设图文+视频方案...',
      launchBtn: '进入画板策划',
      tryBrief: '一键试跑：',
      openBoard: '用这套模板启动画板',
      teardown: '看拆解',
      remix: '复制同款方案',
      pillarsEyebrow: '为什么不是普通聊天框',
      pillarsTitle: '从全网调研、策略简报到图文/视频成片，一站式铺板执行',
      pillarsSub:
        `普通生图工具只给你一个空白框；AIImageVideo 把实时搜索、多模态玩法库与 ${MC} 款最新旗舰生图/视频模型融进同一张导演画板。`,
      galleryEyebrow: '真实多模态垂类样片画廊',
      galleryTitle: '每一张大片与商业短片，背后都有一套可复用的视觉公式',
      feedEyebrow: 'GITHUB & SERPER 每日自动采集入库',
      feedBrowseAll: '逛逛灵感广场',
      ctaBadge: '调研与画板策划免费 · 仅在真实渲染成片时消耗积分',
      ctaTitle: '把下一个图文与视频营销方案，交给你的 AI 导演画板。',
      ctaSub:
        '无需信用卡即可免费使用全网调研与空间画板；原 AIImageVideo 订阅用户登录后自动同步现有方案与积分余额。',
      ctaPrimary: '免费打开视觉画板',
      ctaSecondary: '查看积分定价',
      footerTagline: 'AI 视觉与视频导演画板 · 每日多模态玩法知识库',
      billing: '订阅与账单',
    },
    studio: {
      boards: '项目板',
      newBoard: '新建画板',
      playbooks: '灵感广场',
      composing: 'AI 创意总监正在为你构思...',
      badge: `AI 视觉与视频创意总监 · ${MC} 款旗舰生图与 4K 视频模型`,
      headline: '说出你的想法，AI 创意总监帮你策划并生成成品',
      sub: '像跟专业设计师聊天一样描述你的产品或目标，Agent 会自动结合热门灵感与实时趋势，为你规划多套视觉与视频方案并一键出片。',
      startersTitle: '一键体验 · 热门创作场景',
      startersHint: '点击任意卡片，体验左聊右出的丝滑创作流',
      launchCard: '开启对话创作 →',
      runBtn: '执行',
      directBtn: '开始创作',
      placeholderDefault:
        '描述你想做的产品主图、海报或 4K 短片，也支持直接粘贴竞品网址或拖入参考图...',
      placeholderSelected: '针对选中卡片下达修改指令（换风格、转成视频、改文案）...',
    },
    admin: {
      consoleTitle: 'V3 运营管理后台',
      localMode: '本地开发直通模式',
      verified: '管理员身份已验证',
      overview: '总览仪表盘',
      telemetry: '健康监控 & Token',
      analytics: '增长画像 & AI 分析',
      playbooks: 'Playbooks 内容库',
      kb: '采集引擎 & LLM',
      users: '用户与积分划拨',
      billing: '订阅与账单流水',
      tasks: '出图任务与画板',
      settings: '系统密钥配置',
      backStudio: '返回视觉工作台',
    },
  },
  es: {
    nav: {
      studio: 'Estudio',
      playbooks: 'Explorar',
      pricing: 'Precios',
      admin: 'Admin',
      signIn: 'Iniciar sesión',
      startFree: 'Empezar gratis',
    },
    landing: {
      eyebrowPrefix: 'Guías Multimodales Diarias ·',
      eyebrowSuffix: `Flujos de Imagen y Video · ${MC} Modelos IA`,
      heroLine1: 'Deja de adivinar prompts.',
      heroLine2Pre: 'Dirige',
      heroHighlight: 'visuales y video pro',
      heroLine2Post: 'con un Agente.',
      heroSub:
        'Cuéntale tu objetivo a nuestro Director Creativo IA. Investiga tendencias en tiempo real, consulta guías de Nano Banana, Veo 3.1, Kling 4.0 y Seedance, arma un tablero estratégico y renderiza en 2K/4K con un clic.',
      inputPlaceholder:
        'Describe tu campaña visual o video — ej., anuncio 4K para un set de cerámica artesanal...',
      launchBtn: 'Dirigir en Estudio',
      tryBrief: 'Prueba un brief:',
      openBoard: 'Abrir este tablero en Estudio',
      teardown: 'Análisis',
      remix: 'Reutilizar en Estudio',
      pillarsEyebrow: 'MÁS ALLÁ DE UN CHAT DE PROMPTS',
      pillarsTitle: 'Investiga, dirige arte y renderiza — imagen y video en un tablero.',
      pillarsSub:
        `AIImageVideo une búsqueda web en vivo, guías diarias y ${MC} modelos líderes de imagen y video en un solo tablero espacial.`,
      galleryEyebrow: 'GALERÍA DE GUÍAS VERIFICADAS',
      galleryTitle: 'Cada pieza incluye su fórmula visual y estrategia completa.',
      feedEyebrow: 'RECIÉN CAPTURADO DE GITHUB Y WEB',
      feedBrowseAll: 'Explorar todas las Guías',
      ctaBadge: 'PLANIFICA GRATIS · PAGA SOLO AL RENDERIZAR',
      ctaTitle: 'Dirige tu próxima campaña visual y de video en minutos.',
      ctaSub:
        'Planifica sin tarjeta. Los suscriptores actuales de AIImageVideo conservan automáticamente su plan y saldo de créditos.',
      ctaPrimary: 'Abrir Estudio Gratis',
      ctaSecondary: 'Ver Planes de Créditos',
      footerTagline: 'Director Creativo IA y Estudio Multimodal de Guías',
      billing: 'Facturación',
    },
    studio: {
      boards: 'Tableros',
      newBoard: 'Nuevo Tablero',
      playbooks: 'Explorar',
      composing: 'El Agente está investigando y creando...',
      badge: `Agente Creativo Multimodal · Búsqueda Web Serper · ${MC} Modelos`,
      headline: 'Da un objetivo. Observa al Agente construir todo el tablero.',
      sub: `Solicita análisis de tendencias/competencia o lanza una campaña de imagen y video con ${MC} modelos integrados.`,
      startersTitle: 'Plantillas de Imagen, Video e Investigación en 1 Clic',
      startersHint: 'Haz clic para ver al Agente investigar y armar tu tablero',
      launchCard: 'Abrir en Tablero →',
      runBtn: 'Ejecutar',
      directBtn: 'Crear',
      placeholderDefault: 'Analiza una tendencia/URL o describe tu campaña visual o de video...',
      placeholderSelected: 'Refina esta tarjeta (cambiar fondo, pasar a video, ajustar texto)...',
    },
    admin: {
      consoleTitle: 'Consola Admin V3',
      localMode: 'Modo Local',
      verified: 'Admin Verificado',
      overview: 'Resumen',
      telemetry: 'Salud y Tokens',
      analytics: 'Crecimiento e IA',
      playbooks: 'CMS Guías',
      kb: 'Recolector y LLM',
      users: 'Usuarios y Créditos',
      billing: 'Suscripciones',
      tasks: 'Tareas y Tableros',
      settings: 'Configuración',
      backStudio: 'Volver al Estudio',
    },
  },
  ja: {
    nav: {
      studio: 'スタジオ',
      playbooks: 'インスピレーション',
      pricing: '料金',
      admin: '管理画面',
      signIn: 'ログイン',
      startFree: '無料で始める',
    },
    landing: {
      eyebrowPrefix: '毎日更新マルチモーダル知識ベース ·',
      eyebrowSuffix: `画像・動画レシピ · ${MC}モデル対応`,
      heroLine1: 'プロンプト探しは終わり。',
      heroLine2Pre: 'AIディレクターと',
      heroHighlight: '商用ビジュアル＆動画',
      heroLine2Post: 'を制作。',
      heroSub:
        '目的を伝えるだけ。AIエージェントがリアルタイムWeb調査と毎日収集のNano Banana / Veo 3.1 / Kling 4.0 / Seedanceプレイブックから戦略ボードと3案を構築し、ワンクリックで2K/4K生成します。',
      inputPlaceholder:
        'ビジュアルや動画の企画を入力（例：抹茶陶器セットの4K広告動画とBento商品画像）...',
      launchBtn: 'ボードを作成',
      tryBrief: 'すぐ試す：',
      openBoard: 'スタジオでこのボードを開く',
      teardown: '解説を見る',
      remix: 'スタジオで応用',
      pillarsEyebrow: 'チャット枠を超えたクリエイティブ体験',
      pillarsTitle: '調査・アートディレクション・画像/動画生成を1枚のボードで。',
      pillarsSub: `リアルタイム検索、毎日更新されるプレイブック、${MC}種の最新画像・動画モデルを空間ボードに統合しました。`,
      galleryEyebrow: '検証済みスタジオ・プレイブック',
      galleryTitle: 'すべての作例に再現可能な戦略と撮影公式を収録。',
      feedEyebrow: 'GITHUB & SERPER 最新自動収集',
      feedBrowseAll: 'すべてのプレイブックを見る',
      ctaBadge: '企画・調査は無料 · 生成時のみクレジット消費',
      ctaTitle: '次のブランドビジュアルと動画制作を数分で完成。',
      ctaSub:
        '戦略ボードとWebリサーチは無料で体験可能。既存のAIImageVideo購読者はプランとクレジットが自動引き継ぎされます。',
      ctaPrimary: '無料でスタジオを開く',
      ctaSecondary: 'クレジット料金を見る',
      footerTagline: 'AIクリエイティブディレクター＆マルチモーダル制作スタジオ',
      billing: '請求管理',
    },
    studio: {
      boards: 'ボード',
      newBoard: '新規ボード',
      playbooks: 'インスピレーション',
      composing: 'エージェントが調査・ボード作成中...',
      badge: `マルチモーダルAgent · Serperライブ検索 · ${MC}画像＆動画モデル`,
      headline: 'ミッションを1つ伝えるだけで、戦略ボードを自動構築',
      sub: `トレンド分析や競合URL診断の対話から、${MC}種の画像・動画モデルを使った3案ボード生成まで一気通貫。`,
      startersTitle: 'ワンクリック体験（画像・4K動画・ライブ市場調査）',
      startersHint: 'カードをクリックしてエージェントの自律制作を体験',
      launchCard: 'ボードで実行 →',
      runBtn: '実行',
      directBtn: '生成',
      placeholderDefault: 'トレンド分析やURL診断、または画像・動画制作ミッションを入力...',
      placeholderSelected: '選択カードへの修正指示を入力（背景変更・動画化など）...',
    },
    admin: {
      consoleTitle: 'V3 管理コンソール',
      localMode: 'ローカル開発モード',
      verified: '管理者認証済',
      overview: 'ダッシュボード',
      telemetry: '監視 & トークン',
      analytics: '成長・顧客・AI分析',
      playbooks: 'プレイブック管理',
      kb: '収集エンジン & LLM',
      users: 'ユーザー＆クレジット',
      billing: 'サブスク＆売上',
      tasks: '生成タスク監視',
      settings: 'システム設定',
      backStudio: 'スタジオに戻る',
    },
  },
  ko: {
    nav: {
      studio: '스튜디오',
      playbooks: '탐색',
      pricing: '요금제',
      admin: '관리자',
      signIn: '로그인',
      startFree: '무료 시작',
    },
    landing: {
      eyebrowPrefix: '매일 업데이트되는 멀티모달 플레이북 ·',
      eyebrowSuffix: `이미지·영상 워크플로우 · ${MC}개 모델`,
      heroLine1: '프롬프트 고민은 끝.',
      heroLine2Pre: 'AI 에이전트와',
      heroHighlight: '스튜디오 비주얼 & 영상',
      heroLine2Post: '을 완성하세요.',
      heroSub:
        '제품과 목표만 알려주세요. AI 크리에이티브 디렉터가 실시간 웹 트렌드 조사와 Nano Banana·Veo 3.1·Kling 4.0·Seedance 플레이북을 결합해 전략 보드와 3가지 시안을 구성하고 원클릭 렌더링합니다.',
      inputPlaceholder:
        '원하는 비주얼 또는 영상 미션을 입력하세요 (예: 말차 도자기 세트 4K 광고 영상 및 상세 이미지)...',
      launchBtn: '보드 생성하기',
      tryBrief: '빠른 체험:',
      openBoard: '스튜디오에서 보드 열기',
      teardown: '전략 분석',
      remix: '스튜디오에서 리믹스',
      pillarsEyebrow: '단순 프롬프트 챗봇을 넘어',
      pillarsTitle: '트렌드 리서치, 아트 디렉팅, 이미지·영상 생성을 한 보드에서.',
      pillarsSub: `실시간 웹 검색, 매일 수집되는 플레이북, ${MC}개 최신 이미지·영상 모델을 하나의 공간 보드에 통합했습니다.`,
      galleryEyebrow: '검증된 스튜디오 플레이북',
      galleryTitle: '모든 결과물에 완벽한 전략 공식과 프롬프트가 담겨 있습니다.',
      feedEyebrow: 'GITHUB & SERPER 실시간 수집',
      feedBrowseAll: '전체 플레이북 보기',
      ctaBadge: '기획·리서치 무료 · 렌더링 시에만 크레딧 차감',
      ctaTitle: '다음 비주얼 & 영상 캠페인을 몇 분 만에 완성하세요.',
      ctaSub:
        '전략 보드와 웹 리서치를 무료로 체험하세요. 기존 AIImageVideo 구독자는 플랜과 잔액이 자동 유지됩니다.',
      ctaPrimary: '무료로 스튜디오 시작',
      ctaSecondary: '크레딧 요금제 보기',
      footerTagline: 'AI 크리에이티브 디렉터 보드 & 멀티모달 스튜디오',
      billing: '결제 관리',
    },
    studio: {
      boards: '보드 목록',
      newBoard: '새 보드',
      playbooks: '탐색',
      composing: '에이전트가 조사 및 보드 구성 중...',
      badge: `멀티모달 에이전트 · Serper 실시간 검색 · ${MC}개 이미지/영상 모델`,
      headline: '목표 하나만 입력하면 에이전트가 전략 보드를 완성합니다',
      sub: `트렌드·경쟁사 URL 분석 대화부터 ${MC}개 이미지·영상 모델 렌더링까지 한 번에 진행하세요.`,
      startersTitle: '원클릭 이미지 · 4K 영상 · 실시간 리서치 스타터',
      startersHint: '미션을 클릭해 에이전트의 자율 기획을 확인하세요',
      launchCard: '보드 실행 →',
      runBtn: '실행',
      directBtn: '기획',
      placeholderDefault: '분석할 트렌드/URL이나 이미지·영상 제작 미션을 입력하세요...',
      placeholderSelected: '선택된 카드 수정 지시 입력 (배경 변경, 영상 변환 등)...',
    },
    admin: {
      consoleTitle: 'V3 관리자 콘솔',
      localMode: '로컬 개발 모드',
      verified: '관리자 인증됨',
      overview: '대시보드',
      telemetry: '헬스 & 토큰',
      analytics: '성장 · 페르소나 · AI',
      playbooks: '플레이북 CMS',
      kb: '수집 엔진 & LLM',
      users: '사용자 & 크레딧',
      billing: '구독 & 결제',
      tasks: '렌더 작업 모니터',
      settings: '시스템 설정',
      backStudio: '스튜디오로 돌아가기',
    },
  },
  fr: {
    nav: {
      studio: 'Studio',
      playbooks: 'Explorer',
      pricing: 'Tarifs',
      admin: 'Admin',
      signIn: 'Connexion',
      startFree: 'Essai gratuit',
    },
    landing: {
      eyebrowPrefix: 'Guides Multimodaux Quotidiens ·',
      eyebrowSuffix: `Workflows Image & Vidéo · ${MC} Modèles IA`,
      heroLine1: 'Ne devinez plus vos prompts.',
      heroLine2Pre: 'Dirigez',
      heroHighlight: 'visuels & vidéos studio',
      heroLine2Post: 'avec un Agent.',
      heroSub:
        'Donnez votre objectif à notre Directeur Artistique IA. Il analyse le web en direct, consulte nos guides Nano Banana, Veo 3.1, Kling 4.0 et Seedance, crée un tableau stratégique et génère en 2K/4K en un clic.',
      inputPlaceholder:
        'Décrivez votre projet visuel ou vidéo — ex. film 4K pour un coffret céramique matcha...',
      launchBtn: 'Lancer le Tableau',
      tryBrief: 'Tester un brief :',
      openBoard: 'Ouvrir ce tableau dans le Studio',
      teardown: 'Analyse',
      remix: 'Remixer au Studio',
      pillarsEyebrow: 'AU-DELÀ DU SIMPLE CHATBOX',
      pillarsTitle: 'Recherche, direction artistique et rendu image & vidéo réunis.',
      pillarsSub:
        `AIImageVideo combine recherche web en direct, guides quotidiens et ${MC} modèles IA d’image et de vidéo dans un studio spatial.`,
      galleryEyebrow: 'GALERIE DE GUIDES VÉRIFIÉS',
      galleryTitle: 'Chaque visuel est accompagné de sa formule stratégique complète.',
      feedEyebrow: 'COLLECTE AUTOMATIQUE GITHUB & SERPER',
      feedBrowseAll: 'Voir tous les Guides',
      ctaBadge: 'PLANIFICATION GRATUITE · PAYEZ SEULEMENT AU RENDU',
      ctaTitle: 'Dirigez votre prochaine campagne visuelle et vidéo en quelques minutes.',
      ctaSub:
        'Essayez le tableau spatial gratuitement. Les abonnés AIImageVideo existants conservent automatiquement leur offre et leurs crédits.',
      ctaPrimary: 'Ouvrir le Studio Gratuit',
      ctaSecondary: 'Voir les Tarifs',
      footerTagline: 'Directeur Artistique IA & Studio Multimodal',
      billing: 'Facturation',
    },
    studio: {
      boards: 'Tableaux',
      newBoard: 'Nouveau Tableau',
      playbooks: 'Explorer',
      composing: 'L’Agent recherche et compose...',
      badge: `Agent Multimodal · Recherche Web Serper · ${MC} Modèles Image & Vidéo`,
      headline: 'Un seul brief. L’Agent recherche et bâtit tout votre tableau.',
      sub: `Demandez une analyse de tendances/concurrents ou lancez une campagne image & vidéo avec ${MC} modèles intégrés.`,
      startersTitle: 'Lancements Rapides Image, Vidéo 4K & Recherche Web',
      startersHint: 'Cliquez pour voir l’Agent orchestrer votre tableau',
      launchCard: 'Lancer →',
      runBtn: 'Exécuter',
      directBtn: 'Créer',
      placeholderDefault: 'Analysez une tendance/URL ou décrivez votre projet image ou vidéo...',
      placeholderSelected: 'Affinez cette carte (décor, passage en vidéo, texte)...',
    },
    admin: {
      consoleTitle: 'Console Admin V3',
      localMode: 'Mode Local',
      verified: 'Admin Vérifié',
      overview: 'Vue d’ensemble',
      telemetry: 'Santé & Tokens',
      analytics: 'Croissance & IA',
      playbooks: 'CMS Guides',
      kb: 'Collecte & LLM',
      users: 'Utilisateurs & Crédits',
      billing: 'Abonnements',
      tasks: 'Tâches & Tableaux',
      settings: 'Configuration',
      backStudio: 'Retour au Studio',
    },
  },
};
