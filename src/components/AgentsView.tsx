import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Circle,
  Clock,
  MessageSquare,
  Pause,
  Play,
  Plus,
  Zap,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import type { AgentId, AgentTask, SpecialistAgent } from '../types';

interface AgentsViewProps {
  agents: SpecialistAgent[];
  onToggleStatus: (id: AgentId) => void;
  onAddTask: (id: AgentId, title: string, mode: 'automatico' | 'aprobacion') => void;
  onSetTaskStatus: (agentId: AgentId, taskId: string, status: AgentTask['status']) => void;
  onRunDiagnostic: (id: AgentId) => void;
  onOpenChatWithAgent: (id: AgentId) => void;
}

const ACCENT_RING: Record<SpecialistAgent['accent'], string> = {
  cyan: 'text-cyan-300 border-cyan-400/30 bg-cyan-500/10',
  violet: 'text-violet-300 border-violet-400/30 bg-violet-500/10',
  magenta: 'text-fuchsia-300 border-fuchsia-400/30 bg-fuchsia-500/10',
  emerald: 'text-emerald-300 border-emerald-400/30 bg-emerald-500/10',
  amber: 'text-amber-300 border-amber-400/30 bg-amber-500/10',
  sky: 'text-sky-300 border-sky-400/30 bg-sky-500/10',
  indigo: 'text-indigo-300 border-indigo-400/30 bg-indigo-500/10',
};

const STATUS_META: Record<
  AgentTask['status'],
  { color: string; icon: React.FC<{ className?: string }>; labelKey: string }
> = {
  pendiente: { color: 'text-slate-300', icon: Circle, labelKey: 'agents.taskStatus.pendiente' },
  en_curso: { color: 'text-cyan-300', icon: Clock, labelKey: 'agents.taskStatus.en_curso' },
  completada: {
    color: 'text-emerald-300',
    icon: CheckCircle2,
    labelKey: 'agents.taskStatus.completada',
  },
  bloqueada: { color: 'text-amber-300', icon: AlertCircle, labelKey: 'agents.taskStatus.bloqueada' },
};

export const AgentsView: React.FC<AgentsViewProps> = ({
  agents,
  onToggleStatus,
  onAddTask,
  onSetTaskStatus,
  onRunDiagnostic,
  onOpenChatWithAgent,
}) => {
  const { t } = useI18n();
  const [filter, setFilter] = useState<'todos' | 'activo' | 'pausado'>('todos');
  const [addingFor, setAddingFor] = useState<AgentId | null>(null);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskMode, setNewTaskMode] = useState<'automatico' | 'aprobacion'>('automatico');

  const visibleAgents = agents.filter((a) =>
    filter === 'todos' ? true : a.status === filter
  );

  const handleCreateTask = (e: React.FormEvent, agentId: AgentId) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    onAddTask(agentId, newTaskTitle, newTaskMode);
    setNewTaskTitle('');
    setNewTaskMode('automatico');
    setAddingFor(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-display font-semibold text-white">
            {t('agents.title')}
          </h1>
          <p className="mt-1 text-sm text-slate-400">{t('agents.subtitle')}</p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-900/80 border border-slate-800 self-start">
          {(['todos', 'activo', 'pausado'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                filter === tab
                  ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/35'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {tab === 'todos'
                ? t('agents.filterAll', { count: agents.length })
                : tab === 'activo'
                  ? t('agents.filterActive', { count: agents.filter((a) => a.status === 'activo').length })
                  : t('agents.filterPaused', { count: agents.filter((a) => a.status === 'pausado').length })}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {visibleAgents.map((agent) => {
          const dept = t(`agent.${agent.id}.dept`);
          return (
            <article
              key={agent.id}
              className="business-card-3d rounded-2xl p-5 flex flex-col justify-between gap-5"
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-slate-400">
                      {dept} ·{' '}
                      <span
                        className={
                          agent.status === 'activo' ? 'text-emerald-300' : 'text-amber-300'
                        }
                      >
                        {agent.status === 'activo' ? t('common.active') : t('common.paused')}
                      </span>
                    </p>
                    <h2 className="mt-1 text-lg font-display font-semibold text-white">
                      {agent.name}
                    </h2>
                    <p className="text-xs text-slate-300">{t(`agent.${agent.id}.role`)}</p>
                  </div>

                  <div
                    className={`w-10 h-10 rounded-xl border flex items-center justify-center font-display font-bold text-sm shrink-0 ${ACCENT_RING[agent.accent]}`}
                  >
                    {dept.slice(0, 2).toUpperCase()}
                  </div>
                </div>

                <p className="text-xs text-slate-400 leading-relaxed">
                  {t(`agent.${agent.id}.desc`)}
                </p>

                <div className="flex items-center justify-between text-xs text-slate-400 pt-2 border-t border-slate-800/80">
                  <span>{t(`agent.${agent.id}.auto`)}</span>
                  <span className="font-mono tabular-nums text-cyan-300 font-medium">
                    {t('agents.tasksDone', { count: agent.completedCount })}
                  </span>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-300">
                      {t('agents.taskQueue', { count: agent.tasks.length })}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setAddingFor(addingFor === agent.id ? null : agent.id)
                      }
                      className="text-xs text-cyan-300 hover:text-cyan-200 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{t('agents.assign')}</span>
                    </button>
                  </div>

                  {addingFor === agent.id && (
                    <form
                      onSubmit={(e) => handleCreateTask(e, agent.id)}
                      className="space-y-2 pt-1 pb-2"
                    >
                      <input
                        type="text"
                        value={newTaskTitle}
                        onChange={(e) => setNewTaskTitle(e.target.value)}
                        placeholder={t('agents.taskPlaceholder')}
                        className="w-full min-h-[38px] rounded-lg bg-slate-950/90 border border-slate-700 px-3 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                      />
                      <div className="flex items-center gap-2">
                        <select
                          value={newTaskMode}
                          onChange={(e) =>
                            setNewTaskMode(e.target.value as 'automatico' | 'aprobacion')
                          }
                          className="flex-1 min-h-[34px] rounded-lg bg-slate-950/90 border border-slate-700 px-2 text-xs text-slate-200"
                        >
                          <option value="automatico">{t('agents.modeAuto')}</option>
                          <option value="aprobacion">{t('agents.modeApproval')}</option>
                        </select>
                        <button
                          type="submit"
                          className="min-h-[34px] px-3 rounded-lg bg-cyan-500/25 border border-cyan-400/40 text-xs font-semibold text-cyan-100 cursor-pointer"
                        >
                          {t('common.save')}
                        </button>
                      </div>
                    </form>
                  )}

                  {agent.tasks.length === 0 ? (
                    <p className="text-xs text-slate-500 italic">{t('agents.noTasks')}</p>
                  ) : (
                    <ul className="space-y-2">
                      {agent.tasks.slice(0, 4).map((task) => {
                        const meta = STATUS_META[task.status] || STATUS_META.pendiente;
                        const Icon = meta.icon;
                        return (
                          <li
                            key={task.id}
                            className="flex items-start justify-between gap-2 text-xs"
                          >
                            <div className="flex items-start gap-2 min-w-0 flex-1">
                              <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${meta.color}`} />
                              <span
                                className={`leading-snug break-words ${
                                  task.status === 'completada'
                                    ? 'text-slate-400 line-through'
                                    : task.status === 'bloqueada'
                                      ? 'text-amber-200'
                                      : 'text-slate-100'
                                }`}
                              >
                                {task.title}
                              </span>
                            </div>
                            <select
                              aria-label={t('agents.taskStatusAria')}
                              value={task.status}
                              onChange={(e) =>
                                onSetTaskStatus(
                                  agent.id,
                                  task.id,
                                  e.target.value as AgentTask['status']
                                )
                              }
                              className={`shrink-0 rounded-md bg-slate-950/90 border border-slate-700/80 px-1.5 py-0.5 text-[10px] font-medium focus:outline-none focus:border-cyan-400 cursor-pointer ${meta.color}`}
                            >
                              <option value="pendiente">{t('agents.taskStatus.pendiente')}</option>
                              <option value="en_curso">{t('agents.taskStatus.en_curso')}</option>
                              <option value="completada">{t('agents.taskStatus.completada')}</option>
                              <option value="bloqueada">{t('agents.taskStatus.bloqueada')}</option>
                            </select>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-800/80">
                <button
                  type="button"
                  disabled={agent.status === 'pausado'}
                  onClick={() => onRunDiagnostic(agent.id)}
                  className="flex-1 min-h-[38px] px-3 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/35 text-xs font-semibold text-cyan-100 inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-40 whitespace-nowrap cursor-pointer"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>{t('agents.diagnostic')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenChatWithAgent(agent.id)}
                  className="min-h-[38px] px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-slate-200 inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>{t('agents.command')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onToggleStatus(agent.id)}
                  aria-label={
                    agent.status === 'activo'
                      ? t('agents.pauseAria', { name: agent.name })
                      : t('agents.activateAria', { name: agent.name })
                  }
                  className="min-h-[38px] min-w-[38px] rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 hover:text-white inline-flex items-center justify-center transition-colors cursor-pointer"
                >
                  {agent.status === 'activo' ? (
                    <Pause className="w-3.5 h-3.5" />
                  ) : (
                    <Play className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
