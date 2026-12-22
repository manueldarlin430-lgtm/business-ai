import { useCallback, useEffect, useState } from 'react';
import {
  createDefaultGrowthData,
  createDemoWorkspace,
  createEmptyWorkspace,
  STORAGE_KEY,
} from '../data/demoData';
import type {
  ActivityEntry,
  AgentId,
  AgentTask,
  ApprovalItem,
  Business,
  ChatActionRef,
  ChatMessage,
  Client,
  ContentAsset,
  GrowthData,
  HybridPolicy,
  Opportunity,
  OpportunityStage,
  Product,
  Sale,
  WorkspaceState,
} from '../types';
import {
  type ImportValidationErrorCode,
  inferFallbackCode,
  normalizeCurrencyDuplicates,
  validateAndSanitizeWorkspaceImport,
} from '../utils/security';

function approvalSignature(item: {
  title: string;
  category: string;
  estimatedCost: number;
}): string {
  return `${item.category}:${Math.round(Number(item.estimatedCost) || 0)}:${item.title
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')}`;
}

function dedupePendingApprovals(approvals: ApprovalItem[]): ApprovalItem[] {
  const seen = new Set<string>();
  return approvals.filter((item) => {
    if (item.status !== 'pendiente') return true;
    const sig = approvalSignature(item);
    if (seen.has(sig)) return false;
    seen.add(sig);
    return true;
  });
}

function loadInitialState(): WorkspaceState {
  if (typeof window === 'undefined') return createDemoWorkspace();
  const base = createDemoWorkspace();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<WorkspaceState>;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return base;
    }
    if (!Array.isArray(parsed.businesses) || !Array.isArray(parsed.agents)) {
      return base;
    }
    const rawApprovals = Array.isArray(parsed.approvals) ? parsed.approvals : base.approvals;
    const migratedApprovals = dedupePendingApprovals(
      rawApprovals.map((a) => ({
        ...a,
        title: normalizeCurrencyDuplicates(a.title || ''),
        summary: normalizeCurrencyDuplicates(a.summary || ''),
        payloadPreview: normalizeCurrencyDuplicates(a.payloadPreview || ''),
      }))
    );
    const migratedActivities = (Array.isArray(parsed.activities)
      ? parsed.activities
      : base.activities
    ).map((act) => ({
      ...act,
      title: normalizeCurrencyDuplicates(act.title || ''),
      detail: normalizeCurrencyDuplicates(act.detail || ''),
    }));
    const migratedChat: ChatMessage[] = (
      Array.isArray(parsed.chatMessages) && parsed.chatMessages.length > 0
        ? parsed.chatMessages
        : base.chatMessages
    ).map((m) => {
      if (m.role === 'user') return m;
      const inferred = inferFallbackCode(m.fallbackReason, m.fallbackCode);
      return {
        ...m,
        text: normalizeCurrencyDuplicates(m.text || ''),
        fallbackCode: inferred,
        fallbackReason: inferred ? undefined : m.fallbackReason,
        actions: Array.isArray(m.actions)
          ? m.actions.map((act) => ({
              ...act,
              title: normalizeCurrencyDuplicates(act.title || ''),
              detail: normalizeCurrencyDuplicates(act.detail || ''),
            }))
          : m.actions,
      };
    });
    return {
      ...base,
      version: 1,
      ownerName:
        typeof parsed.ownerName === 'string' && parsed.ownerName.trim()
          ? parsed.ownerName
          : base.ownerName,
      timezone:
        typeof parsed.timezone === 'string' && parsed.timezone.trim()
          ? parsed.timezone
          : base.timezone,
      isDemoData: typeof parsed.isDemoData === 'boolean' ? parsed.isDemoData : base.isDemoData,
      businesses: parsed.businesses,
      products: Array.isArray(parsed.products) ? parsed.products : base.products,
      clients: Array.isArray(parsed.clients) ? parsed.clients : base.clients,
      opportunities: Array.isArray(parsed.opportunities)
        ? parsed.opportunities
        : base.opportunities,
      sales: Array.isArray(parsed.sales) ? parsed.sales : base.sales,
      contentAssets: Array.isArray(parsed.contentAssets)
        ? parsed.contentAssets
        : base.contentAssets,
      agents: parsed.agents.length > 0 ? parsed.agents : base.agents,
      approvals: migratedApprovals,
      activities: migratedActivities,
      chatMessages: migratedChat,
      hybridPolicy: {
        ...base.hybridPolicy,
        ...(parsed.hybridPolicy && typeof parsed.hybridPolicy === 'object'
          ? parsed.hybridPolicy
          : {}),
      },
      growth:
        parsed.growth && typeof parsed.growth === 'object' && !Array.isArray(parsed.growth)
          ? {
              ...createDefaultGrowthData(),
              ...parsed.growth,
              forecast: {
                ...createDefaultGrowthData().forecast,
                ...(parsed.growth.forecast || {}),
              },
              weeklyReview: {
                ...createDefaultGrowthData().weeklyReview,
                ...(parsed.growth.weeklyReview || {}),
              },
              saasSim: {
                ...createDefaultGrowthData().saasSim,
                ...(parsed.growth.saasSim || {}),
              },
            }
          : base.growth,
    };
  } catch {
    return base;
  }
}

export function useWorkspace() {
  const [state, setState] = useState<WorkspaceState>(loadInitialState);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [state]);

  const appendActivity = useCallback(
    (
      prev: WorkspaceState,
      entry: Omit<ActivityEntry, 'id' | 'timestamp'>
    ): ActivityEntry[] => [
      {
        id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toISOString(),
        ...entry,
      },
      ...prev.activities,
    ].slice(0, 120),
    []
  );

  // Businesses CRUD
  const saveBusiness = useCallback(
    (biz: Omit<Business, 'id' | 'createdAt'> & { id?: string }) => {
      setState((prev) => {
        const isEdit = Boolean(biz.id);
        const id = biz.id || `biz-${Date.now()}`;
        const existing = prev.businesses.find((b) => b.id === id);
        const nextBiz: Business = {
          id,
          name: biz.name.trim(),
          sector: biz.sector.trim(),
          model: biz.model.trim(),
          audience: biz.audience.trim(),
          valueProposition: biz.valueProposition.trim(),
          currency: biz.currency || 'USD',
          status: biz.status,
          createdAt: existing?.createdAt || new Date().toISOString().slice(0, 10),
        };
        const businesses = isEdit
          ? prev.businesses.map((b) => (b.id === id ? nextBiz : b))
          : [nextBiz, ...prev.businesses];
        return {
          ...prev,
          isDemoData: false,
          businesses,
          activities: appendActivity(prev, {
            agentId: 'estrategia',
            actionType: 'manual',
            title: isEdit ? `Negocio actualizado: ${nextBiz.name}` : `Nuevo negocio creado: ${nextBiz.name}`,
            detail: `${nextBiz.sector} · ${nextBiz.model}`,
          }),
        };
      });
    },
    [appendActivity]
  );

  const deleteBusiness = useCallback(
    (id: string) => {
      setState((prev) => {
        const target = prev.businesses.find((b) => b.id === id);
        if (!target) return prev;
        return {
          ...prev,
          businesses: prev.businesses.filter((b) => b.id !== id),
          products: prev.products.filter((p) => p.businessId !== id),
          activities: appendActivity(prev, {
            agentId: 'business',
            actionType: 'manual',
            title: `Negocio eliminado: ${target.name}`,
            detail: 'Se eliminó el negocio y sus productos vinculados del almacenamiento local.',
          }),
        };
      });
    },
    [appendActivity]
  );

  // Products CRUD
  const saveProduct = useCallback(
    (prod: Omit<Product, 'id'> & { id?: string }) => {
      setState((prev) => {
        const isEdit = Boolean(prod.id);
        const id = prod.id || `prod-${Date.now()}`;
        const nextProd: Product = {
          ...prod,
          id,
          name: prod.name.trim(),
          category: prod.category.trim(),
          price: Number(prod.price) || 0,
          cost: Number(prod.cost) || 0,
        };
        const products = isEdit
          ? prev.products.map((p) => (p.id === id ? nextProd : p))
          : [nextProd, ...prev.products];
        return {
          ...prev,
          products,
          activities: appendActivity(prev, {
            agentId: 'finanzas',
            actionType: 'manual',
            title: isEdit ? `Producto actualizado: ${nextProd.name}` : `Producto añadido: ${nextProd.name}`,
            detail: `Precio $${nextProd.price} · Costo $${nextProd.cost}`,
          }),
        };
      });
    },
    [appendActivity]
  );

  const deleteProduct = useCallback(
    (id: string) => {
      setState((prev) => {
        const target = prev.products.find((p) => p.id === id);
        if (!target) return prev;
        return {
          ...prev,
          products: prev.products.filter((p) => p.id !== id),
          activities: appendActivity(prev, {
            agentId: 'business',
            actionType: 'manual',
            title: `Producto eliminado: ${target.name}`,
            detail: 'Eliminado del catálogo local.',
          }),
        };
      });
    },
    [appendActivity]
  );

  // Content Studio
  const addContentAsset = useCallback(
    (asset: Omit<ContentAsset, 'id' | 'createdAt'>) => {
      const id = `cnt-${Date.now()}`;
      setState((prev) => {
        const nextAsset: ContentAsset = {
          ...asset,
          id,
          createdAt: new Date().toISOString(),
        };
        return {
          ...prev,
          contentAssets: [nextAsset, ...prev.contentAssets],
          agents: prev.agents.map((a) =>
            a.id === 'contenido'
              ? { ...a, completedCount: a.completedCount + 1 }
              : a
          ),
          activities: appendActivity(prev, {
            agentId: 'contenido',
            actionType: 'automatica',
            title: `Contenido generado: ${nextAsset.title}`,
            detail: `Motor: ${nextAsset.source === 'gemini' ? 'Gemini AI' : 'Modo Local'} · Tono ${nextAsset.tone}`,
          }),
        };
      });
      return id;
    },
    [appendActivity]
  );

  const updateContentAsset = useCallback((id: string, title: string, content: string) => {
    setState((prev) => ({
      ...prev,
      contentAssets: prev.contentAssets.map((c) =>
        c.id === id ? { ...c, title, content } : c
      ),
    }));
  }, []);

  const deleteContentAsset = useCallback(
    (id: string) => {
      setState((prev) => {
        const target = prev.contentAssets.find((c) => c.id === id);
        if (!target) return prev;
        return {
          ...prev,
          contentAssets: prev.contentAssets.filter((c) => c.id !== id),
          activities: appendActivity(prev, {
            agentId: 'contenido',
            actionType: 'manual',
            title: `Contenido eliminado: ${target.title}`,
            detail: 'Eliminado de la biblioteca local.',
          }),
        };
      });
    },
    [appendActivity]
  );

  // CRM: Clients
  const saveClient = useCallback(
    (client: Omit<Client, 'id' | 'createdAt'> & { id?: string }) => {
      setState((prev) => {
        const isEdit = Boolean(client.id);
        const id = client.id || `cli-${Date.now()}`;
        const existing = prev.clients.find((c) => c.id === id);
        const nextClient: Client = {
          ...client,
          id,
          totalSpent: Number(client.totalSpent) || 0,
          createdAt: existing?.createdAt || new Date().toISOString().slice(0, 10),
        };
        return {
          ...prev,
          clients: isEdit
            ? prev.clients.map((c) => (c.id === id ? nextClient : c))
            : [nextClient, ...prev.clients],
          activities: appendActivity(prev, {
            agentId: 'ventas',
            actionType: 'manual',
            title: isEdit ? `Cliente actualizado: ${nextClient.name}` : `Nuevo cliente registrado: ${nextClient.name}`,
            detail: `${nextClient.company || 'Particular'} · Estado ${nextClient.status}`,
          }),
        };
      });
    },
    [appendActivity]
  );

  const deleteClient = useCallback(
    (id: string) => {
      setState((prev) => {
        const target = prev.clients.find((c) => c.id === id);
        if (!target) return prev;
        return {
          ...prev,
          clients: prev.clients.filter((c) => c.id !== id),
          activities: appendActivity(prev, {
            agentId: 'ventas',
            actionType: 'manual',
            title: `Cliente eliminado: ${target.name}`,
            detail: 'Eliminado del CRM local.',
          }),
        };
      });
    },
    [appendActivity]
  );

  // CRM: Opportunities
  const saveOpportunity = useCallback(
    (opp: Omit<Opportunity, 'id'> & { id?: string }) => {
      setState((prev) => {
        const isEdit = Boolean(opp.id);
        const id = opp.id || `opp-${Date.now()}`;
        const nextOpp: Opportunity = {
          ...opp,
          id,
          value: Number(opp.value) || 0,
          probability: Math.min(100, Math.max(0, Number(opp.probability) || 0)),
        };
        return {
          ...prev,
          opportunities: isEdit
            ? prev.opportunities.map((o) => (o.id === id ? nextOpp : o))
            : [nextOpp, ...prev.opportunities],
          activities: appendActivity(prev, {
            agentId: 'ventas',
            actionType: 'manual',
            title: isEdit ? `Oportunidad actualizada: ${nextOpp.title}` : `Nueva oportunidad: ${nextOpp.title}`,
            detail: `Valor $${nextOpp.value} · Etapa ${nextOpp.stage}`,
          }),
        };
      });
    },
    [appendActivity]
  );

  const advanceOpportunityStage = useCallback(
    (id: string, nextStage: OpportunityStage) => {
      setState((prev) => {
        const opp = prev.opportunities.find((o) => o.id === id);
        if (!opp) return prev;
        const probMap: Record<OpportunityStage, number> = {
          nuevo: 20,
          contactado: 40,
          propuesta: 65,
          negociacion: 85,
          ganada: 100,
          perdida: 0,
        };
        return {
          ...prev,
          opportunities: prev.opportunities.map((o) =>
            o.id === id ? { ...o, stage: nextStage, probability: probMap[nextStage] } : o
          ),
          activities: appendActivity(prev, {
            agentId: 'ventas',
            actionType: 'manual',
            title: `Oportunidad movida a ${nextStage}: ${opp.title}`,
            detail: `Probabilidad actualizada a ${probMap[nextStage]}%.`,
          }),
        };
      });
    },
    [appendActivity]
  );

  const convertOpportunityToSale = useCallback(
    (oppId: string) => {
      setState((prev) => {
        const opp = prev.opportunities.find((o) => o.id === oppId);
        if (!opp) return prev;
        const newSale: Sale = {
          id: `sale-${Date.now()}`,
          businessId: opp.businessId,
          clientId: opp.clientId,
          concept: opp.title,
          amount: opp.value,
          date: new Date().toISOString().slice(0, 10),
          paymentMethod: 'Transferencia',
          status: 'pagada',
        };
        return {
          ...prev,
          opportunities: prev.opportunities.map((o) =>
            o.id === oppId ? { ...o, stage: 'ganada', probability: 100 } : o
          ),
          sales: [newSale, ...prev.sales],
          clients: prev.clients.map((c) =>
            c.id === opp.clientId
              ? {
                  ...c,
                  status: c.status === 'prospecto' ? 'activo' : c.status,
                  totalSpent: c.totalSpent + opp.value,
                }
              : c
          ),
          activities: appendActivity(prev, {
            agentId: 'ventas',
            actionType: 'manual',
            title: `Oportunidad convertida en venta: $${opp.value.toLocaleString('es-ES')} USD`,
            detail: opp.title,
          }),
        };
      });
    },
    [appendActivity]
  );

  const deleteOpportunity = useCallback(
    (id: string) => {
      setState((prev) => {
        const target = prev.opportunities.find((o) => o.id === id);
        if (!target) return prev;
        return {
          ...prev,
          opportunities: prev.opportunities.filter((o) => o.id !== id),
          activities: appendActivity(prev, {
            agentId: 'ventas',
            actionType: 'manual',
            title: `Oportunidad eliminada: ${target.title}`,
            detail: 'Eliminada del embudo comercial.',
          }),
        };
      });
    },
    [appendActivity]
  );

  // CRM: Sales
  const saveSale = useCallback(
    (sale: Omit<Sale, 'id'> & { id?: string }) => {
      setState((prev) => {
        const isEdit = Boolean(sale.id);
        const id = sale.id || `sale-${Date.now()}`;
        const nextSale: Sale = {
          ...sale,
          id,
          amount: Number(sale.amount) || 0,
        };
        const sales = isEdit
          ? prev.sales.map((s) => (s.id === id ? nextSale : s))
          : [nextSale, ...prev.sales];

        const clients = !isEdit && nextSale.status === 'pagada'
          ? prev.clients.map((c) =>
              c.id === nextSale.clientId
                ? { ...c, totalSpent: c.totalSpent + nextSale.amount }
                : c
            )
          : prev.clients;

        return {
          ...prev,
          sales,
          clients,
          activities: appendActivity(prev, {
            agentId: 'finanzas',
            actionType: 'manual',
            title: isEdit ? `Venta actualizada: ${nextSale.concept}` : `Venta registrada: $${nextSale.amount.toLocaleString('es-ES')} USD`,
            detail: `${nextSale.concept} · ${nextSale.status}`,
          }),
        };
      });
    },
    [appendActivity]
  );

  const deleteSale = useCallback(
    (id: string) => {
      setState((prev) => {
        const target = prev.sales.find((s) => s.id === id);
        if (!target) return prev;
        return {
          ...prev,
          sales: prev.sales.filter((s) => s.id !== id),
          activities: appendActivity(prev, {
            agentId: 'finanzas',
            actionType: 'manual',
            title: `Venta eliminada: ${target.concept}`,
            detail: `$${target.amount} USD`,
          }),
        };
      });
    },
    [appendActivity]
  );

  // Agents
  const toggleAgentStatus = useCallback(
    (agentId: AgentId) => {
      setState((prev) => {
        const target = prev.agents.find((a) => a.id === agentId);
        if (!target) return prev;
        const nextStatus = target.status === 'pausado' ? 'activo' : 'pausado';
        return {
          ...prev,
          agents: prev.agents.map((a) =>
            a.id === agentId ? { ...a, status: nextStatus } : a
          ),
          activities: appendActivity(prev, {
            agentId,
            actionType: 'manual',
            title: `${target.name} ${nextStatus === 'activo' ? 'activado' : 'pausado'}`,
            detail: `Estado actualizado a ${nextStatus}.`,
          }),
        };
      });
    },
    [appendActivity]
  );

  const addAgentTask = useCallback(
    (agentId: AgentId, title: string, mode: 'automatico' | 'aprobacion' = 'automatico') => {
      setState((prev) => {
        const target = prev.agents.find((a) => a.id === agentId);
        const taskId = `task-${Date.now()}`;
        return {
          ...prev,
          agents: prev.agents.map((a) =>
            a.id === agentId
              ? {
                  ...a,
                  tasks: [
                    {
                      id: taskId,
                      title: title.trim(),
                      status: mode === 'automatico' ? 'en_curso' : 'pendiente',
                      mode,
                      createdAt: new Date().toISOString().slice(0, 10),
                    },
                    ...a.tasks,
                  ],
                }
              : a
          ),
          activities: appendActivity(prev, {
            agentId,
            actionType: mode === 'automatico' ? 'automatica' : 'manual',
            title: `Nueva tarea para ${target?.name || agentId}`,
            detail: title.trim(),
          }),
        };
      });
    },
    [appendActivity]
  );

  const setAgentTaskStatus = useCallback(
    (agentId: AgentId, taskId: string, status: AgentTask['status']) => {
      setState((prev) => {
        const agent = prev.agents.find((a) => a.id === agentId);
        const task = agent?.tasks.find((t) => t.id === taskId);
        if (!agent || !task || task.status === status) return prev;
        const becameDone = status === 'completada' && task.status !== 'completada';
        return {
          ...prev,
          agents: prev.agents.map((a) =>
            a.id === agentId
              ? {
                  ...a,
                  completedCount: becameDone ? a.completedCount + 1 : a.completedCount,
                  tasks: a.tasks.map((t) => (t.id === taskId ? { ...t, status } : t)),
                }
              : a
          ),
          activities: appendActivity(prev, {
            agentId,
            actionType: 'manual',
            title: `${agent.name}: ${status}`,
            detail: task.title,
          }),
        };
      });
    },
    [appendActivity]
  );

  const completeAgentTask = useCallback(
    (agentId: AgentId, taskId: string) => {
      setAgentTaskStatus(agentId, taskId, 'completada');
    },
    [setAgentTaskStatus]
  );

  const runAgentDiagnostic = useCallback(
    (agentId: AgentId) => {
      setState((prev) => {
        const agent = prev.agents.find((a) => a.id === agentId);
        if (!agent) return prev;
        const paidTotal = prev.sales
          .filter((s) => s.status === 'pagada')
          .reduce((a, b) => a + b.amount, 0);
        const openOpps = prev.opportunities.filter(
          (o) => o.stage !== 'ganada' && o.stage !== 'perdida'
        ).length;

        const summaries: Record<AgentId, string> = {
          estrategia: `Revisados ${prev.businesses.length} negocios y ${prev.products.length} ofertas. Prioridad: escalar el producto con mayor margen.`,
          marketing: `Analizados ${prev.contentAssets.length} activos creativos. Lista 1 propuesta de retargeting segura sin gasto activo.`,
          ventas: `Detectadas ${openOpps} oportunidades abiertas y ${prev.clients.length} clientes en seguimiento.`,
          contenido: `Preparada idea de guion semanal enfocada en ${prev.products[0]?.name || 'tu producto principal'}.`,
          finanzas: `Ingresos cobrados acumulados: $${paidTotal.toLocaleString('es-ES')} USD. Control de caja verificado.`,
          soporte: `Revisados clientes VIP (${prev.clients.filter((c) => c.status === 'vip').length}) para seguimiento preventivo.`,
          automatizacion: `Respaldo local sincronizado (${prev.activities.length + 1} eventos registrados) y políticas híbridas activas.`,
        };

        return {
          ...prev,
          agents: prev.agents.map((a) =>
            a.id === agentId
              ? {
                  ...a,
                  completedCount: a.completedCount + 1,
                  tasks: [
                    {
                      id: `diag-${Date.now()}`,
                      title: `Diagnóstico rápido: ${summaries[agentId].slice(0, 66)}...`,
                      status: 'completada' as const,
                      mode: 'automatico' as const,
                      createdAt: new Date().toISOString().slice(0, 10),
                    },
                    ...a.tasks,
                  ].slice(0, 12),
                }
              : a
          ),
          activities: appendActivity(prev, {
            agentId,
            actionType: 'automatica',
            title: `Diagnóstico automático ejecutado por ${agent.name}`,
            detail: summaries[agentId],
          }),
        };
      });
    },
    [appendActivity]
  );

  // Approvals Center (with deduplication of identical pending requests)
  const createApprovalRequest = useCallback(
    (item: Omit<ApprovalItem, 'id' | 'status' | 'createdAt'>) => {
      const id = `apr-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      let resolvedId = id;
      setState((prev) => {
        const sig = approvalSignature(item);
        const existing = prev.approvals.find(
          (a) => a.status === 'pendiente' && approvalSignature(a) === sig
        );
        if (existing) {
          resolvedId = existing.id;
          return prev;
        }
        const nextItem: ApprovalItem = {
          ...item,
          id,
          status: 'pendiente',
          createdAt: new Date().toISOString(),
        };
        return {
          ...prev,
          approvals: [nextItem, ...prev.approvals],
          activities: appendActivity(prev, {
            agentId: item.agentId,
            actionType: 'automatica',
            title: `Solicitud en espera de aprobación: ${item.title}`,
            detail:
              item.estimatedCost > 0
                ? `Presupuesto retenido: $${item.estimatedCost} · Riesgo ${item.riskLevel}`
                : `${item.category} · Riesgo ${item.riskLevel}`,
          }),
        };
      });
      return resolvedId;
    },
    [appendActivity]
  );

  const decideApproval = useCallback(
    (id: string, decision: 'aprobada' | 'rechazada', note?: string) => {
      setState((prev) => {
        const target = prev.approvals.find((a) => a.id === id);
        if (!target || target.status !== 'pendiente') return prev;

        const approvals = prev.approvals.map((a) =>
          a.id === id
            ? {
                ...a,
                status: decision,
                decidedAt: new Date().toISOString(),
                decisionNote: note?.trim() || undefined,
              }
            : a
        );

        const agents =
          decision === 'aprobada'
            ? prev.agents.map((ag) =>
                ag.id === target.agentId
                  ? {
                      ...ag,
                      completedCount: ag.completedCount + 1,
                      tasks: [
                        {
                          id: `exec-${Date.now()}`,
                          title: `Ejecutada tras aprobación: ${target.title}`,
                          status: 'completada' as const,
                          mode: 'aprobacion' as const,
                          createdAt: new Date().toISOString().slice(0, 10),
                        },
                        ...ag.tasks,
                      ].slice(0, 12),
                    }
                  : ag
              )
            : prev.agents;

        return {
          ...prev,
          approvals,
          agents,
          activities: appendActivity(prev, {
            agentId: target.agentId,
            actionType: decision,
            title:
              decision === 'aprobada'
                ? `Aprobada y ejecutada: ${target.title}`
                : `Rechazada por ${prev.ownerName}: ${target.title}`,
            detail: note?.trim() || target.summary,
          }),
        };
      });
    },
    [appendActivity]
  );

  const updateHybridPolicy = useCallback(
    (patch: Partial<HybridPolicy>) => {
      setState((prev) => ({
        ...prev,
        hybridPolicy: {
          ...prev.hybridPolicy,
          ...patch,
        },
        activities: appendActivity(prev, {
          agentId: 'automatizacion',
          actionType: 'manual',
          title: 'Política del modelo híbrido actualizada',
          detail: 'Se actualizaron los límites de ejecución automática y autorización previa.',
        }),
      }));
    },
    [appendActivity]
  );

  // Chat messages + automatic action application
  const appendChatExchange = useCallback(
    (
      userText: string,
      assistantPayload: {
        text: string;
        agentId: AgentId;
        source: 'gemini' | 'local';
        fallbackCode?: string;
        fallbackReason?: string;
        autoActions: Array<{ type: string; agentId: AgentId; title: string; detail: string }>;
        pendingApprovals: Array<Omit<ApprovalItem, 'id' | 'status' | 'createdAt'>>;
      }
    ) => {
      setState((prev) => {
        const now = new Date().toISOString();
        const userMsg: ChatMessage = {
          id: `msg-u-${Date.now()}`,
          role: 'user',
          text: userText,
          createdAt: now,
        };

        const actionRefs: ChatActionRef[] = [];
        let nextAgents = [...prev.agents];
        let nextApprovals = [...prev.approvals];
        let nextActivities = [...prev.activities];

        for (const act of assistantPayload.autoActions) {
          actionRefs.push({
            kind: 'auto',
            title: act.title,
            detail: act.detail,
          });
          nextAgents = nextAgents.map((ag) =>
            ag.id === act.agentId
              ? {
                  ...ag,
                  completedCount: ag.completedCount + 1,
                  tasks: [
                    {
                      id: `t-auto-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                      title: act.title,
                      status: 'completada' as const,
                      mode: 'automatico' as const,
                      createdAt: now.slice(0, 10),
                    },
                    ...ag.tasks,
                  ].slice(0, 12),
                }
              : ag
          );
          nextActivities = [
            {
              id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              timestamp: now,
              agentId: act.agentId,
              actionType: 'automatica' as const,
              title: act.title,
              detail: act.detail,
            },
            ...nextActivities,
          ];
        }

        for (const req of assistantPayload.pendingApprovals) {
          const sig = approvalSignature(req);
          const duplicate = nextApprovals.find(
            (a) => a.status === 'pendiente' && approvalSignature(a) === sig
          );
          if (duplicate) {
            actionRefs.push({
              kind: 'approval',
              title: duplicate.title,
              detail: duplicate.summary,
              approvalId: duplicate.id,
            });
            continue;
          }
          const aprId = `apr-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
          const item: ApprovalItem = {
            ...req,
            id: aprId,
            status: 'pendiente',
            createdAt: now,
          };
          nextApprovals = [item, ...nextApprovals];
          actionRefs.push({
            kind: 'approval',
            title: req.title,
            detail: req.summary,
            approvalId: aprId,
          });
          nextActivities = [
            {
              id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              timestamp: now,
              agentId: req.agentId,
              actionType: 'automatica' as const,
              title: `Solicitud enviada a Aprobaciones: ${req.title}`,
              detail: req.summary,
            },
            ...nextActivities,
          ];
        }

        const assistantMsg: ChatMessage = {
          id: `msg-a-${Date.now() + 1}`,
          role: 'assistant',
          text: assistantPayload.text,
          agentId: assistantPayload.agentId,
          source: assistantPayload.source,
          fallbackCode: assistantPayload.fallbackCode,
          fallbackReason: assistantPayload.fallbackReason,
          actions: actionRefs,
          createdAt: new Date(Date.now() + 5).toISOString(),
        };

        return {
          ...prev,
          agents: nextAgents,
          approvals: nextApprovals,
          activities: nextActivities.slice(0, 120),
          chatMessages: [...prev.chatMessages, userMsg, assistantMsg].slice(-60),
        };
      });
    },
    []
  );

  const clearChat = useCallback((resetText?: string) => {
    setState((prev) => ({
      ...prev,
      chatMessages: [
        {
          id: `msg-reset-${Date.now()}`,
          role: 'assistant',
          agentId: 'business',
          source: 'local',
          text:
            resetText ||
            'Conversación reiniciada. Tus negocios, clientes, agentes y aprobaciones siguen intactos.',
          createdAt: new Date().toISOString(),
        },
      ],
    }));
  }, []);

  // Export / Import / Reset
  const exportWorkspaceJson = useCallback(() => {
    const blob = new Blob([JSON.stringify(state, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `business-ai-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, [state]);

  const importWorkspaceJson = useCallback(
    (rawJson: string): { ok: true } | { ok: false; code: ImportValidationErrorCode } => {
      const result = validateAndSanitizeWorkspaceImport(rawJson, createDemoWorkspace());
      if (!result.ok) {
        return result;
      }
      const ws = result.workspace;
      setState({
        ...ws,
        activities: [
          {
            id: `act-imp-${Date.now()}`,
            timestamp: new Date().toISOString(),
            agentId: 'automatizacion' as const,
            actionType: 'manual' as const,
            title: 'JSON backup imported',
            detail: `${ws.businesses.length} / ${ws.products.length} / ${ws.clients.length}`,
          },
          ...ws.activities,
        ].slice(0, 120),
      });
      return { ok: true };
    },
    []
  );

  const updateGrowth = useCallback((updater: (prev: GrowthData) => GrowthData) => {
    setState((prev) => {
      const current = prev.growth || createDefaultGrowthData();
      const next = updater(current);
      return {
        ...prev,
        isDemoData: false,
        growth: {
          ...next,
          isUserEdited: true,
        },
      };
    });
  }, []);

  const updateTimezone = useCallback((tz: string) => {
    setState((prev) => ({
      ...prev,
      timezone: tz,
    }));
  }, []);

  const resetToDemo = useCallback(() => {
    setState(createDemoWorkspace());
  }, []);

  const clearAllData = useCallback(() => {
    setState(createEmptyWorkspace());
  }, []);

  return {
    state,
    saveBusiness,
    deleteBusiness,
    saveProduct,
    deleteProduct,
    addContentAsset,
    updateContentAsset,
    deleteContentAsset,
    saveClient,
    deleteClient,
    saveOpportunity,
    advanceOpportunityStage,
    convertOpportunityToSale,
    deleteOpportunity,
    saveSale,
    deleteSale,
    toggleAgentStatus,
    addAgentTask,
    setAgentTaskStatus,
    completeAgentTask,
    runAgentDiagnostic,
    createApprovalRequest,
    decideApproval,
    updateHybridPolicy,
    appendChatExchange,
    clearChat,
    updateGrowth,
    updateTimezone,
    exportWorkspaceJson,
    importWorkspaceJson,
    resetToDemo,
    clearAllData,
  };
}
