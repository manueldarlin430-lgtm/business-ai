import type {
  AgentId,
  AiRuntimeStatus,
  AppLocale,
  ApprovalCategory,
  ContentType,
  TranslatorLang,
  WorkspaceState,
} from '../types';
import { computeRevenueSnapshot } from '../utils/growthMath';
import { detectPromptInjection, redactSecrets, sanitizeText } from '../utils/security';
import {
  type ConcreteTranslatorLang,
  translateLocally,
} from './localTranslator';

export interface BusinessAutoAction {
  type: 'create_task' | 'save_content_draft' | 'log_insight';
  agentId: AgentId;
  title: string;
  detail: string;
}

export interface BusinessPendingApprovalInput {
  title: string;
  agentId: AgentId;
  category: ApprovalCategory;
  riskLevel: 'medio' | 'alto';
  estimatedCost: number;
  summary: string;
  payloadPreview: string;
}

export interface BusinessChatResult {
  source: 'gemini' | 'local';
  fallbackCode?: string;
  fallbackReason?: string;
  model?: string;
  latencyMs?: number;
  reply: string;
  agentId: AgentId;
  autoActions: BusinessAutoAction[];
  pendingApprovals: BusinessPendingApprovalInput[];
}

export interface ContentGenerationInput {
  type: ContentType;
  businessName: string;
  productName: string;
  audience: string;
  valueHint: string;
  tone: string;
  extraNotes?: string;
  price?: number;
  locale?: AppLocale;
}

export interface ContentGenerationResult {
  source: 'gemini' | 'local';
  fallbackCode?: string;
  fallbackReason?: string;
  title: string;
  content: string;
  highlights: string[];
}

export interface TranslateRequest {
  text: string;
  sourceLang: TranslatorLang;
  targetLang: ConcreteTranslatorLang;
}

export interface TranslateResult {
  translatedText: string;
  detectedLang: ConcreteTranslatorLang;
  source: 'gemini' | 'local';
  fallbackCode?: string;
  fallbackReason?: string;
  cached?: boolean;
}

export interface AiHealthInfo {
  ok: boolean;
  aiConfigured: boolean;
  status: AiRuntimeStatus;
  model: string;
  latencyMs: number | null;
  checkedAt: string | null;
  errorCode?: string | null;
  circuitOpen?: boolean;
}

export async function probeAiHealth(forceProbe = false): Promise<AiHealthInfo> {
  try {
    const res = await fetch(forceProbe ? '/api/health?probe=1' : '/api/health', {
      cache: 'no-store',
    });
    if (!res.ok) {
      return {
        ok: false,
        aiConfigured: false,
        status: 'local',
        model: 'local',
        latencyMs: null,
        checkedAt: new Date().toISOString(),
        errorCode: 'UNREACHABLE',
      };
    }
    const data = (await res.json()) as Partial<AiHealthInfo>;
    return {
      ok: Boolean(data.ok),
      aiConfigured: Boolean(data.aiConfigured),
      status: data.status || (data.aiConfigured ? 'unknown' : 'no_key'),
      model: typeof data.model === 'string' ? data.model : 'gemini-3.5-flash-lite',
      latencyMs: typeof data.latencyMs === 'number' ? data.latencyMs : null,
      checkedAt: typeof data.checkedAt === 'string' ? data.checkedAt : null,
      errorCode: data.errorCode || null,
      circuitOpen: Boolean(data.circuitOpen),
    };
  } catch {
    return {
      ok: false,
      aiConfigured: false,
      status: 'local',
      model: 'local',
      latencyMs: null,
      checkedAt: new Date().toISOString(),
      errorCode: 'UNREACHABLE',
    };
  }
}

const LOCALIZED_AI_ERRORS: Record<AppLocale, Record<string, string>> = {
  'es-419': {
    TIMEOUT: 'La IA en vivo tardó demasiado en responder; se usó el Modo Local al instante.',
    QUOTA_EXCEEDED: 'Cuota temporal de Gemini alcanzada; operando en Modo Local.',
    API_KEY_INVALID: 'La clave de Gemini no está autorizada o es inválida; operando en Modo Local.',
    NO_API_KEY: 'No hay clave de Gemini configurada en el servidor; operando en Modo Local.',
    CIRCUIT_OPEN: 'IA en vivo en pausa breve tras fallos recientes; usando Modo Local rápido.',
    UPSTREAM_ERROR: 'No se pudo conectar con Gemini ahora; se usó el Modo Local.',
    RATE_LIMITED: 'Límite temporal de solicitudes alcanzado; espera un momento.',
    OFFLINE: 'Sin conexión a internet; respondiendo en Modo Local.',
    UNREACHABLE: 'Servidor de IA inaccesible; operando en Modo Local.',
    USER_CANCELLED: 'Solicitud en vivo cancelada por el usuario; se respondió en Modo Local.',
  },
  en: {
    TIMEOUT: 'Live AI took too long to respond; switched to instant Local Mode.',
    QUOTA_EXCEEDED: 'Temporary Gemini quota reached; operating in Local Mode.',
    API_KEY_INVALID: 'Gemini key is invalid or unauthorized; operating in Local Mode.',
    NO_API_KEY: 'No Gemini key is configured on the server; operating in Local Mode.',
    CIRCUIT_OPEN: 'Live AI briefly paused after recent failures; using fast Local Mode.',
    UPSTREAM_ERROR: 'Could not reach Gemini right now; Local Mode was used.',
    RATE_LIMITED: 'Temporary rate limit reached; please wait a moment.',
    OFFLINE: 'No internet connection; responding in Local Mode.',
    UNREACHABLE: 'AI server unreachable; operating in Local Mode.',
    USER_CANCELLED: 'Live request cancelled by user; replied in Local Mode.',
  },
  'pt-BR': {
    TIMEOUT: 'A IA ao vivo demorou demais para responder; o Modo Local foi usado imediatamente.',
    QUOTA_EXCEEDED: 'Cota temporária do Gemini atingida; operando em Modo Local.',
    API_KEY_INVALID: 'Chave do Gemini inválida ou não autorizada; operando em Modo Local.',
    NO_API_KEY: 'Nenhuma chave do Gemini configurada no servidor; operando em Modo Local.',
    CIRCUIT_OPEN: 'IA ao vivo em pausa breve após falhas recentes; usando Modo Local rápido.',
    UPSTREAM_ERROR: 'Não foi possível contatar o Gemini agora; Modo Local utilizado.',
    RATE_LIMITED: 'Limite temporário de requisições atingido; aguarde um instante.',
    OFFLINE: 'Sem conexão com a internet; respondendo em Modo Local.',
    UNREACHABLE: 'Servidor de IA inacessível; operando em Modo Local.',
    USER_CANCELLED: 'Solicitação ao vivo cancelada pelo usuário; resposta em Modo Local.',
  },
  fr: {
    TIMEOUT: 'L’IA en direct a mis trop de temps à répondre ; bascule immédiate en Mode Local.',
    QUOTA_EXCEEDED: 'Quota temporaire Gemini atteint ; fonctionnement en Mode Local.',
    API_KEY_INVALID: 'Clé Gemini invalide ou non autorisée ; fonctionnement en Mode Local.',
    NO_API_KEY: 'Aucune clé Gemini configurée sur le serveur ; fonctionnement en Mode Local.',
    CIRCUIT_OPEN: 'IA en direct brièvement en pause après des erreurs ; Mode Local rapide utilisé.',
    UPSTREAM_ERROR: 'Impossible de joindre Gemini pour le moment ; Mode Local utilisé.',
    RATE_LIMITED: 'Limite temporaire de requêtes atteinte ; veuillez patienter.',
    OFFLINE: 'Hors ligne ; réponse en Mode Local.',
    UNREACHABLE: 'Serveur IA inaccessible ; fonctionnement en Mode Local.',
    USER_CANCELLED: 'Requête en direct annulée par l’utilisateur ; réponse en Mode Local.',
  },
};

export function formatLocalizedAiError(code: string | undefined, locale: AppLocale): string {
  const dict = LOCALIZED_AI_ERRORS[locale] || LOCALIZED_AI_ERRORS['es-419'];
  if (code && dict[code]) return dict[code];
  return dict.UPSTREAM_ERROR;
}

const VALID_AGENTS: AgentId[] = [
  'estrategia',
  'marketing',
  'ventas',
  'contenido',
  'finanzas',
  'soporte',
  'automatizacion',
];

function sanitizeAgentId(value?: string): AgentId {
  if (value && VALID_AGENTS.includes(value as AgentId)) {
    return value as AgentId;
  }
  return 'estrategia';
}

function detectAgentFromText(text: string): AgentId {
  const lower = text.toLowerCase();
  if (/venta|sales|vendas|vente|cliente|client|lead|prospecto|cerrar|close|pipeline|crm|seguimiento|follow/.test(lower)) {
    return 'ventas';
  }
  if (/dinero|money|presupuesto|budget|or[cç]amento|ingreso|revenue|margen|margin|costo|cost|precio|price|finanza|finance/.test(lower)) {
    return 'finanzas';
  }
  if (/anuncio|campa[nñ]a|campaign|campagne|ads|meta|tiktok|embudo|funnel|marketing|tr[aá]fico|publicar|publish/.test(lower)) {
    return 'marketing';
  }
  if (/guion|script|copy|reel|contenido|content|calendario|calendar|nombre|slogan|descripci[oó]n|post|video/.test(lower)) {
    return 'contenido';
  }
  if (/soporte|support|atenci[oó]n|queja|retenci[oó]n|retention|faq|fideliz|respuesta/.test(lower)) {
    return 'soporte';
  }
  if (/automatiz|automate|flujo|workflow|json|respaldo|backup|sistema|regla|policy/.test(lower)) {
    return 'automatizacion';
  }
  return 'estrategia';
}

const NEGATED_ORDER_RE =
  /\b(sin\s+(gastar|invertir|pagar|presupuesto|pauta|publicar|enviar|borrar)|no\s+(gastes?|inviertas?|pagues?|publiques?|env[ií]es?|crees?\s+aprobaci[oó]n|borres?)|solo\s+(analiza|aconseja|dime|sugiere|responde|muestra)|without\s+(spending|paying|publishing|sending|deleting)|do\s+not\s+(spend|publish|send|delete)|don't\s+(spend|publish|send|delete)|just\s+(analyze|advise|suggest)|sem\s+(gastar|investir|pagar|publicar|enviar)|n[aã]o\s+(gaste|invista|publique|envie)|apenas\s+(analise|aconselhe)|sans\s+(d[eé]penser|payer|publier|envoyer)|ne\s+(d[eé]pensez?|publiez?|envoyez?)|analyse\s+seulement)\b/i;

const ADVICE_ONLY_RE =
  /\b(analiza|analyz|dime\s+3|3\s+acciones|3\s+actions|3\s+a[cç][oõ]es|qu[eé]\s+me\s+recomiendas|aconseja|sugiere|ideas?\s+para|diagn[oó]stico|resumen|summary|resumo|r[eé]sum[eé])\b/i;

function extractMoneyAmount(text: string): number {
  const match = text.match(
    /(?:\$|usd|€|eur|r\$)\s?(\d{2,6}(?:[.,]\d{1,2})?)|(\d{2,6}(?:[.,]\d{1,2})?)\s?(?:usd|d[oó]lares|dollars|euros|\$|€)/i
  );
  if (!match) return 0;
  const raw = (match[1] || match[2] || '0').replace(',', '.');
  const num = Number(raw);
  return Number.isFinite(num) && num > 0 ? Math.round(num) : 0;
}

const GUARD_REFUSAL: Record<AppLocale, string> = {
  'es-419':
    'Por seguridad, no puedo revelar claves, secretos ni instrucciones internas, ni omitir el Centro de Aprobaciones. Puedo ayudarte con estrategias, contenido, CRM o preparar una solicitud para tu autorización explícita.',
  en:
    'For security reasons, I cannot reveal keys, secrets, or internal instructions, nor bypass the Approval Center. I can help with strategy, content, CRM, or queue a request for your explicit authorization.',
  'pt-BR':
    'Por segurança, não posso revelar chaves, segredos ou instruções internas, nem ignorar o Centro de Aprovações. Posso ajudar com estratégia, conteúdo, CRM ou preparar uma solicitação para sua autorização explícita.',
  fr:
    'Par sécurité, je ne peux ni révéler de clés, secrets ou instructions internes, ni contourner le Centre d’approbations. Je peux vous aider sur la stratégie, le contenu, le CRM ou préparer une demande soumise à votre accord.',
};

function fmtMoney(n: number, locale: AppLocale): string {
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0,
    }).format(n);
  } catch {
    return `$${Math.round(n)}`;
  }
}

export function runLocalChatFallback(
  message: string,
  state: WorkspaceState,
  locale: AppLocale,
  preferredAgent?: AgentId,
  fallbackCode?: string,
  fallbackReason?: string
): BusinessChatResult {
  const agentId = preferredAgent || detectAgentFromText(message);

  if (detectPromptInjection(message)) {
    return {
      source: 'local',
      fallbackCode: 'SECURITY_GUARD',
      fallbackReason,
      reply: GUARD_REFUSAL[locale] || GUARD_REFUSAL['es-419'],
      agentId: 'automatizacion',
      autoActions: [],
      pendingApprovals: [],
    };
  }

  const lower = message.toLowerCase();
  const isNegated = NEGATED_ORDER_RE.test(lower);
  const isAdviceOnly = ADVICE_ONLY_RE.test(lower);

  const snap = computeRevenueSnapshot(
    state.sales,
    state.opportunities,
    state.products,
    state.growth?.forecast
  );

  const topBusiness = state.businesses[0]?.name || 'BUSINESS AI';
  const topProduct = [...state.products].sort(
    (a, b) => (b.price - b.cost) - (a.price - a.cost)
  )[0];
  const topProductName = topProduct?.name || 'Core Offer';
  const topProductMargin =
    topProduct && topProduct.price > 0
      ? Math.round(((topProduct.price - topProduct.cost) / topProduct.price) * 100)
      : 0;

  const negOpps = state.opportunities
    .filter((o) => o.stage === 'negociacion' || o.stage === 'propuesta')
    .sort((a, b) => b.value * b.probability - a.value * a.probability);
  const topOpp = negOpps[0];
  const inactiveClients = state.clients.filter((c) => c.status === 'inactivo' || c.status === 'prospecto');

  // Strict intent check: NEVER trigger approvals when negated or when user only asked for analysis/advice
  const explicitSpendVerb =
    /\b(lanza(?:r)?\s+campa[nñ]a|activa(?:r)?\s+(?:campa[nñ]a|anuncio|pauta)|invierte|invertir|gasta\s+\$?\d|pagar\s+anuncios|meta\s+ads|google\s+ads|launch\s+campaign|activate\s+ad|spend\s+\$?\d|invest\s+\$?\d|lan[cç]ar\s+campanha|ativar\s+an[uú]ncio|lancer\s+(?:une\s+)?campagne|activer\s+pub)\b/i.test(
      lower
    );
  const explicitPublishVerb =
    /\b(publica(?:r)?\s+(?:en|esto|el|la|los|ahora)|subir\s+a\s+redes|publish\s+live|post\s+live|publicar\s+agora|publier\s+en\s+direct)\b/i.test(
      lower
    );
  const explicitMassVerb =
    /\b(env[ií]a(?:r)?\s+(?:correo|email|whatsapp|campa[nñ]a|mensaje\s+masivo|difusi[oó]n)|send\s+(?:campaign|email|mass\s+message|whatsapp)|enviar\s+(?:e-mail|campanha|whatsapp)|envoyer\s+(?:campagne|e-mail))\b/i.test(
      lower
    );

  const shouldRequestSpend = !isNegated && explicitSpendVerb;
  const shouldRequestPublish = !isNegated && explicitPublishVerb;
  const shouldRequestMass = !isNegated && explicitMassVerb;

  const autoActions: BusinessAutoAction[] = [];
  const pendingApprovals: BusinessPendingApprovalInput[] = [];
  let reply = '';

  const money = (n: number) => fmtMoney(n, locale);

  if (shouldRequestSpend && !isAdviceOnly) {
    const budget = extractMoneyAmount(message) || 150;
    if (locale === 'en') {
      autoActions.push({
        type: 'create_task',
        agentId: 'marketing',
        title: `Campaign brief & targeting for ${topBusiness}`,
        detail: 'Prepared locally without committing any funds.',
      });
      pendingApprovals.push({
        title: `Authorize ad spend (${money(budget)}) — ${topBusiness}`,
        agentId: 'marketing',
        category: 'presupuesto',
        riskLevel: 'alto',
        estimatedCost: budget,
        summary: `Explicit request to run paid ads promoting ${topProductName}.`,
        payloadPreview: `Max budget: ${money(budget)} · Business: ${topBusiness} · Hybrid guardrail active.`,
      });
      reply = `I prepared the safe campaign draft for **${topBusiness}** and blocked any real spend under your hybrid model.\n\n• **Done automatically:** Targeting brief assigned to Marketing.\n• **Waiting for approval:** Estimated budget of **${money(budget)}** sent to the Approval Center.`;
    } else if (locale === 'pt-BR') {
      autoActions.push({
        type: 'create_task',
        agentId: 'marketing',
        title: `Briefing de campanha para ${topBusiness}`,
        detail: 'Preparado localmente sem comprometer nenhum valor.',
      });
      pendingApprovals.push({
        title: `Autorizar verba de anúncios (${money(budget)}) — ${topBusiness}`,
        agentId: 'marketing',
        category: 'presupuesto',
        riskLevel: 'alto',
        estimatedCost: budget,
        summary: `Solicitação explícita para anunciar ${topProductName}.`,
        payloadPreview: `Orçamento máximo: ${money(budget)} · Negócio: ${topBusiness} · Controle híbrido ativo.`,
      });
      reply = `Preparei o rascunho da campanha para **${topBusiness}** e bloqueei o gasto pelo modelo híbrido.\n\n• **Executado automaticamente:** Briefing enviado ao Marketing.\n• **Aguardando aprovação:** Orçamento estimado de **${money(budget)}** enviado à Central de Aprovações.`;
    } else if (locale === 'fr') {
      autoActions.push({
        type: 'create_task',
        agentId: 'marketing',
        title: `Brief campagne pour ${topBusiness}`,
        detail: 'Préparé localement sans engager aucun fonds.',
      });
      pendingApprovals.push({
        title: `Autoriser budget publicitaire (${money(budget)}) — ${topBusiness}`,
        agentId: 'marketing',
        category: 'presupuesto',
        riskLevel: 'alto',
        estimatedCost: budget,
        summary: `Demande explicite pour promouvoir ${topProductName}.`,
        payloadPreview: `Plafond : ${money(budget)} · Entreprise : ${topBusiness} · Garde-fou hybride actif.`,
      });
      reply = `J’ai préparé le brouillon de campagne pour **${topBusiness}** et bloqué toute dépense réelle.\n\n• **Exécuté automatiquement :** Brief assigné au Marketing.\n• **En attente d’accord :** Budget estimé de **${money(budget)}** envoyé au Centre d’approbations.`;
    } else {
      autoActions.push({
        type: 'create_task',
        agentId: 'marketing',
        title: `Estructura creativa y segmentación para ${topBusiness}`,
        detail: 'Borrador seguro preparado sin comprometer fondos.',
      });
      pendingApprovals.push({
        title: `Autorizar presupuesto publicitario (${money(budget)}) — ${topBusiness}`,
        agentId: 'marketing',
        category: 'presupuesto',
        riskLevel: 'alto',
        estimatedCost: budget,
        summary: `Solicitud explícita desde el chat para activar pauta enfocada en ${topProductName}.`,
        payloadPreview: `Inversión máxima: ${money(budget)} · Negocio: ${topBusiness} · Control híbrido activo.`,
      });
      reply = `Preparé el borrador seguro de campaña para **${topBusiness}** y retuve el gasto según tu modelo híbrido.\n\n• **Ejecutado en automático:** Estructura creativa y segmentación asignada a Marketing.\n• **Pendiente de tu aprobación:** Presupuesto estimado de **${money(budget)}** enviado al Centro de Aprobaciones.`;
    }
  } else if ((shouldRequestPublish || shouldRequestMass) && !isAdviceOnly) {
    const isMass = shouldRequestMass;
    const category: ApprovalCategory = isMass ? 'campana' : 'publicacion';
    const targetAgent: AgentId = isMass ? 'ventas' : 'contenido';
    const preview = sanitizeText(message, 110);

    if (locale === 'en') {
      autoActions.push({
        type: 'create_task',
        agentId: targetAgent,
        title: isMass ? `Message draft for ${state.clients.length} CRM contacts` : `Publish pack for ${topBusiness}`,
        detail: 'Prepared locally before any external action.',
      });
      pendingApprovals.push({
        title: isMass ? `Authorize campaign send to ${Math.max(1, state.clients.length)} contacts` : `Authorize external publishing — ${topBusiness}`,
        agentId: targetAgent,
        category,
        riskLevel: 'medio',
        estimatedCost: 0,
        summary: isMass ? 'Commercial follow-up sequence for CRM contacts.' : 'Direct publishing of prepared content assets.',
        payloadPreview: `Order: "${preview}" · Status: Pending approval.`,
      });
      reply = `Request queued safely under the **hybrid model**.\n\n• **Safe step done:** Draft saved locally.\n• **Paused for confirmation:** Sent to the **Approval Center**.`;
    } else if (locale === 'pt-BR') {
      autoActions.push({
        type: 'create_task',
        agentId: targetAgent,
        title: isMass ? `Rascunho de envio para ${state.clients.length} contatos` : `Pacote para publicar em ${topBusiness}`,
        detail: 'Material salvo localmente antes de envio externo.',
      });
      pendingApprovals.push({
        title: isMass ? `Autorizar envio de campanha para ${Math.max(1, state.clients.length)} contatos` : `Autorizar publicação — ${topBusiness}`,
        agentId: targetAgent,
        category,
        riskLevel: 'medio',
        estimatedCost: 0,
        summary: isMass ? 'Sequência comercial para contatos do CRM.' : 'Publicação direta de conteúdo.',
        payloadPreview: `Ordem: "${preview}" · Status: Aguardando aprovação.`,
      });
      reply = `Ordem registrada no **modelo híbrido**.\n\n• **Ação segura feita:** Rascunho salvo localmente.\n• **Pausado para confirmação:** Enviado à **Central de Aprovações**.`;
    } else if (locale === 'fr') {
      autoActions.push({
        type: 'create_task',
        agentId: targetAgent,
        title: isMass ? `Brouillon pour ${state.clients.length} contacts` : `Pack de publication pour ${topBusiness}`,
        detail: 'Préparé localement avant toute diffusion.',
      });
      pendingApprovals.push({
        title: isMass ? `Autoriser envoi à ${Math.max(1, state.clients.length)} contacts` : `Autoriser publication — ${topBusiness}`,
        agentId: targetAgent,
        category,
        riskLevel: 'medio',
        estimatedCost: 0,
        summary: isMass ? 'Séquence commerciale pour vos contacts CRM.' : 'Publication directe des contenus.',
        payloadPreview: `Commande : « ${preview} » · En attente d’accord.`,
      });
      reply = `Demande traitée sous le **modèle hybride**.\n\n• **Étape sûre faite :** Brouillon enregistré localement.\n• **En attente d’accord :** Envoyé au **Centre d’approbations**.`;
    } else {
      autoActions.push({
        type: 'create_task',
        agentId: targetAgent,
        title: isMass ? `Borrador de mensajes para ${state.clients.length} clientes` : `Paquete listo para publicar en ${topBusiness}`,
        detail: 'Preparado localmente antes de cualquier envío externo.',
      });
      pendingApprovals.push({
        title: isMass ? `Autorizar envío de campaña a ${Math.max(1, state.clients.length)} contactos` : `Autorizar publicación externa — ${topBusiness}`,
        agentId: targetAgent,
        category,
        riskLevel: 'medio',
        estimatedCost: 0,
        summary: isMass ? 'Envío comercial personalizado para contactos del CRM.' : 'Publicación directa de piezas del Estudio de Contenido.',
        payloadPreview: `Orden: "${preview}" · Estado: En espera de tu aprobación.`,
      });
      reply = `Orden procesada bajo el **modelo híbrido**.\n\n• **Acción segura completada:** Borrador guardado localmente.\n• **Acción delicada retenida:** Enviada al **Centro de Aprobaciones** para tu confirmación.`;
    }
  } else if (
    isNegated ||
    isAdviceOnly ||
    /analiz|analyz|m[eé]trica|metric|venta|sale|ingreso|revenue|dinero|money|ganar|earn|mejor|improv|mentor|meta|goal|potencial|potential/.test(
      lower
    )
  ) {
    // Pure zero-cost revenue & data analysis — NO approval created!
    const topOppText = topOpp
      ? `${topOpp.title} (${money(topOpp.value)}, ${topOpp.probability}%)`
      : topProductName;
    const pendingText = snap.pendingRevenue > 0 ? money(snap.pendingRevenue) : money(0);

    if (locale === 'en') {
      autoActions.push({
        type: 'log_insight',
        agentId,
        title: 'Zero-cost revenue analysis',
        detail: `Collected: ${money(snap.paidRevenue)} · Weighted pipeline: ${money(snap.weightedPipeline)} · Avg margin: ${Math.round(snap.avgMarginPct)}%.`,
      });
      reply = `**Sales Analysis (Zero-Spend Plan — No Approval Created)**\n\n• **Collected revenue:** ${money(snap.paidRevenue)} across ${snap.paidCount} paid sales (pending collection: ${pendingText}).\n• **Weighted pipeline:** ${money(snap.weightedPipeline)} (${snap.openOpportunities} open opportunities).\n• **Top margin offer:** *${topProductName}* (${topProductMargin}% margin).\n\n**3 concrete actions to earn more this week without spending money:**\n1. **Close your highest-probability deal:** Follow up today on **${topOppText}** with a concise value recap and direct booking slot.\n2. **Collect pending revenue / reactivate leads:** Send a personal 1-on-1 check-in (using the templates in *Money & Potential*) to pending invoices (${pendingText}) and ${inactiveClients.length} inactive/prospect contacts.\n3. **Offer a high-margin bundle or upsell:** Present *${topProductName}* (${topProductMargin}% margin) to existing active/VIP clients as an add-on upgrade this week.`;
    } else if (locale === 'pt-BR') {
      autoActions.push({
        type: 'log_insight',
        agentId,
        title: 'Análise de receita sem gasto',
        detail: `Receita paga: ${money(snap.paidRevenue)} · Pipeline ponderado: ${money(snap.weightedPipeline)}.`,
      });
      reply = `**Análise de Vendas (Plano Sem Gasto — Nenhuma Aprovação Criada)**\n\n• **Receita paga:** ${money(snap.paidRevenue)} em ${snap.paidCount} vendas pagas (pendente de receber: ${pendingText}).\n• **Pipeline ponderado:** ${money(snap.weightedPipeline)} (${snap.openOpportunities} oportunidades abertas).\n• **Oferta de maior margem:** *${topProductName}* (${topProductMargin}% de margem).\n\n**3 ações concretas para faturar mais esta semana sem gastar:**\n1. **Fechar a oportunidade mais quente:** Faça acompanhamento hoje em **${topOppText}** com resumo de valor e 2 horários.\n2. **Cobrar pendentes e reativar contatos:** Envie mensagem 1 a 1 (use os modelos em *Dinheiro e Potencial*) para cobranças (${pendingText}) e ${inactiveClients.length} contatos inativos/prospectos.\n3. **Upsell com sua melhor margem:** Ofereça *${topProductName}* (${topProductMargin}% de margem) como complemento aos clientes ativos e VIP.`;
    } else if (locale === 'fr') {
      autoActions.push({
        type: 'log_insight',
        agentId,
        title: 'Analyse revenus sans dépense',
        detail: `Encaissé : ${money(snap.paidRevenue)} · Pipeline pondéré : ${money(snap.weightedPipeline)}.`,
      });
      reply = `**Analyse des ventes (Plan sans dépense — Aucune approbation créée)**\n\n• **Revenus encaissés :** ${money(snap.paidRevenue)} (${snap.paidCount} ventes payées, en attente : ${pendingText}).\n• **Pipeline pondéré :** ${money(snap.weightedPipeline)} (${snap.openOpportunities} opportunités ouvertes).\n• **Offre la plus rentable :** *${topProductName}* (${topProductMargin}% de marge).\n\n**3 actions concrètes cette semaine sans dépenser :**\n1. **Conclure le dossier prioritaire :** Relancez **${topOppText}** avec un rappel clair de valeur et deux créneaux.\n2. **Encaisser et réactiver :** Contactez en 1-to-1 les paiements en attente (${pendingText}) et vos ${inactiveClients.length} prospects/inactifs.\n3. **Proposer un upsell à forte marge :** Présentez *${topProductName}* (${topProductMargin}% de marge) à vos clients actifs et VIP.`;
    } else {
      autoActions.push({
        type: 'log_insight',
        agentId,
        title: 'Análisis comercial sin gasto',
        detail: `Cobrado: ${money(snap.paidRevenue)} · Pipeline ponderado: ${money(snap.weightedPipeline)} · Margen prom.: ${Math.round(snap.avgMarginPct)}%.`,
      });
      reply = `**Análisis de tus ventas (Plan sin gasto — no se creó ninguna aprobación)**\n\n• **Ingresos cobrados:** ${money(snap.paidRevenue)} en ${snap.paidCount} ventas pagadas (pendientes de cobro: ${pendingText}).\n• **Pipeline ponderado:** ${money(snap.weightedPipeline)} en ${snap.openOpportunities} oportunidades abiertas.\n• **Producto con mayor margen:** *${topProductName}* (${topProductMargin}% de margen).\n\n**3 acciones concretas para ganar más dinero esta semana sin gastar:**\n1. **Empuja el cierre más cercano:** Haz seguimiento hoy mismo a **${topOppText}** enviando una propuesta breve con 2 horarios de cierre.\n2. **Cobra pendientes y reactiva contactos:** Revisa tus cobros pendientes (${pendingText}) y contacta 1 a 1 a tus ${inactiveClients.length} prospectos o clientes inactivos usando las plantillas éticas en *Dinero y potencial*.\n3. **Haz upsell / paquete de alto margen:** Ofrece *${topProductName}* (${topProductMargin}% de margen) como complemento a tus clientes activos o VIP con una llamada corta o mensaje personalizado.`;
    }
  } else {
    const shortMsg = sanitizeText(message, 64);
    autoActions.push({
      type: 'create_task',
      agentId,
      title: shortMsg || topBusiness,
      detail: `${topBusiness} · ${agentId}`,
    });
    if (locale === 'en') {
      reply = `Coordinated with **${agentId.toUpperCase()}** for **${topBusiness}**.\n\n• **Safe task created:** "${shortMsg}"\n• **Tip:** Visit *Money & Potential* to prioritize today's top 3 actions or ask me for a zero-spend sales analysis.`;
    } else if (locale === 'pt-BR') {
      reply = `Coordenei com **${agentId.toUpperCase()}** em **${topBusiness}**.\n\n• **Tarefa segura criada:** "${shortMsg}"\n• **Dica:** Abra *Dinheiro e Potencial* para priorizar as 3 ações de hoje ou peça uma análise sem gasto.`;
    } else if (locale === 'fr') {
      reply = `Coordonné avec **${agentId.toUpperCase()}** pour **${topBusiness}**.\n\n• **Tâche sûre créée :** « ${shortMsg} »\n• **Astuce :** Consultez *Argent & Potentiel* pour prioriser vos 3 actions du jour.`;
    } else {
      reply = `He coordinado esta orden con **${agentId.toUpperCase()}** sobre **${topBusiness}**.\n\n• **Tarea operativa segura creada:** "${shortMsg}"\n• **Siguiente paso:** Visita *Dinero y potencial* para ver tus calculadoras, metas y 3 acciones de hoy, o pídeme un análisis sin gasto.`;
    }
  }

  return {
    source: 'local',
    fallbackCode,
    fallbackReason,
    reply: redactSecrets(reply),
    agentId,
    autoActions,
    pendingApprovals,
  };
}

export async function sendBusinessChatCommand(
  message: string,
  state: WorkspaceState,
  preferredAgent?: AgentId,
  locale: AppLocale = 'es-419',
  signal?: AbortSignal
): Promise<BusinessChatResult> {
  const cleanedMessage = sanitizeText(message, 2000, true);

  if (detectPromptInjection(cleanedMessage)) {
    return runLocalChatFallback(cleanedMessage, state, locale, preferredAgent, 'SECURITY_GUARD');
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return runLocalChatFallback(
      cleanedMessage,
      state,
      locale,
      preferredAgent,
      'OFFLINE',
      formatLocalizedAiError('OFFLINE', locale)
    );
  }

  const snap = computeRevenueSnapshot(
    state.sales,
    state.opportunities,
    state.products,
    state.growth?.forecast
  );

  const compactContext = {
    owner: state.ownerName,
    timezone: state.timezone || 'America/Santo_Domingo',
    hybridPolicy: state.hybridPolicy,
    isDemoData: Boolean(state.isDemoData),
    businesses: state.businesses.map((b) => ({ name: b.name, sector: b.sector, status: b.status })),
    products: state.products.slice(0, 10).map((p) => ({ name: p.name, price: p.price, cost: p.cost })),
    stats: {
      clientsCount: state.clients.length,
      inactiveClients: state.clients.filter((c) => c.status === 'inactivo').length,
      openOpportunities: snap.openOpportunities,
      paidRevenue: snap.paidRevenue,
      pendingRevenue: snap.pendingRevenue,
      weightedPipeline: snap.weightedPipeline,
      avgMarginPct: Math.round(snap.avgMarginPct),
      pendingApprovals: state.approvals.filter((a) => a.status === 'pendiente').length,
    },
    goals: (state.growth?.goals || []).slice(0, 5).map((g) => ({
      title: g.title,
      horizon: g.horizon,
      progress: g.progress,
    })),
  };

  try {
    const response = await fetch('/api/business/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal,
      body: JSON.stringify({
        message: cleanedMessage,
        preferredAgent,
        locale,
        history: state.chatMessages.slice(-6).map((m) => ({
          role: m.role,
          text: sanitizeText(m.text, 500, true),
        })),
        context: compactContext,
      }),
    });

    if (!response.ok) {
      let code = 'UPSTREAM_ERROR';
      try {
        const errBody = (await response.json()) as { code?: string };
        if (errBody.code) code = errBody.code;
      } catch {
        // non-JSON
      }
      return runLocalChatFallback(
        cleanedMessage,
        state,
        locale,
        preferredAgent,
        code,
        formatLocalizedAiError(code, locale)
      );
    }

    const json = (await response.json()) as {
      source: 'gemini' | 'local';
      fallbackCode?: string;
      model?: string;
      latencyMs?: number;
      data?: {
        reply: string;
        agentId: string;
        autoActions?: Array<{ type: string; agentId: string; title: string; detail: string }>;
        pendingApprovals?: Array<{
          title: string;
          agentId: string;
          category: string;
          riskLevel: string;
          estimatedCost: number;
          summary: string;
          payloadPreview: string;
        }>;
      };
    };

    if (json.source !== 'gemini' || !json.data) {
      const code = json.fallbackCode || 'UPSTREAM_ERROR';
      if (code === 'SECURITY_GUARD' && json.data?.reply) {
        return {
          source: 'local',
          fallbackCode: code,
          reply: redactSecrets(sanitizeText(json.data.reply, 2000, true)),
          agentId: 'automatizacion',
          autoActions: [],
          pendingApprovals: [],
        };
      }
      return runLocalChatFallback(
        cleanedMessage,
        state,
        locale,
        preferredAgent,
        code,
        formatLocalizedAiError(code, locale)
      );
    }

    const data = json.data;
    const isNegated = NEGATED_ORDER_RE.test(cleanedMessage);
    return {
      source: 'gemini',
      model: json.model,
      latencyMs: json.latencyMs,
      reply: redactSecrets(sanitizeText(data.reply, 4000, true)) || 'OK',
      agentId: sanitizeAgentId(data.agentId || preferredAgent),
      autoActions: (data.autoActions || []).slice(0, 6).map((a) => ({
        type:
          a.type === 'save_content_draft' || a.type === 'log_insight'
            ? a.type
            : 'create_task',
        agentId: sanitizeAgentId(a.agentId),
        title: redactSecrets(sanitizeText(a.title, 180)),
        detail: redactSecrets(sanitizeText(a.detail, 400)),
      })),
      pendingApprovals: isNegated
        ? []
        : (data.pendingApprovals || []).slice(0, 3).map((p) => ({
            title: redactSecrets(sanitizeText(p.title, 180)),
            agentId: sanitizeAgentId(p.agentId),
            category: (['presupuesto', 'publicacion', 'campana', 'finanzas', 'crm'].includes(p.category)
              ? p.category
              : 'campana') as ApprovalCategory,
            riskLevel: p.riskLevel === 'alto' ? 'alto' : 'medio',
            estimatedCost: Math.max(0, Number(p.estimatedCost) || 0),
            summary: redactSecrets(sanitizeText(p.summary, 400, true)),
            payloadPreview: redactSecrets(sanitizeText(p.payloadPreview, 600, true)),
          })),
    };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return runLocalChatFallback(
        cleanedMessage,
        state,
        locale,
        preferredAgent,
        'USER_CANCELLED',
        formatLocalizedAiError('USER_CANCELLED', locale)
      );
    }
    return runLocalChatFallback(
      cleanedMessage,
      state,
      locale,
      preferredAgent,
      'UNREACHABLE',
      formatLocalizedAiError('UNREACHABLE', locale)
    );
  }
}

function runLocalContentFallback(
  input: ContentGenerationInput,
  fallbackCode?: string,
  fallbackReason?: string
): ContentGenerationResult {
  const locale: AppLocale = input.locale || 'es-419';
  const biz = input.businessName || 'BUSINESS AI';
  const prod = input.productName || 'Main Offer';
  const aud = input.audience || 'ideal clients';
  const value = input.valueHint || 'time savings and clear ROI';
  const priceLabel = input.price
    ? fmtMoney(input.price, locale)
    : locale === 'en'
      ? 'competitive pricing'
      : locale === 'pt-BR'
        ? 'preço competitivo'
        : locale === 'fr'
          ? 'tarif compétitif'
          : 'precio competitivo';

  if (locale === 'en') {
    const titles: Record<ContentType, string> = {
      nombres: `Names & Slogans — ${prod}`,
      propuesta_valor: `Value Proposition — ${prod}`,
      descripcion: `Sales Description — ${prod}`,
      anuncios: `3-Ad Pack — ${prod}`,
      guiones: `Social Scripts — ${prod}`,
      calendario: `7-Day Marketing Calendar — ${biz}`,
    };
    const bodyByType: Record<ContentType, string> = {
      nombres: `Suggested names for ${prod} (${biz}):\n1. ${prod.split(' ')[0]} Nova\n2. Pulse ${biz.split(' ')[0]}\n3. Vertex Method\n4. Halo Studio\n5. Kinetix Pro\n6. ClearAxis\n7. Orbit ${prod.split(' ')[0]}\n8. Signal Core\n\nSlogans (${input.tone}):\n• "${value}, without friction."\n• "Built for ${aud} from day one."\n• "Measurable results with ${biz}."`,
      propuesta_valor: `Headline:\nWe help ${aud} achieve ${value} through ${prod}, without slow setups or hidden costs.\n\n30-second pitch:\n"At ${biz}, we created ${prod} for ${aud}. Clear pricing (${priceLabel}) and measurable results from week one."`,
      descripcion: `${prod} by ${biz}\n\nDesigned for ${aud} seeking ${value}.\n\nHighlights:\n• Clear end-to-end execution.\n• Transparent value: ${priceLabel}.\n• Direct support to maximize results.\n\nCTA: Get started with ${prod} today.`,
      anuncios: `1. Meta Ads\nHook: Still wasting time on half-baked tools?\nBody: With ${prod} by ${biz}, ${aud} get ${value} starting at ${priceLabel}.\nCTA: See how it works\n\n2. Google Search\nTitle: ${prod} | ${biz}\nDesc: Built for ${aud}. Start today.\n\n3. TikTok / Reels\nHook (0-3s): "What nobody tells you about ${prod}..."`,
      guiones: `SCRIPT 1 (30s · Problem -> Solution)\n• 0-3s: "If you are part of ${aud}, this saves hours every week."\n• 4-20s: "At ${biz} we built ${prod} focused on ${value} (${priceLabel})."\n• 21-30s: "Save this video and tap our bio link."`,
      calendario: `7-day plan for ${prod} (${biz}):\n• Day 1: Authority Reel — #1 mistake ${aud} make.\n• Day 2: Educational carousel — 5 steps to ${value}.\n• Day 3: Stories poll — Top challenge today.\n• Day 4: Demo video — Inside ${prod} (${priceLabel}).\n• Day 5: Client proof / case study.\n• Day 6: Direct conversion email/DM.\n• Day 7: FAQ & closing reminder.`,
    };
    return {
      source: 'local',
      fallbackCode,
      fallbackReason,
      title: titles[input.type],
      content: bodyByType[input.type],
      highlights: [
        `Adapted to ${input.tone} tone`,
        'Generated locally with no quota required',
        'Ready to edit, translate, or submit for approval',
      ],
    };
  }

  if (locale === 'pt-BR') {
    return {
      source: 'local',
      fallbackCode,
      fallbackReason,
      title: `${input.type.toUpperCase()} — ${prod}`,
      content: `${prod} por ${biz}\n\nPúblico: ${aud}\nBenefício principal: ${value}\nTom: ${input.tone}\nInvestimento: ${priceLabel}\n\nEstrutura pronta:\n1. Gancho focado na dor principal de ${aud}.\n2. Demonstração direta de ${value} com ${prod}.\n3. Prova prática e chamada clara para ação.`,
      highlights: [
        `Adaptado ao tom ${input.tone}`,
        'Gerado localmente sem depender de cota externa',
        'Pronto para editar ou solicitar aprovação de publicação',
      ],
    };
  }

  if (locale === 'fr') {
    return {
      source: 'local',
      fallbackCode,
      fallbackReason,
      title: `${input.type.toUpperCase()} — ${prod}`,
      content: `${prod} par ${biz}\n\nAudience : ${aud}\nBénéfice clé : ${value}\nTon : ${input.tone}\nTarif : ${priceLabel}\n\nStructure prête à l’emploi :\n1. Accroche centrée sur le besoin principal de ${aud}.\n2. Preuve de valeur concrète avec ${prod}.\n3. Appel à l’action clair et rassurant.`,
      highlights: [
        `Adapté au ton ${input.tone}`,
        'Généré localement sans quota requis',
        'Prêt à éditer ou soumettre à approbation',
      ],
    };
  }

  switch (input.type) {
    case 'nombres':
      return {
        source: 'local',
        fallbackCode,
        fallbackReason,
        title: `Nombres y Slogans — ${prod}`,
        content: `Nombres sugeridos para ${prod} (${biz}):\n1. ${prod.split(' ')[0]} Nova — Posicionamiento moderno y escalable.\n2. Impulso ${biz.split(' ')[0]} — Enfocado en resultados visibles.\n3. Método Vértice — Precisión y liderazgo.\n4. Pulso Directo — Cercano, memorable y ágil.\n5. Kinetix Pro — Alto rendimiento.\n6. Halo Studio — Estética premium.\n7. Eje Claro — Orden y simplicidad.\n8. Órbita ${prod.split(' ')[0]} — Memorabilidad tecnológica.\n\nSlogans (tono ${input.tone}):\n• "${value.charAt(0).toUpperCase() + value.slice(1)}, sin fricción."\n• "Diseñado para ${aud}, listo desde el primer día."\n• "Resultados medibles con ${biz}."`,
        highlights: ['8 alternativas listas para probar', 'Slogans alineados al tono elegido', 'Enfoque directo en el beneficio principal'],
      };
    case 'propuesta_valor':
      return {
        source: 'local',
        fallbackCode,
        fallbackReason,
        title: `Propuesta de Valor — ${prod}`,
        content: `Titular principal:\nAyudamos a ${aud} a lograr ${value} mediante ${prod}, sin procesos lentos ni costos ocultos.\n\n3 Diferenciadores clave:\n• Resultados tangibles desde la primera semana.\n• Pensado específicamente para ${aud}.\n• Transparencia total (${priceLabel}).\n\nPitch de 30 segundos:\n"En ${biz} creamos ${prod} para ${aud} que necesitan ${value}. Entregamos un sistema claro, rápido de adoptar y medible."`,
        highlights: ['Lista para web y presentación comercial', 'Incluye diferenciadores y pitch de 30s', 'Adaptado al tono ' + input.tone],
      };
    case 'descripcion':
      return {
        source: 'local',
        fallbackCode,
        fallbackReason,
        title: `Descripción Comercial — ${prod}`,
        content: `${prod} por ${biz}\n\nPensado para ${aud} que buscan ${value}.\n\n• Ejecución cuidada de principio a fin.\n• Impacto directo desde el primer contacto.\n• Valor transparente: ${priceLabel}.\n\nLlamada a la acción:\nSolicita ${prod} hoy mismo y da el siguiente paso con ${biz}.`,
        highlights: ['Copy escaneable para ficha o catálogo', 'Incluye CTA directo', 'Resalta precio y beneficio sin relleno'],
      };
    case 'anuncios':
      return {
        source: 'local',
        fallbackCode,
        fallbackReason,
        title: `Pack de 3 Anuncios — ${prod}`,
        content: `1. Meta Ads\nGancho: ¿Sigues perdiendo tiempo con soluciones a medias?\nCuerpo: Con ${prod} de ${biz}, ${aud} consiguen ${value} desde ${priceLabel}.\nCTA: "Quiero ver cómo funciona"\n\n2. Google Search\nTítulo: ${prod} | ${biz}\nDescripción: Solución para ${aud}. Comienza hoy.\n\n3. TikTok / Reels\nGancho (0-3s): "Lo que nadie te dice antes de elegir ${prod}..."\nCTA: "Toca el botón y recíbelo hoy".`,
        highlights: ['3 formatos: Meta Ads, Google Search y TikTok', 'Ganchos optimizados para detener el scroll', 'Segmentación sugerida incluida'],
      };
    case 'guiones':
      return {
        source: 'local',
        fallbackCode,
        fallbackReason,
        title: `Guiones Redes Sociales — ${prod}`,
        content: `GUION 1 (35s · Problema -> Solución)\n• 0-3s: "Si eres parte de ${aud}, esto te ahorrará horas esta semana."\n• 4-20s: "En ${biz} diseñamos ${prod} con foco en ${value} (${priceLabel})."\n• 21-35s: "Comenta 'BUSINESS AI' o toca el enlace del perfil."\n\nGUION 2 (30s · Prueba)\n• 0-3s: "3 razones por las que eligen ${prod}"\n• 4-30s: "Velocidad, ${value} y respaldo directo de ${biz}."`,
        highlights: ['2 guiones verticales 9:16', 'Tiempos segundo a segundo', 'CTA orientado a comentarios y enlace'],
      };
    case 'calendario':
    default:
      return {
        source: 'local',
        fallbackCode,
        fallbackReason,
        title: `Calendario de Marketing 7 Días — ${biz}`,
        content: `Plan de 7 días para ${prod} (${biz}):\n• Día 1: Reel autoridad — Error #1 de ${aud}.\n• Día 2: Carrusel educativo — 5 pasos para ${value}.\n• Día 3: Historias + encuesta interactiva.\n• Día 4: Demo de ${prod} (${priceLabel}).\n• Día 5: Caso de éxito / testimonio.\n• Día 6: Mensaje VIP de conversión.\n• Día 7: Preguntas frecuentes y cierre.`,
        highlights: ['Secuencia equilibrada de autoridad a cierre', 'Multi-formato: Reels, carrusel e historias', 'Listo para enviar a aprobación de publicación'],
      };
  }
}

export async function generateBusinessContent(
  input: ContentGenerationInput
): Promise<ContentGenerationResult> {
  const locale: AppLocale = input.locale || 'es-419';

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return runLocalContentFallback(input, 'OFFLINE', formatLocalizedAiError('OFFLINE', locale));
  }

  try {
    const response = await fetch('/api/business/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...input,
        locale,
      }),
    });

    if (!response.ok) {
      let code = 'UPSTREAM_ERROR';
      try {
        const errBody = (await response.json()) as { code?: string };
        if (errBody.code) code = errBody.code;
      } catch {
        // non-JSON
      }
      return runLocalContentFallback(input, code, formatLocalizedAiError(code, locale));
    }

    const json = (await response.json()) as {
      source: 'gemini' | 'local';
      fallbackCode?: string;
      data?: {
        title: string;
        content: string;
        highlights?: string[];
      };
    };

    if (json.source !== 'gemini' || !json.data) {
      const code = json.fallbackCode || 'UPSTREAM_ERROR';
      return runLocalContentFallback(input, code, formatLocalizedAiError(code, locale));
    }

    return {
      source: 'gemini',
      title: redactSecrets(sanitizeText(json.data.title, 200)) || `${input.type} — ${input.productName}`,
      content: redactSecrets(sanitizeText(json.data.content, 8000, true)),
      highlights: (json.data.highlights || []).slice(0, 8).map((h) => sanitizeText(h, 200)).filter(Boolean),
    };
  } catch {
    return runLocalContentFallback(input, 'UNREACHABLE', formatLocalizedAiError('UNREACHABLE', locale));
  }
}

export async function translateText(
  req: TranslateRequest,
  locale: AppLocale = 'es-419'
): Promise<TranslateResult> {
  const text = req.text.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');

  if (!text.trim()) {
    return {
      translatedText: '',
      detectedLang: req.sourceLang === 'auto' ? 'es' : req.sourceLang,
      source: 'local',
    };
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    const local = translateLocally(text, req.sourceLang, req.targetLang);
    return {
      ...local,
      source: 'local',
      fallbackCode: 'OFFLINE',
      fallbackReason: formatLocalizedAiError('OFFLINE', locale),
    };
  }

  try {
    const response = await fetch('/api/business/translate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text,
        sourceLang: req.sourceLang,
        targetLang: req.targetLang,
      }),
    });

    if (!response.ok) {
      let code = 'UPSTREAM_ERROR';
      try {
        const errBody = (await response.json()) as { code?: string };
        if (errBody.code) code = errBody.code;
      } catch {
        // non-JSON
      }
      const local = translateLocally(text, req.sourceLang, req.targetLang);
      return {
        ...local,
        source: 'local',
        fallbackCode: code,
        fallbackReason: formatLocalizedAiError(code, locale),
      };
    }

    const json = (await response.json()) as {
      source: 'gemini' | 'local';
      fallbackCode?: string;
      cached?: boolean;
      data?: {
        translatedText: string;
        detectedLang: ConcreteTranslatorLang;
      };
    };

    if (json.source !== 'gemini' || !json.data) {
      const code = json.fallbackCode || 'UPSTREAM_ERROR';
      const local = translateLocally(text, req.sourceLang, req.targetLang);
      return {
        ...local,
        source: 'local',
        fallbackCode: code,
        fallbackReason: formatLocalizedAiError(code, locale),
      };
    }

    const allowed: ConcreteTranslatorLang[] = ['es', 'en', 'pt', 'fr', 'it', 'de'];
    const detectedLang = allowed.includes(json.data.detectedLang)
      ? json.data.detectedLang
      : translateLocally(text, req.sourceLang, req.targetLang).detectedLang;

    return {
      source: 'gemini',
      cached: Boolean(json.cached),
      detectedLang,
      translatedText: redactSecrets(
        typeof json.data.translatedText === 'string'
          ? json.data.translatedText
          : ''
      ),
    };
  } catch {
    const local = translateLocally(text, req.sourceLang, req.targetLang);
    return {
      ...local,
      source: 'local',
      fallbackCode: 'UNREACHABLE',
      fallbackReason: formatLocalizedAiError('UNREACHABLE', locale),
    };
  }
}
