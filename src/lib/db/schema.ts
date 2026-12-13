import { sql } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

// ============================================================================
// Shared Production Tables (100% compatible with existing 2,202 users & 2 Stripe subscriptions)
// ============================================================================

export const user = pgTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('email_verified').default(false).notNull(),
  image: text('image'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const session = pgTable('session', {
  id: text('id').primaryKey(),
  expiresAt: timestamp('expires_at').notNull(),
  token: text('token').notNull().unique(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  userId: text('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
});

export const account = pgTable('account', {
  id: text('id').primaryKey(),
  accountId: text('account_id').notNull(),
  providerId: text('provider_id').notNull(),
  userId: text('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  accessToken: text('access_token'),
  refreshToken: text('refresh_token'),
  idToken: text('id_token'),
  accessTokenExpiresAt: timestamp('access_token_expires_at'),
  refreshTokenExpiresAt: timestamp('refresh_token_expires_at'),
  scope: text('scope'),
  password: text('password'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const verification = pgTable('verification', {
  id: text('id').primaryKey(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: timestamp('expires_at').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const config = pgTable('config', {
  name: text('name').unique().notNull(),
  value: text('value'),
});

export const role = pgTable('role', {
  id: text('id').primaryKey(),
  name: text('name').notNull().unique(),
  title: text('title').notNull(),
  status: text('status').notNull(),
});

export const userRole = pgTable('user_role', {
  id: text('id').primaryKey(),
  userId: text('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  roleId: text('role_id')
    .notNull()
    .references(() => role.id, { onDelete: 'cascade' }),
  expiresAt: timestamp('expires_at'),
});

export const order = pgTable('order', {
  id: text('id').primaryKey(),
  orderNo: text('order_no').unique().notNull(),
  userId: text('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  userEmail: text('user_email'),
  status: text('status').notNull(),
  amount: integer('amount').notNull(),
  currency: text('currency').notNull(),
  productId: text('product_id'),
  paymentType: text('payment_type'),
  paymentInterval: text('payment_interval'),
  paymentProvider: text('payment_provider').notNull(),
  paymentSessionId: text('payment_session_id'),
  checkoutInfo: text('checkout_info').notNull(),
  checkoutResult: text('checkout_result'),
  paymentResult: text('payment_result'),
  paymentEmail: text('payment_email'),
  paymentAmount: integer('payment_amount'),
  paymentCurrency: text('payment_currency'),
  paidAt: timestamp('paid_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
  description: text('description'),
  productName: text('product_name'),
  subscriptionId: text('subscription_id'),
  checkoutUrl: text('checkout_url'),
  creditsAmount: integer('credits_amount'),
  creditsValidDays: integer('credits_valid_days'),
  planName: text('plan_name'),
  subscriptionNo: text('subscription_no'),
  transactionId: text('transaction_id'),
  paymentUserId: text('payment_user_id'),
});

export const subscription = pgTable('subscription', {
  id: text('id').primaryKey(),
  subscriptionNo: text('subscription_no').unique().notNull(),
  userId: text('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  userEmail: text('user_email'),
  status: text('status').notNull(),
  paymentProvider: text('payment_provider').notNull(),
  subscriptionId: text('subscription_id').notNull(),
  subscriptionResult: text('subscription_result'),
  productId: text('product_id'),
  description: text('description'),
  amount: integer('amount'),
  currency: text('currency'),
  interval: text('interval'),
  intervalCount: integer('interval_count'),
  currentPeriodStart: timestamp('current_period_start'),
  currentPeriodEnd: timestamp('current_period_end'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
  planName: text('plan_name'),
  billingUrl: text('billing_url'),
  productName: text('product_name'),
  creditsAmount: integer('credits_amount'),
  creditsValidDays: integer('credits_valid_days'),
  paymentProductId: text('payment_product_id'),
  paymentUserId: text('payment_user_id'),
  canceledAt: timestamp('canceled_at'),
  canceledEndAt: timestamp('canceled_end_at'),
});

export const credit = pgTable('credit', {
  id: text('id').primaryKey(),
  userId: text('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  userEmail: text('user_email'),
  userIp: text('user_ip'),
  orderNo: text('order_no'),
  subscriptionNo: text('subscription_no'),
  transactionNo: text('transaction_no').unique().notNull(),
  transactionType: text('transaction_type').notNull(),
  transactionScene: text('transaction_scene'),
  credits: numeric('credits', { precision: 16, scale: 4 }).notNull(),
  remainingCredits: numeric('remaining_credits', { precision: 16, scale: 4 })
    .notNull()
    .default('0'),
  description: text('description'),
  expiresAt: timestamp('expires_at'),
  status: text('status').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
  consumedDetail: text('consumed_detail'),
  metadata: text('metadata'),
});

export const aiTask = pgTable('ai_task', {
  id: text('id').primaryKey(),
  userId: text('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  mediaType: text('media_type').notNull(),
  provider: text('provider').notNull(),
  model: text('model').notNull(),
  prompt: text('prompt').notNull(),
  options: text('options'),
  status: text('status').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
  completedAt: timestamp('completed_at'),
  taskId: text('task_id'),
  taskInfo: text('task_info'),
  taskResult: text('task_result'),
  costCredits: integer('cost_credits').notNull().default(0),
  scene: text('scene').notNull().default('v3-chatbox'),
  creditId: text('credit_id'),
  originalPrompt: text('original_prompt'),
  optimizedPrompt: text('optimized_prompt'),
  inputImageUrls: text('input_image_urls'),
  errorMessage: text('error_message'),
});

// ============================================================================
// V3 New Isolated Tables (Knowledge Base + pSEO Playbooks + Creative Chatbox)
// ============================================================================

export type PlaybookVariable = {
  key: string;
  label: string;
  example: string;
  required?: boolean;
};

export type PlaybookReport = {
  whyItWorks: string;
  targetAudience: string;
  requiredInputs: string[];
  visualFormula: {
    subject: string;
    composition: string;
    lighting: string;
    palette: string;
    typography?: string;
  };
  nb3Techniques: string[];
  pitfalls: string[];
  stepByStepGuide: string[];
  recommendedAspectRatio: string;
  recommendedResolution: string;
};

export const v3KbSource = pgTable(
  'v3_kb_source',
  {
    id: text('id').primaryKey(),
    repo: text('repo').notNull(),
    branch: text('branch').notNull().default('main'),
    filePath: text('file_path').notNull().default('README.md'),
    displayName: text('display_name').notNull(),
    description: text('description').notNull().default(''),
    stars: integer('stars').notNull().default(0),
    enabled: boolean('enabled').notNull().default(true),
    mediaType: text('media_type').notNull().default('image'),
    sourceType: text('source_type').notNull().default('github'),
    lastSyncedAt: timestamp('last_synced_at', { withTimezone: true }),
    collectedCount: integer('collected_count').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex('v3_kb_source_repo_file_unique').on(table.repo, table.filePath)]
);

export const v3KbPlaybook = pgTable(
  'v3_kb_playbook',
  {
    id: text('id').primaryKey(),
    slug: text('slug').notNull().unique(),
    contentHash: text('content_hash').notNull().unique(),
    title: text('title').notNull(),
    titleZh: text('title_zh').notNull().default(''),
    summary: text('summary').notNull().default(''),
    vertical: text('vertical').notNull().default('ecommerce'),
    mediaType: text('media_type').notNull().default('image'),
    modelFamily: text('model_family').notNull().default('nano-banana-2-1'),
    difficulty: text('difficulty').notNull().default('intermediate'),
    qualityScore: integer('quality_score').notNull().default(85),
    promptTemplate: text('prompt_template').notNull(),
    variablesJson: jsonb('variables_json').$type<PlaybookVariable[]>().notNull().default(sql`'[]'::jsonb`),
    reportJson: jsonb('report_json').$type<PlaybookReport>().notNull().default(sql`'{}'::jsonb`),
    techniquesJson: jsonb('techniques_json').$type<string[]>().notNull().default(sql`'[]'::jsonb`),
    previewImageUrl: text('preview_image_url').notNull().default(''),
    referenceImageUrl: text('reference_image_url').notNull().default(''),
    sourceRepo: text('source_repo').notNull().default(''),
    sourceAuthor: text('source_author').notNull().default(''),
    sourceUrl: text('source_url').notNull().default(''),
    aspectRatio: text('aspect_ratio').notNull().default('4:5'),
    status: text('status').notNull().default('published'),
    viewsCount: integer('views_count').notNull().default(0),
    usesCount: integer('uses_count').notNull().default(0),
    publishedAt: timestamp('published_at', { withTimezone: true }).defaultNow(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_v3_kb_playbook_status_vertical_score').on(
      table.status,
      table.vertical,
      table.qualityScore
    ),
  ]
);

export const v3KbHarvestRun = pgTable('v3_kb_harvest_run', {
  id: text('id').primaryKey(),
  triggerType: text('trigger_type').notNull().default('manual'),
  status: text('status').notNull().default('running'),
  reposScanned: integer('repos_scanned').notNull().default(0),
  promptsFound: integer('prompts_found').notNull().default(0),
  playbooksAdded: integer('playbooks_added').notNull().default(0),
  imagesGenerated: integer('images_generated').notNull().default(0),
  logsJson: jsonb('logs_json')
    .$type<Array<{ time: string; message: string }>>()
    .notNull()
    .default(sql`'[]'::jsonb`),
  startedAt: timestamp('started_at', { withTimezone: true }).defaultNow().notNull(),
  finishedAt: timestamp('finished_at', { withTimezone: true }),
});

export type SessionGeneratedAsset = {
  expiresAt?: string;
  id: string;
  taskId: string;
  imageUrl: string;
  prompt: string;
  model: string;
  aspectRatio: string;
  createdAt: string;
};

export const v3CreativeSession = pgTable('v3_creative_session', {
  id: text('id').primaryKey(),
  userId: text('user_id').references(() => user.id, { onDelete: 'cascade' }),
  title: text('title').notNull().default('New Creative Brief'),
  vertical: text('vertical').notNull().default('general'),
  playbookSlug: text('playbook_slug'),
  activeReportJson: jsonb('active_report_json').$type<Record<string, unknown> | null>(),
  generatedAssetsJson: jsonb('generated_assets_json')
    .$type<SessionGeneratedAsset[]>()
    .notNull()
    .default(sql`'[]'::jsonb`),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const v3CreativeMessage = pgTable('v3_creative_message', {
  id: text('id').primaryKey(),
  sessionId: text('session_id')
    .notNull()
    .references(() => v3CreativeSession.id, { onDelete: 'cascade' }),
  userId: text('user_id').references(() => user.id, { onDelete: 'cascade' }),
  role: text('role').notNull(),
  partsJson: jsonb('parts_json').$type<unknown[]>().notNull().default(sql`'[]'::jsonb`),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

// ============================================================================
// V3 Telemetry, LLM Token Usage & AI Executive Operations Intelligence
// ============================================================================

export const v3SystemEvent = pgTable('v3_system_event', {
  id: text('id').primaryKey(),
  level: text('level').notNull().default('info'),
  source: text('source').notNull().default('system'),
  route: text('route').notNull().default(''),
  statusCode: integer('status_code'),
  latencyMs: integer('latency_ms'),
  message: text('message').notNull(),
  stack: text('stack'),
  userId: text('user_id').references(() => user.id, { onDelete: 'set null' }),
  metaJson: jsonb('meta_json').$type<Record<string, unknown>>().notNull().default(sql`'{}'::jsonb`),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const v3LlmUsage = pgTable('v3_llm_usage', {
  id: text('id').primaryKey(),
  route: text('route').notNull().default('/api/chat'),
  provider: text('provider').notNull().default('openai-compatible'),
  model: text('model').notNull().default(''),
  promptTokens: integer('prompt_tokens').notNull().default(0),
  completionTokens: integer('completion_tokens').notNull().default(0),
  reasoningTokens: integer('reasoning_tokens').notNull().default(0),
  totalTokens: integer('total_tokens').notNull().default(0),
  estimatedCostUsd: numeric('estimated_cost_usd', { precision: 12, scale: 6 })
    .notNull()
    .default('0'),
  latencyMs: integer('latency_ms').notNull().default(0),
  toolCallsCount: integer('tool_calls_count').notNull().default(0),
  status: text('status').notNull().default('ok'),
  errorMessage: text('error_message'),
  userId: text('user_id').references(() => user.id, { onDelete: 'set null' }),
  sessionId: text('session_id'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const v3AiOpsReport = pgTable('v3_ai_ops_report', {
  id: text('id').primaryKey(),
  reportType: text('report_type').notNull().default('executive'),
  title: text('title').notNull(),
  question: text('question').notNull().default(''),
  summaryMd: text('summary_md').notNull(),
  metricsJson: jsonb('metrics_json').$type<Record<string, unknown>>().notNull().default(sql`'{}'::jsonb`),
  model: text('model').notNull().default(''),
  totalTokens: integer('total_tokens').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});
