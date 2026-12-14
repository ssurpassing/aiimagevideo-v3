import type { Locale } from '@/lib/i18n/locale';

export type WorkflowMode = 'plan' | 'direct';

export type ReferenceRole =
  | 'subject'
  | 'character'
  | 'style'
  | 'composition'
  | 'logo'
  | 'first_frame'
  | 'last_frame';

export type AttachedReference = {
  url: string;
  role: ReferenceRole;
};

export type CardVersion = {
  version: number;
  taskId?: string;
  imageUrl: string;
  mediaType: 'image' | 'video';
  model: string;
  resolution: string;
  durationSec?: number;
  prompt: string;
  createdAt: string;
};

export const REFERENCE_ROLES: ReferenceRole[] = [
  'subject',
  'character',
  'style',
  'composition',
  'logo',
  'first_frame',
  'last_frame',
];

export type Sprint2Dictionary = {
  navAssets: string;
  workflowPlan: string;
  workflowDirect: string;
  workflowPlanHint: string;
  workflowDirectHint: string;
  directSubmitImage: string;
  directSubmitVideo: string;
  directPlaceholderImage: string;
  directPlaceholderVideo: string;
  refRoles: Record<ReferenceRole, string>;
  refVideoOnlyHint: string;
  refNoI2mHint: string;
  versions: {
    compare: string;
    restore: string;
    restoredNotice: string;
    compareTitle: string;
    dragHint: string;
    leftVersion: string;
    rightVersion: string;
    close: string;
  };
  nextActions: {
    title: string;
    whiteBg: string;
    specInfographic: string;
    toAdVideo: string;
    xhsPortrait: string;
    videoCover: string;
    toVertical: string;
    extendNextShot: string;
    redesignMotion: string;
  };
  tasks: {
    title: string;
    empty: string;
    running: string;
    completed: string;
    failed: string;
    retry: string;
    openProject: string;
    viewAllAssets: string;
    activeCount: string;
  };
  assets: {
    title: string;
    subtitle: string;
    backStudio: string;
    searchPlaceholder: string;
    tabs: {
      all: string;
      image: string;
      video: string;
      favorite: string;
      refs: string;
    };
    groups: {
      today: string;
      yesterday: string;
      thisWeek: string;
      earlier: string;
    };
    empty: string;
    emptySub: string;
    goCreate: string;
    signInPrompt: string;
    signInNow: string;
    selectMode: string;
    cancelSelect: string;
    batchDownload: string;
    selectedCount: string;
    inspector: {
      download: string;
      copyPrompt: string;
      copied: string;
      favorite: string;
      favorited: string;
      regenerate: string;
      regenerating: string;
      toVideo: string;
      useAsRef: string;
      openBoard: string;
      modelLabel: string;
      specLabel: string;
      creditsLabel: string;
      promptLabel: string;
    };
  };
};

const EN: Sprint2Dictionary = {
  navAssets: 'Assets',
  workflowPlan: 'AI Creative Plan',
  workflowDirect: 'Direct Generate',
  workflowPlanHint: 'Clear brief? Review the formatted prompt before generating.',
  workflowDirectHint: 'Ask a question or describe what to render. Clear prompts generate immediately.',
  directSubmitImage: 'Generate',
  directSubmitVideo: 'Generate Video',
  directPlaceholderImage:
    'Describe the exact image you want to generate immediately (e.g. minimalist wireless earbuds on pure white background, studio lighting)...',
  directPlaceholderVideo:
    'Describe the exact video shot you want to render immediately (subject, camera motion, lighting, foley)...',
  refRoles: {
    subject: 'Subject Lock',
    character: 'Character Ref',
    style: 'Style Ref',
    composition: 'Composition',
    logo: 'Brand Logo',
    first_frame: 'First Frame',
    last_frame: 'Last Frame',
  },
  refVideoOnlyHint: 'First/Last Frame applies to video models',
  refNoI2mHint: 'Selected model is text-only; reference may be ignored',
  versions: {
    compare: 'Compare',
    restore: 'Use This Version',
    restoredNotice: 'Restored selected version to card.',
    compareTitle: 'Compare Versions',
    dragHint: 'Drag slider to inspect visual differences',
    leftVersion: 'Before',
    rightVersion: 'After',
    close: 'Close',
  },
  nextActions: {
    title: 'Next moves:',
    whiteBg: 'White BG Packshot',
    specInfographic: 'Spec Infographic',
    toAdVideo: 'Turn into Ad Video',
    xhsPortrait: 'Adapt 3:4 Social',
    videoCover: 'Design Thumbnail',
    toVertical: 'Convert to 9:16',
    extendNextShot: 'Extend Next Shot',
    redesignMotion: 'Redesign Camera',
  },
  tasks: {
    title: 'Generation Tasks',
    empty: 'No recent renders yet. Start generating in Studio!',
    running: 'Rendering',
    completed: 'Completed',
    failed: 'Failed',
    retry: 'Retry',
    openProject: 'Open Board',
    viewAllAssets: 'View All Assets →',
    activeCount: 'running',
  },
  assets: {
    title: 'My Assets Library',
    subtitle: 'All generated images, 4K videos, favorites, and reference materials in one place.',
    backStudio: 'Back to Studio',
    searchPlaceholder: 'Search by prompt or model...',
    tabs: {
      all: 'All',
      image: 'Images',
      video: 'Videos',
      favorite: 'Favorites',
      refs: 'References',
    },
    groups: {
      today: 'Today',
      yesterday: 'Yesterday',
      thisWeek: 'This Week',
      earlier: 'Earlier',
    },
    empty: 'No assets here yet',
    emptySub: 'Images and videos you render in Studio will automatically appear in your library.',
    goCreate: 'Create in Studio →',
    signInPrompt: 'Sign in to access your saved renders, videos, and reference materials.',
    signInNow: 'Sign in →',
    selectMode: 'Batch Select',
    cancelSelect: 'Cancel',
    batchDownload: 'Download Selected',
    selectedCount: 'selected',
    inspector: {
      download: 'Download Original',
      copyPrompt: 'Copy Prompt',
      copied: 'Copied',
      favorite: 'Favorite',
      favorited: 'Favorited',
      regenerate: 'Re-generate',
      regenerating: 'Submitting...',
      toVideo: 'Turn into Video',
      useAsRef: 'Use as Reference',
      openBoard: 'Open Source Board',
      modelLabel: 'Model',
      specLabel: 'Specs',
      creditsLabel: 'Credits',
      promptLabel: 'Prompt',
    },
  },
};

const ZH: Sprint2Dictionary = {
  navAssets: '我的作品',
  workflowPlan: 'AI 创意方案',
  workflowDirect: '直接生成',
  workflowPlanHint: '需求明确时只整理提示词，确认后再生成',
  workflowDirectHint: '可以直接提问、讨论想法，明确的创作指令会直接生成。',
  directSubmitImage: '生成',
  directSubmitVideo: '生成视频',
  directPlaceholderImage:
    '直接描述你想生成的画面（如：白色背景极简蓝牙耳机商品主图，柔和棚拍光，高清细节）...',
  directPlaceholderVideo:
    '直接描述你想渲染的视频镜头（主体、运镜方式、光线氛围与环境音效）...',
  refRoles: {
    subject: '主体锁定',
    character: '人物参考',
    style: '风格参考',
    composition: '构图参考',
    logo: '品牌 Logo',
    first_frame: '视频首帧',
    last_frame: '视频尾帧',
  },
  refVideoOnlyHint: '首帧/尾帧标签仅在视频模型下生效',
  refNoI2mHint: '当前模型仅支持文生图/视频，参考图可能不生效',
  versions: {
    compare: '对比版本',
    restore: '恢复此版本',
    restoredNotice: '已恢复至所选版本。',
    compareTitle: '版本左右对比',
    dragHint: '左右拖动中线对比不同版本细节差异',
    leftVersion: '对比左侧',
    rightVersion: '对比右侧',
    close: '关闭',
  },
  nextActions: {
    title: '还可以继续制作：',
    whiteBg: '生成白底图',
    specInfographic: '制作卖点图',
    toAdVideo: '生成广告视频',
    xhsPortrait: '适配小红书 3:4',
    videoCover: '制作视频封面',
    toVertical: '转换 9:16 竖屏',
    extendNextShot: '延续下一镜头',
    redesignMotion: '重新设计运镜',
  },
  tasks: {
    title: '生成任务中心',
    empty: '暂无近期生成任务，去画板创作一张吧！',
    running: '生成中',
    completed: '已完成',
    failed: '失败',
    retry: '重试',
    openProject: '回原画板',
    viewAllAssets: '查看全部作品 →',
    activeCount: '进行中',
  },
  assets: {
    title: '我的作品资产库',
    subtitle: '自动归档你在画板生成的所有高清图片、4K 视频、收藏作品与上传参考图。',
    backStudio: '返回画板',
    searchPlaceholder: '搜索提示词或模型名称...',
    tabs: {
      all: '全部',
      image: '图片',
      video: '视频',
      favorite: '收藏',
      refs: '参考素材',
    },
    groups: {
      today: '今天',
      yesterday: '昨天',
      thisWeek: '本周',
      earlier: '更早',
    },
    empty: '这里还没有作品',
    emptySub: '在 Studio 画板中生成的图片和视频都会自动保存到这里，方便随时下载和二次创作。',
    goCreate: '去画板创作 →',
    signInPrompt: '登录后即可查看和管理你的全部历史生成作品、收藏和参考素材。',
    signInNow: '立即登录 →',
    selectMode: '批量管理',
    cancelSelect: '取消选择',
    batchDownload: '批量下载',
    selectedCount: '项已选',
    inspector: {
      download: '下载原文件',
      copyPrompt: '复制 Prompt',
      copied: '已复制',
      favorite: '收藏',
      favorited: '已收藏',
      regenerate: '再生成一次',
      regenerating: '提交中...',
      toVideo: '转为视频',
      useAsRef: '作为参考图',
      openBoard: '返回原项目',
      modelLabel: '模型',
      specLabel: '规格',
      creditsLabel: '消耗积分',
      promptLabel: '提示词',
    },
  },
};

const KO: Sprint2Dictionary = {
  navAssets: '내 작품',
  workflowPlan: 'AI 크리에이티브 기획',
  workflowDirect: '바로 생성',
  workflowPlanHint: '요청이 명확하면 프롬프트만 정리합니다. 확인 후 생성하세요.',
  workflowDirectHint: '질문하거나 아이디어를 나누세요. 명확한 요청은 바로 생성됩니다.',
  directSubmitImage: '생성',
  directSubmitVideo: '영상 생성',
  directPlaceholderImage:
    '바로 생성할 이미지를 설명하세요 (예: 순백색 배경의 미니멀 무선 이어폰 스튜디오 컷)...',
  directPlaceholderVideo:
    '바로 생성할 영상 장면을 설명하세요 (피사체, 카메라 무빙, 조명, 효과음)...',
  refRoles: {
    subject: '제품 고정',
    character: '인물 참고',
    style: '스타일 참고',
    composition: '구도 참고',
    logo: '브랜드 로고',
    first_frame: '첫 프레임',
    last_frame: '끝 프레임',
  },
  refVideoOnlyHint: '첫/끝 프레임 지정은 영상 모델에만 적용됩니다',
  refNoI2mHint: '선택한 모델은 텍스트 전용이라 참고 이미지가 무시될 수 있습니다',
  versions: {
    compare: '버전 비교',
    restore: '이 버전 복원',
    restoredNotice: '선택한 버전을 카드에 복원했습니다.',
    compareTitle: '버전 좌우 비교',
    dragHint: '슬라이더를 드래그해 차이를 확인하세요',
    leftVersion: '이전 버전',
    rightVersion: '이후 버전',
    close: '닫기',
  },
  nextActions: {
    title: '다음 추천 작업:',
    whiteBg: '화이트 배경 컷',
    specInfographic: '스펙 인포그래픽',
    toAdVideo: '광고 영상 변환',
    xhsPortrait: '3:4 SNS 비율',
    videoCover: '썸네일 제작',
    toVertical: '9:16 세로 변환',
    extendNextShot: '다음 컷 이어가기',
    redesignMotion: '카메라 무빙 재설계',
  },
  tasks: {
    title: '생성 작업 센터',
    empty: '최근 생성 작업이 없습니다. 스튜디오에서 시작해 보세요!',
    running: '생성 중',
    completed: '완료',
    failed: '실패',
    retry: '재시도',
    openProject: '보드로 이동',
    viewAllAssets: '전체 작품 보기 →',
    activeCount: '진행 중',
  },
  assets: {
    title: '내 작품 라이브러리',
    subtitle: '생성된 모든 이미지, 4K 영상, 즐겨찾기, 참고 이미지를 한곳에서 관리하세요.',
    backStudio: '스튜디오로 돌아가기',
    searchPlaceholder: '프롬프트 또는 모델로 검색...',
    tabs: {
      all: '전체',
      image: '이미지',
      video: '비디오',
      favorite: '즐겨찾기',
      refs: '참고 자료',
    },
    groups: {
      today: '오늘',
      yesterday: '어제',
      thisWeek: '이번 주',
      earlier: '이전',
    },
    empty: '아직 저장된 작품이 없습니다',
    emptySub: '스튜디오에서 생성한 이미지와 영상이 자동으로 여기에 저장됩니다.',
    goCreate: '스튜디오에서 만들기 →',
    signInPrompt: '로그인하면 저장된 이미지, 영상, 참고 자료를 확인할 수 있습니다.',
    signInNow: '로그인 →',
    selectMode: '일괄 선택',
    cancelSelect: '선택 취소',
    batchDownload: '선택 다운로드',
    selectedCount: '개 선택됨',
    inspector: {
      download: '원본 다운로드',
      copyPrompt: '프롬프트 복사',
      copied: '복사됨',
      favorite: '즐겨찾기',
      favorited: '즐겨찾기됨',
      regenerate: '다시 생성',
      regenerating: '요청 중...',
      toVideo: '영상으로 변환',
      useAsRef: '참고 이미지로 사용',
      openBoard: '원본 보드 열기',
      modelLabel: '모델',
      specLabel: '규격',
      creditsLabel: '크레딧',
      promptLabel: '프롬프트',
    },
  },
};

const JA: Sprint2Dictionary = {
  navAssets: 'マイ作品',
  workflowPlan: 'AI 企画プラン',
  workflowDirect: 'ダイレクト生成',
  workflowPlanHint: '内容が明確ならプロンプトのみ整理し、確認後に生成します。',
  workflowDirectHint: '相談もできます。明確な制作指示ならすぐ生成します。',
  directSubmitImage: '生成',
  directSubmitVideo: '動画生成',
  directPlaceholderImage:
    'すぐに生成したい画像を具体的に入力（例：白背景のワイヤレスイヤホン・スタジオ撮影）...',
  directPlaceholderVideo:
    'すぐに生成したい動画カットを入力（被写体、カメラワーク、ライティング、効果音）...',
  refRoles: {
    subject: '被写体固定',
    character: '人物参考',
    style: 'スタイル参考',
    composition: '構図参考',
    logo: 'ブランドロゴ',
    first_frame: '開始フレーム',
    last_frame: '終了フレーム',
  },
  refVideoOnlyHint: '開始/終了フレームは動画モデル専用です',
  refNoI2mHint: '選択モデルはテキスト専用のため参考画像は無視される場合があります',
  versions: {
    compare: 'バージョン比較',
    restore: 'この版を復元',
    restoredNotice: '選択したバージョンをカードに復元しました。',
    compareTitle: 'バージョン比較',
    dragHint: 'スライダーを動かして違いを確認',
    leftVersion: '変更前',
    rightVersion: '変更後',
    close: '閉じる',
  },
  nextActions: {
    title: '次のステップ提案:',
    whiteBg: '白背景カット',
    specInfographic: '特徴インフォ図',
    toAdVideo: '広告動画に変換',
    xhsPortrait: '3:4 SNS 最適化',
    videoCover: 'カバー画像作成',
    toVertical: '9:16 縦動画化',
    extendNextShot: '次のカットを延長',
    redesignMotion: 'カメラワーク再設計',
  },
  tasks: {
    title: '生成タスクセンター',
    empty: '最近の生成タスクはありません。スタジオで制作を始めましょう！',
    running: '生成中',
    completed: '完了',
    failed: '失敗',
    retry: '再試行',
    openProject: 'ボードへ戻る',
    viewAllAssets: '全作品を見る →',
    activeCount: '件処理中',
  },
  assets: {
    title: 'マイ作品ライブラリ',
    subtitle: '生成した画像・4K動画・お気に入り・参考素材をまとめて管理できます。',
    backStudio: 'スタジオへ戻る',
    searchPlaceholder: 'プロンプトやモデル名で検索...',
    tabs: {
      all: 'すべて',
      image: '画像',
      video: '動画',
      favorite: 'お気に入り',
      refs: '参考素材',
    },
    groups: {
      today: '今日',
      yesterday: '昨日',
      thisWeek: '今週',
      earlier: '以前',
    },
    empty: 'まだ作品がありません',
    emptySub: 'スタジオで生成した画像や動画は自動的にここに保存されます。',
    goCreate: 'スタジオで制作する →',
    signInPrompt: 'ログインすると生成履歴・動画・参考素材にアクセスできます。',
    signInNow: 'ログイン →',
    selectMode: '一括選択',
    cancelSelect: 'キャンセル',
    batchDownload: '選択をダウンロード',
    selectedCount: '件選択中',
    inspector: {
      download: 'オリジナル保存',
      copyPrompt: 'プロンプトコピー',
      copied: 'コピー済',
      favorite: 'お気に入り',
      favorited: '登録済み',
      regenerate: 'もう一度生成',
      regenerating: '送信中...',
      toVideo: '動画に変換',
      useAsRef: '参考画像に使う',
      openBoard: '元のボードを開く',
      modelLabel: 'モデル',
      specLabel: '仕様',
      creditsLabel: 'クレジット',
      promptLabel: 'プロンプト',
    },
  },
};

const ES: Sprint2Dictionary = {
  navAssets: 'Mis Obras',
  workflowPlan: 'Plan Creativo IA',
  workflowDirect: 'Generar Directo',
  workflowPlanHint: 'Si la idea está clara, revisa el texto antes de generar.',
  workflowDirectHint: 'Pregunta o describe tu idea. Las instrucciones claras generan al instante.',
  directSubmitImage: 'Generar',
  directSubmitVideo: 'Generar Video',
  directPlaceholderImage:
    'Describe la imagen exacta que deseas generar al instante (ej. auriculares inalámbricos en fondo blanco)...',
  directPlaceholderVideo:
    'Describe la toma de video exacta (sujeto, movimiento de cámara, luz, sonido)...',
  refRoles: {
    subject: 'Sujeto Fijo',
    character: 'Personaje',
    style: 'Estilo',
    composition: 'Composición',
    logo: 'Logo',
    first_frame: 'Primer Frame',
    last_frame: 'Último Frame',
  },
  refVideoOnlyHint: 'Primer/Último Frame solo aplica a modelos de video',
  refNoI2mHint: 'El modelo elegido es solo texto; la imagen de referencia puede ignorarse',
  versions: {
    compare: 'Comparar',
    restore: 'Usar Esta Versión',
    restoredNotice: 'Versión seleccionada restaurada en la tarjeta.',
    compareTitle: 'Comparar Versiones',
    dragHint: 'Arrastra el control para ver las diferencias',
    leftVersion: 'Antes',
    rightVersion: 'Después',
    close: 'Cerrar',
  },
  nextActions: {
    title: 'Siguientes pasos:',
    whiteBg: 'Fondo Blanco',
    specInfographic: 'Infografía Técnica',
    toAdVideo: 'Convertir en Video',
    xhsPortrait: 'Adaptar 3:4 Social',
    videoCover: 'Diseñar Portada',
    toVertical: 'Convertir a 9:16',
    extendNextShot: 'Continuar Escena',
    redesignMotion: 'Rediseñar Cámara',
  },
  tasks: {
    title: 'Tareas de Generación',
    empty: 'Aún no hay tareas recientes. ¡Empieza a crear en el Estudio!',
    running: 'Generando',
    completed: 'Listo',
    failed: 'Error',
    retry: 'Reintentar',
    openProject: 'Abrir Tablero',
    viewAllAssets: 'Ver Todas las Obras →',
    activeCount: 'en curso',
  },
  assets: {
    title: 'Biblioteca de Obras',
    subtitle: 'Todas tus imágenes, videos 4K, favoritos y referencias en un solo lugar.',
    backStudio: 'Volver al Estudio',
    searchPlaceholder: 'Buscar por prompt o modelo...',
    tabs: {
      all: 'Todo',
      image: 'Imágenes',
      video: 'Videos',
      favorite: 'Favoritos',
      refs: 'Referencias',
    },
    groups: {
      today: 'Hoy',
      yesterday: 'Ayer',
      thisWeek: 'Esta Semana',
      earlier: 'Anteriores',
    },
    empty: 'Aún no hay obras aquí',
    emptySub: 'Las imágenes y videos que generes en el Estudio aparecerán aquí automáticamente.',
    goCreate: 'Crear en el Estudio →',
    signInPrompt: 'Inicia sesión para ver tus obras guardadas, videos y referencias.',
    signInNow: 'Iniciar sesión →',
    selectMode: 'Selección Múltiple',
    cancelSelect: 'Cancelar',
    batchDownload: 'Descargar Selección',
    selectedCount: 'seleccionados',
    inspector: {
      download: 'Descargar Original',
      copyPrompt: 'Copiar Prompt',
      copied: 'Copiado',
      favorite: 'Favorito',
      favorited: 'En Favoritos',
      regenerate: 'Generar de Nuevo',
      regenerating: 'Enviando...',
      toVideo: 'Convertir a Video',
      useAsRef: 'Usar como Ref',
      openBoard: 'Abrir Tablero',
      modelLabel: 'Modelo',
      specLabel: 'Formato',
      creditsLabel: 'Créditos',
      promptLabel: 'Prompt',
    },
  },
};

const FR: Sprint2Dictionary = {
  navAssets: 'Mes Œuvres',
  workflowPlan: 'Plan Créatif IA',
  workflowDirect: 'Génération Directe',
  workflowPlanHint: 'Si la demande est précise, vérifiez le texte avant de générer.',
  workflowDirectHint: 'Posez une question ou décrivez votre idée. Une consigne claire lance la création.',
  directSubmitImage: 'Générer',
  directSubmitVideo: 'Générer Vidéo',
  directPlaceholderImage:
    'Décrivez l’image exacte à générer immédiatement (ex. écouteurs minimalistes sur fond blanc)...',
  directPlaceholderVideo:
    'Décrivez la séquence vidéo exacte (sujet, mouvement caméra, lumière, ambiance sonore)...',
  refRoles: {
    subject: 'Sujet Fixe',
    character: 'Personnage',
    style: 'Style',
    composition: 'Composition',
    logo: 'Logo',
    first_frame: 'Image Début',
    last_frame: 'Image Fin',
  },
  refVideoOnlyHint: 'Image Début/Fin s’applique uniquement aux modèles vidéo',
  refNoI2mHint: 'Ce modèle est texte uniquement ; la référence peut être ignorée',
  versions: {
    compare: 'Comparer',
    restore: 'Utiliser Cette Version',
    restoredNotice: 'Version sélectionnée restaurée sur la carte.',
    compareTitle: 'Comparer les Versions',
    dragHint: 'Faites glisser le curseur pour comparer',
    leftVersion: 'Avant',
    rightVersion: 'Après',
    close: 'Fermer',
  },
  nextActions: {
    title: 'Actions suggérées :',
    whiteBg: 'Fond Blanc Studio',
    specInfographic: 'Infographie Produit',
    toAdVideo: 'Passer en Vidéo',
    xhsPortrait: 'Format 3:4 Social',
    videoCover: 'Créer Miniature',
    toVertical: 'Passer en 9:16',
    extendNextShot: 'Plan Suivant',
    redesignMotion: 'Revoir Caméra',
  },
  tasks: {
    title: 'Tâches en Cours',
    empty: 'Aucune tâche récente. Commencez à créer dans le Studio !',
    running: 'En cours',
    completed: 'Terminé',
    failed: 'Échec',
    retry: 'Réessayer',
    openProject: 'Ouvrir Tableau',
    viewAllAssets: 'Voir Toutes les Œuvres →',
    activeCount: 'en cours',
  },
  assets: {
    title: 'Bibliothèque d’Œuvres',
    subtitle: 'Retrouvez toutes vos images, vidéos 4K, favoris et références au même endroit.',
    backStudio: 'Retour au Studio',
    searchPlaceholder: 'Rechercher par prompt ou modèle...',
    tabs: {
      all: 'Tout',
      image: 'Images',
      video: 'Vidéos',
      favorite: 'Favoris',
      refs: 'Références',
    },
    groups: {
      today: 'Aujourd’hui',
      yesterday: 'Hier',
      thisWeek: 'Cette Semaine',
      earlier: 'Plus Ancien',
    },
    empty: 'Aucune œuvre pour le moment',
    emptySub: 'Les images et vidéos générées dans le Studio apparaîtront ici automatiquement.',
    goCreate: 'Créer dans le Studio →',
    signInPrompt: 'Connectez-vous pour accéder à vos rendus, vidéos et références.',
    signInNow: 'Se connecter →',
    selectMode: 'Sélection Multiple',
    cancelSelect: 'Annuler',
    batchDownload: 'Télécharger Sélection',
    selectedCount: 'sélectionnés',
    inspector: {
      download: 'Télécharger Original',
      copyPrompt: 'Copier le Prompt',
      copied: 'Copié',
      favorite: 'Favori',
      favorited: 'En Favoris',
      regenerate: 'Régénérer',
      regenerating: 'Envoi...',
      toVideo: 'Convertir en Vidéo',
      useAsRef: 'Utiliser en Réf',
      openBoard: 'Ouvrir Tableau',
      modelLabel: 'Modèle',
      specLabel: 'Format',
      creditsLabel: 'Crédits',
      promptLabel: 'Prompt',
    },
  },
};

const MAP: Record<Locale, Sprint2Dictionary> = {
  en: EN,
  zh: ZH,
  ko: KO,
  ja: JA,
  es: ES,
  fr: FR,
};

export function getSprint2Messages(locale: Locale): Sprint2Dictionary {
  return MAP[locale] || EN;
}
