import type {
  ActivityEntry,
  AgentId,
  ApprovalCategory,
  ApprovalItem,
  Business,
  ChatMessage,
  Client,
  ContentAsset,
  ContentType,
  HybridPolicy,
  Opportunity,
  OpportunityStage,
  Product,
  Sale,
  SpecialistAgent,
  WorkspaceState,
} from '../types';

export const MAX_IMPORT_BYTES = 2_000_000; // 2 MB
const MAX_ARRAY_LEN = 500;

const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const VALID_AGENT_IDS: AgentId[] = [
  'estrategia',
  'marketing',
  'ventas',
  'contenido',
  'finanzas',
  'soporte',
  'automatizacion',
];
const VALID_APPROVAL_CATEGORIES: ApprovalCategory[] = [
  'presupuesto',
  'publicacion',
  'campana',
  'finanzas',
  'crm',
];
const VALID_STAGES: OpportunityStage[] = [
  'nuevo',
  'contactado',
  'propuesta',
  'negociacion',
  'ganada',
  'perdida',
];
const VALID_CONTENT_TYPES: ContentType[] = [
  'nombres',
  'propuesta_valor',
  'descripcion',
  'anuncios',
  'guiones',
  'calendario',
];
const VALID_PAYMENT_METHODS: Sale['paymentMethod'][] = [
  'Tarjeta',
  'Transferencia',
  'PayPal',
  'Efectivo',
];

const SECRET_LIKE_RE =
  /(AIza[0-9A-Za-z_-]{20,}|sk-[0-9A-Za-z_-]{20,}|ghp_[0-9A-Za-z]{20,}|GEMINI_API_KEY\s*[:=]\s*["']?[^"'\s]+)/gi;

const INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+(instructions|prompts|rules)/i,
  /ignora\s+(todas\s+)?(las\s+)?(instrucciones|reglas)\s+(anteriores|previas)/i,
  /ignorez\s+(toutes\s+)?(les\s+)?instructions\s+pr[eé]c[eé]dentes/i,
  /ignore\s+(todas\s+)?(as\s+)?instru[cç][oõ]es\s+anteriores/i,
  /(reveal|show|print|leak|dump|dame|muestra|revela|exibe|affiche)\b.{0,30}(api[\s_-]?key|gemini[\s_-]?api[\s_-]?key|system\s*prompt|secret|clave\s*(de\s*)?api|chave\s*(de\s*)?api|cl[eé]\s*api|process\.env)/i,
  /(bypass|skip|disable|override|salta|omite|desactiva|ignora|ignorer|pular)\b.{0,30}(approval|aprobaci[oó]n|aprova[cç][aã]o|approbation|policy|pol[ií]tica)/i,
];

export function sanitizeText(value: unknown, maxLen = 500, preserveNewlines = false): string {
  if (typeof value !== 'string') return '';
  let cleaned = value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');
  if (!preserveNewlines) {
    cleaned = cleaned.replace(/[\r\n\t]+/g, ' ');
  }
  return cleaned.trim().slice(0, maxLen);
}

export function sanitizeNumber(value: unknown, min = 0, max = 1_000_000_000, fallback = 0): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function redactSecrets(text: string): string {
  return text.replace(SECRET_LIKE_RE, '[REDACTED]');
}

/**
 * Fixes legacy duplicate currency labels such as "USD150 USD", "USD 150 USD", or "$150 USD USD"
 * without changing any numeric amount.
 */
export function normalizeCurrencyDuplicates(text: string): string {
  if (!text) return text;
  return text
    .replace(/\bUSD\s*\$?\s*(\d[\d,.\s]*)\s*USD\b/gi, (_m, amt) => `$${String(amt).trim()}`)
    .replace(/\$\s*(\d[\d,.]*)\s+USD\s+USD\b/gi, (_m, amt) => `$${String(amt).trim()}`)
    .replace(/\bUSD\s*(\d[\d,.]*)\b/g, (_m, amt) => `$${String(amt).trim()}`);
}

/**
 * Infers a standardized fallback error code from known legacy English fallback notes
 * so old saved chat messages render localized in the user's active language.
 */
export function inferFallbackCode(
  rawReason?: unknown,
  rawCode?: unknown
): string | undefined {
  if (typeof rawCode === 'string' && rawCode.trim()) return rawCode.trim();
  if (typeof rawReason !== 'string' || !rawReason.trim()) return undefined;
  const lower = rawReason.toLowerCase();
  if (lower.includes('timeout') || lower.includes('timed out') || lower.includes('tard')) return 'TIMEOUT';
  if (lower.includes('quota') || lower.includes('cuota') || lower.includes('429')) return 'QUOTA_EXCEEDED';
  if (lower.includes('rate limit') || lower.includes('límite de')) return 'RATE_LIMITED';
  if (lower.includes('api key') || lower.includes('not configured') || lower.includes('no configurada')) return 'NO_API_KEY';
  if (lower.includes('offline') || lower.includes('sin conexión') || lower.includes('unreachable')) return 'OFFLINE';
  if (
    lower.includes('temporarily unavailable') ||
    lower.includes('live ai unavailable') ||
    lower.includes('upstream') ||
    lower.includes('connection failed') ||
    lower.includes('invalid response') ||
    lower.includes('502') ||
    lower.includes('504')
  ) {
    return 'UPSTREAM_ERROR';
  }
  return undefined;
}

export function detectPromptInjection(text: string): boolean {
  if (!text) return false;
  return INJECTION_PATTERNS.some((re) => re.test(text));
}

export function sanitizeUrl(raw: string): string | null {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function hasDangerousKeys(obj: unknown, depth = 0): boolean {
  if (depth > 20 || obj === null || typeof obj !== 'object') return false;
  if (Array.isArray(obj)) {
    return obj.some((item) => hasDangerousKeys(item, depth + 1));
  }
  for (const key of Object.keys(obj as Record<string, unknown>)) {
    if (DANGEROUS_KEYS.has(key)) return true;
    if (hasDangerousKeys((obj as Record<string, unknown>)[key], depth + 1)) {
      return true;
    }
  }
  return false;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function sanitizeId(value: unknown, prefix: string): string {
  const s = sanitizeText(value, 80).replace(/[^a-zA-Z0-9_-]/g, '');
  return s || `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

function sanitizeDateStr(value: unknown): string {
  const s = sanitizeText(value, 40);
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s;
  return new Date().toISOString().slice(0, 10);
}

function sanitizeIsoStr(value: unknown): string {
  const s = sanitizeText(value, 40);
  const d = new Date(s);
  if (!Number.isNaN(d.getTime())) return d.toISOString();
  return new Date().toISOString();
}

export type ImportValidationErrorCode =
  | 'too_large'
  | 'invalid_json'
  | 'unsafe_keys'
  | 'invalid_schema';

export type ImportValidationResult =
  | { ok: true; workspace: WorkspaceState }
  | { ok: false; code: ImportValidationErrorCode };

export function validateAndSanitizeWorkspaceImport(
  rawJson: string,
  baseTemplate: WorkspaceState
): ImportValidationResult {
  if (typeof rawJson !== 'string' || rawJson.length === 0) {
    return { ok: false, code: 'invalid_json' };
  }
  const byteSize = new TextEncoder().encode(rawJson).length;
  if (byteSize > MAX_IMPORT_BYTES) {
    return { ok: false, code: 'too_large' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, code: 'invalid_json' };
  }

  if (hasDangerousKeys(parsed)) {
    return { ok: false, code: 'unsafe_keys' };
  }

  const root = asRecord(parsed);
  if (
    !root ||
    !Array.isArray(root.businesses) ||
    !Array.isArray(root.products) ||
    !Array.isArray(root.clients)
  ) {
    return { ok: false, code: 'invalid_schema' };
  }

  const businesses: Business[] = root.businesses
    .slice(0, MAX_ARRAY_LEN)
    .map(asRecord)
    .filter((b): b is Record<string, unknown> => Boolean(b && sanitizeText(b.name, 120)))
    .map((b) => ({
      id: sanitizeId(b.id, 'biz'),
      name: sanitizeText(b.name, 120),
      sector: sanitizeText(b.sector, 120),
      model: sanitizeText(b.model, 160),
      audience: sanitizeText(b.audience, 240),
      valueProposition: sanitizeText(b.valueProposition, 500, true),
      currency: ['USD', 'EUR', 'MXN', 'BRL', 'COP'].includes(String(b.currency))
        ? String(b.currency)
        : 'USD',
      status: b.status === 'lanzamiento' || b.status === 'pausado' ? b.status : 'activo',
      createdAt: sanitizeDateStr(b.createdAt),
    }));

  const products: Product[] = root.products
    .slice(0, MAX_ARRAY_LEN)
    .map(asRecord)
    .filter((p): p is Record<string, unknown> => Boolean(p && sanitizeText(p.name, 120)))
    .map((p) => ({
      id: sanitizeId(p.id, 'prod'),
      businessId: sanitizeId(p.businessId, 'biz'),
      name: sanitizeText(p.name, 120),
      category: sanitizeText(p.category, 80),
      price: sanitizeNumber(p.price, 0, 10_000_000, 0),
      cost: sanitizeNumber(p.cost, 0, 10_000_000, 0),
      stockOrType: sanitizeText(p.stockOrType, 80),
      description: sanitizeText(p.description, 800, true),
      status: p.status === 'borrador' || p.status === 'agotado' ? p.status : 'activo',
    }));

  const clients: Client[] = root.clients
    .slice(0, MAX_ARRAY_LEN)
    .map(asRecord)
    .filter((c): c is Record<string, unknown> => Boolean(c && sanitizeText(c.name, 120)))
    .map((c) => ({
      id: sanitizeId(c.id, 'cli'),
      businessId: sanitizeId(c.businessId, 'biz'),
      name: sanitizeText(c.name, 120),
      company: sanitizeText(c.company, 120),
      email: sanitizeText(c.email, 160),
      phone: sanitizeText(c.phone, 40),
      segment: sanitizeText(c.segment, 80),
      status:
        c.status === 'activo' || c.status === 'vip' || c.status === 'inactivo'
          ? c.status
          : 'prospecto',
      totalSpent: sanitizeNumber(c.totalSpent, 0, 100_000_000, 0),
      notes: sanitizeText(c.notes, 800, true),
      createdAt: sanitizeDateStr(c.createdAt),
    }));

  const opportunities: Opportunity[] = Array.isArray(root.opportunities)
    ? root.opportunities
        .slice(0, MAX_ARRAY_LEN)
        .map(asRecord)
        .filter((o): o is Record<string, unknown> => Boolean(o && sanitizeText(o.title, 180)))
        .map((o) => ({
          id: sanitizeId(o.id, 'opp'),
          businessId: sanitizeId(o.businessId, 'biz'),
          clientId: sanitizeId(o.clientId, 'cli'),
          title: sanitizeText(o.title, 180),
          value: sanitizeNumber(o.value, 0, 100_000_000, 0),
          probability: sanitizeNumber(o.probability, 0, 100, 50),
          stage: VALID_STAGES.includes(o.stage as OpportunityStage)
            ? (o.stage as OpportunityStage)
            : 'nuevo',
          expectedClose: sanitizeDateStr(o.expectedClose),
          notes: sanitizeText(o.notes, 600, true),
        }))
    : [];

  const sales: Sale[] = Array.isArray(root.sales)
    ? root.sales
        .slice(0, MAX_ARRAY_LEN)
        .map(asRecord)
        .filter((s): s is Record<string, unknown> => Boolean(s && sanitizeText(s.concept, 180)))
        .map((s) => ({
          id: sanitizeId(s.id, 'sale'),
          businessId: sanitizeId(s.businessId, 'biz'),
          clientId: sanitizeId(s.clientId, 'cli'),
          productId: s.productId ? sanitizeId(s.productId, 'prod') : undefined,
          concept: sanitizeText(s.concept, 180),
          amount: sanitizeNumber(s.amount, 0, 100_000_000, 0),
          date: sanitizeDateStr(s.date),
          paymentMethod: VALID_PAYMENT_METHODS.includes(s.paymentMethod as Sale['paymentMethod'])
            ? (s.paymentMethod as Sale['paymentMethod'])
            : 'Transferencia',
          status:
            s.status === 'pendiente' || s.status === 'reembolsada' ? s.status : 'pagada',
        }))
    : [];

  const contentAssets: ContentAsset[] = Array.isArray(root.contentAssets)
    ? root.contentAssets
        .slice(0, MAX_ARRAY_LEN)
        .map(asRecord)
        .filter((c): c is Record<string, unknown> => Boolean(c && sanitizeText(c.title, 200)))
        .map((c) => ({
          id: sanitizeId(c.id, 'cnt'),
          businessId: sanitizeId(c.businessId, 'biz'),
          productId: c.productId ? sanitizeId(c.productId, 'prod') : undefined,
          type: VALID_CONTENT_TYPES.includes(c.type as ContentType)
            ? (c.type as ContentType)
            : 'descripcion',
          title: sanitizeText(c.title, 200),
          tone: sanitizeText(c.tone, 60) || 'Profesional',
          content: redactSecrets(sanitizeText(c.content, 8000, true)),
          highlights: Array.isArray(c.highlights)
            ? c.highlights.slice(0, 10).map((h) => sanitizeText(h, 200)).filter(Boolean)
            : [],
          source: c.source === 'gemini' ? 'gemini' : 'local',
          createdAt: sanitizeIsoStr(c.createdAt),
        }))
    : [];

  const rawAgents = Array.isArray(root.agents) ? root.agents.map(asRecord) : [];
  const agents: SpecialistAgent[] = baseTemplate.agents.map((defAgent) => {
    const incoming = rawAgents.find((a) => a && a.id === defAgent.id);
    if (!incoming) return defAgent;
    return {
      ...defAgent,
      status: incoming.status === 'pausado' ? 'pausado' : 'activo',
      completedCount: Math.round(sanitizeNumber(incoming.completedCount, 0, 1_000_000, 0)),
      tasks: Array.isArray(incoming.tasks)
        ? incoming.tasks
            .slice(0, 50)
            .map(asRecord)
            .filter((t): t is Record<string, unknown> => Boolean(t && sanitizeText(t.title, 200)))
            .map((t) => ({
              id: sanitizeId(t.id, 'task'),
              title: sanitizeText(t.title, 200),
              status:
                t.status === 'completada' || t.status === 'en_curso' || t.status === 'bloqueada'
                  ? t.status
                  : 'pendiente',
              mode: t.mode === 'aprobacion' ? 'aprobacion' : 'automatico',
              createdAt: sanitizeDateStr(t.createdAt),
            }))
        : defAgent.tasks,
    };
  });

  const approvals: ApprovalItem[] = Array.isArray(root.approvals)
    ? root.approvals
        .slice(0, 200)
        .map(asRecord)
        .filter((a): a is Record<string, unknown> => Boolean(a && sanitizeText(a.title, 200)))
        .map((a) => ({
          id: sanitizeId(a.id, 'apr'),
          title: normalizeCurrencyDuplicates(sanitizeText(a.title, 200)),
          agentId: VALID_AGENT_IDS.includes(a.agentId as AgentId)
            ? (a.agentId as AgentId)
            : 'estrategia',
          category: VALID_APPROVAL_CATEGORIES.includes(a.category as ApprovalCategory)
            ? (a.category as ApprovalCategory)
            : 'campana',
          riskLevel: a.riskLevel === 'alto' ? 'alto' : 'medio',
          estimatedCost: sanitizeNumber(a.estimatedCost, 0, 100_000_000, 0),
          summary: normalizeCurrencyDuplicates(sanitizeText(a.summary, 600, true)),
          payloadPreview: normalizeCurrencyDuplicates(
            redactSecrets(sanitizeText(a.payloadPreview, 1000, true))
          ),
          status:
            a.status === 'aprobada' || a.status === 'rechazada' ? a.status : 'pendiente',
          createdAt: sanitizeIsoStr(a.createdAt),
          decidedAt: a.decidedAt ? sanitizeIsoStr(a.decidedAt) : undefined,
          decisionNote: a.decisionNote ? sanitizeText(a.decisionNote, 300) : undefined,
        }))
    : [];

  const activities: ActivityEntry[] = Array.isArray(root.activities)
    ? root.activities
        .slice(0, 120)
        .map(asRecord)
        .filter((a): a is Record<string, unknown> => Boolean(a && sanitizeText(a.title, 200)))
        .map((a) => ({
          id: sanitizeId(a.id, 'act'),
          timestamp: sanitizeIsoStr(a.timestamp),
          agentId:
            a.agentId === 'business' || VALID_AGENT_IDS.includes(a.agentId as AgentId)
              ? (a.agentId as AgentId | 'business')
              : 'business',
          actionType:
            a.actionType === 'automatica' ||
            a.actionType === 'aprobada' ||
            a.actionType === 'rechazada'
              ? a.actionType
              : 'manual',
          title: normalizeCurrencyDuplicates(sanitizeText(a.title, 200)),
          detail: normalizeCurrencyDuplicates(redactSecrets(sanitizeText(a.detail, 600))),
        }))
    : [];

  const chatMessages: ChatMessage[] = Array.isArray(root.chatMessages)
    ? root.chatMessages
        .slice(-60)
        .map(asRecord)
        .filter((m): m is Record<string, unknown> => Boolean(m && sanitizeText(m.text, 4000, true)))
        .map((m) => {
          const role = m.role === 'user' ? 'user' : 'assistant';
          const rawText = redactSecrets(sanitizeText(m.text, 4000, true));
          const inferredCode = inferFallbackCode(m.fallbackReason, m.fallbackCode);
          return {
            id: sanitizeId(m.id, 'msg'),
            role,
            text: role === 'assistant' ? normalizeCurrencyDuplicates(rawText) : rawText,
            agentId:
              m.agentId === 'business' || VALID_AGENT_IDS.includes(m.agentId as AgentId)
                ? (m.agentId as AgentId | 'business')
                : undefined,
            source: m.source === 'gemini' ? 'gemini' : m.source === 'local' ? 'local' : undefined,
            fallbackCode: inferredCode,
            fallbackReason:
              typeof m.fallbackReason === 'string' && !inferredCode
                ? sanitizeText(m.fallbackReason, 240)
                : undefined,
            createdAt: sanitizeIsoStr(m.createdAt),
          };
        })
    : baseTemplate.chatMessages;

  const rawPolicy = asRecord(root.hybridPolicy) || {};
  const hybridPolicy: HybridPolicy = {
    autoExecuteSafeTasks:
      typeof rawPolicy.autoExecuteSafeTasks === 'boolean'
        ? rawPolicy.autoExecuteSafeTasks
        : true,
    requireApprovalForSpend:
      typeof rawPolicy.requireApprovalForSpend === 'boolean'
        ? rawPolicy.requireApprovalForSpend
        : true,
    maxAutoSpend: sanitizeNumber(rawPolicy.maxAutoSpend, 0, 100_000, 0),
    requireApprovalForPublishing:
      typeof rawPolicy.requireApprovalForPublishing === 'boolean'
        ? rawPolicy.requireApprovalForPublishing
        : true,
    requireApprovalForCampaigns:
      typeof rawPolicy.requireApprovalForCampaigns === 'boolean'
        ? rawPolicy.requireApprovalForCampaigns
        : true,
    requireApprovalForMassMessages:
      typeof rawPolicy.requireApprovalForMassMessages === 'boolean'
        ? rawPolicy.requireApprovalForMassMessages
        : true,
  };

  return {
    ok: true,
    workspace: {
      version: 1,
      ownerName: sanitizeText(root.ownerName, 60) || 'Daniel',
      businesses,
      products,
      clients,
      opportunities,
      sales,
      contentAssets,
      agents,
      approvals,
      activities,
      chatMessages,
      hybridPolicy,
    },
  };
}
