export type AppLocale = 'es-419' | 'en' | 'pt-BR' | 'fr';

export type TranslatorLang = 'auto' | 'es' | 'en' | 'pt' | 'fr' | 'it' | 'de';

export type AiRuntimeStatus = 'live' | 'local' | 'quota' | 'error' | 'no_key' | 'unknown';

export type SectionId =
  | 'dashboard'
  | 'chat'
  | 'growth'
  | 'translator'
  | 'agents'
  | 'businesses'
  | 'content'
  | 'crm'
  | 'approvals'
  | 'activity';

export type AgentId =
  | 'estrategia'
  | 'marketing'
  | 'ventas'
  | 'contenido'
  | 'finanzas'
  | 'soporte'
  | 'automatizacion';

export type AgentStatus = 'activo' | 'procesando' | 'pausado';

export interface AgentTask {
  id: string;
  title: string;
  status: 'completada' | 'en_curso' | 'pendiente' | 'bloqueada';
  mode: 'automatico' | 'aprobacion';
  createdAt: string;
}

export interface SpecialistAgent {
  id: AgentId;
  name: string;
  role: string;
  department: string;
  description: string;
  status: AgentStatus;
  autonomyLabel: string;
  accent: 'cyan' | 'violet' | 'magenta' | 'emerald' | 'amber' | 'sky' | 'indigo';
  completedCount: number;
  tasks: AgentTask[];
}

export interface Business {
  id: string;
  name: string;
  sector: string;
  model: string;
  audience: string;
  valueProposition: string;
  currency: string;
  status: 'activo' | 'lanzamiento' | 'pausado';
  createdAt: string;
}

export interface Product {
  id: string;
  businessId: string;
  name: string;
  category: string;
  price: number;
  cost: number;
  stockOrType: string;
  description: string;
  status: 'activo' | 'borrador' | 'agotado';
}

export type ContentType =
  | 'nombres'
  | 'propuesta_valor'
  | 'descripcion'
  | 'anuncios'
  | 'guiones'
  | 'calendario';

export interface ContentAsset {
  id: string;
  businessId: string;
  productId?: string;
  type: ContentType;
  title: string;
  tone: string;
  content: string;
  highlights: string[];
  source: 'gemini' | 'local';
  createdAt: string;
}

export interface Client {
  id: string;
  businessId: string;
  name: string;
  company: string;
  email: string;
  phone: string;
  segment: string;
  status: 'prospecto' | 'activo' | 'vip' | 'inactivo';
  totalSpent: number;
  notes: string;
  createdAt: string;
  lastContactAt?: string;
  nextFollowUpAt?: string;
  consentGiven?: boolean;
}

export type OpportunityStage =
  | 'nuevo'
  | 'contactado'
  | 'propuesta'
  | 'negociacion'
  | 'ganada'
  | 'perdida';

export interface Opportunity {
  id: string;
  businessId: string;
  clientId: string;
  title: string;
  value: number;
  probability: number;
  stage: OpportunityStage;
  expectedClose: string;
  notes: string;
}

export interface Sale {
  id: string;
  businessId: string;
  clientId: string;
  productId?: string;
  concept: string;
  amount: number;
  date: string;
  paymentMethod: 'Tarjeta' | 'Transferencia' | 'PayPal' | 'Efectivo';
  status: 'pagada' | 'pendiente' | 'reembolsada';
}

export type ApprovalCategory = 'presupuesto' | 'publicacion' | 'campana' | 'finanzas' | 'crm';

export interface ApprovalItem {
  id: string;
  title: string;
  agentId: AgentId;
  category: ApprovalCategory;
  riskLevel: 'medio' | 'alto';
  estimatedCost: number;
  summary: string;
  payloadPreview: string;
  status: 'pendiente' | 'aprobada' | 'rechazada';
  createdAt: string;
  decidedAt?: string;
  decisionNote?: string;
}

export interface HybridPolicy {
  autoExecuteSafeTasks: boolean;
  requireApprovalForSpend: boolean;
  maxAutoSpend: number;
  requireApprovalForPublishing: boolean;
  requireApprovalForCampaigns: boolean;
  requireApprovalForMassMessages: boolean;
}

export interface ActivityEntry {
  id: string;
  timestamp: string;
  agentId: AgentId | 'business';
  actionType: 'automatica' | 'aprobada' | 'rechazada' | 'manual';
  title: string;
  detail: string;
}

export interface ChatActionRef {
  kind: 'auto' | 'approval';
  title: string;
  detail: string;
  approvalId?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  agentId?: AgentId | 'business';
  source?: 'gemini' | 'local';
  fallbackCode?: string;
  fallbackReason?: string;
  actions?: ChatActionRef[];
  createdAt: string;
}

export interface TranslationEntry {
  id: string;
  sourceLang: TranslatorLang;
  detectedLang: Exclude<TranslatorLang, 'auto'>;
  targetLang: Exclude<TranslatorLang, 'auto'>;
  sourceText: string;
  translatedText: string;
  source: 'gemini' | 'local';
  createdAt: string;
}

// Growth & Potential (Dinero y Potencial) structures
export interface DailyAction {
  id: string;
  title: string;
  impact: number; // 1-5
  effort: number; // 1-5 (lower = easier)
  urgency: number; // 1-5
  done: boolean;
  resultNote: string;
  linkedGoalId?: string;
}

export interface GrowthExperiment {
  id: string;
  hypothesis: string;
  metric: string;
  impact: number; // 1-10
  confidence: number; // 1-10
  ease: number; // 1-10
  status: 'idea' | 'en_curso' | 'ganado' | 'descartado';
  result: string;
  createdAt: string;
}

export interface PersonalGoal {
  id: string;
  title: string;
  horizon: 'semanal' | 'mensual' | '90_dias';
  category: 'ingresos' | 'aprendizaje' | 'producto' | 'clientes' | 'bienestar';
  progress: number; // 0-100
  targetValue: number;
  currentValue: number;
  unit: string;
  linkedAction: string;
  completed: boolean;
}

export interface SkillTracker {
  id: string;
  name: string;
  targetHoursWeek: number;
  loggedHoursWeek: number;
  nextPractice: string;
}

export interface HabitCheck {
  id: string;
  name: string;
  doneToday: boolean;
  streak: number;
}

export interface DeepWorkLog {
  id: string;
  topic: string;
  minutes: number;
  focusRating: number; // 1-5
  date: string;
}

export interface DecisionEntry {
  id: string;
  date: string;
  decision: string;
  assumption: string;
  expectedOutcome: string;
  reviewNote: string;
}

export interface AffiliateRecord {
  id: string;
  name: string;
  channel: string;
  commissionPct: number;
  referrals: number;
  status: 'activo' | 'pausado';
}

export interface WeeklyReview {
  wins: string;
  lessons: string;
  nextStep: string;
  energyLevel: number; // 1-5
  updatedAt: string;
}

export interface SaasSimulatorConfig {
  freeUsers: number;
  proPrice: number;
  proConversionPct: number;
  agencyPrice: number;
  agencyConversionPct: number;
}

export interface ForecastConfig {
  conservativeFactor: number;
  baseFactor: number;
  optimisticFactor: number;
  monthlyTarget: number;
  weeklyTarget: number;
}

export interface GrowthData {
  forecast: ForecastConfig;
  dailyActions: DailyAction[];
  experiments: GrowthExperiment[];
  goals: PersonalGoal[];
  skills: SkillTracker[];
  habits: HabitCheck[];
  deepWorkLogs: DeepWorkLog[];
  decisions: DecisionEntry[];
  weeklyReview: WeeklyReview;
  saasSim: SaasSimulatorConfig;
  affiliates: AffiliateRecord[];
  isUserEdited: boolean;
}

export interface WorkspaceState {
  version: number;
  ownerName: string;
  timezone?: string;
  isDemoData?: boolean;
  businesses: Business[];
  products: Product[];
  clients: Client[];
  opportunities: Opportunity[];
  sales: Sale[];
  contentAssets: ContentAsset[];
  agents: SpecialistAgent[];
  approvals: ApprovalItem[];
  activities: ActivityEntry[];
  chatMessages: ChatMessage[];
  hybridPolicy: HybridPolicy;
  growth?: GrowthData;
}
