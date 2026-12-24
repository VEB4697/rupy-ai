import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Lightbulb,
  MessageSquare,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  ChatMessage,
  ProposedWriteToolAction,
  SavedIdea,
  WorkspaceState,
} from '../types/domain';
import {
  computeComponentStock,
  validateProposedIdea,
  type RawProposedIdea,
} from '../core/inventory';
import { generateId, formatPaise } from '../core/money';

interface AssistantViewProps {
  state: WorkspaceState;
  onSaveIdea: (idea: SavedIdea) => void;
  onConvertIdeaToProject: (idea: SavedIdea) => void;
  onApproveAction: (action: ProposedWriteToolAction) => void;
}

export function AssistantView({
  state,
  onSaveIdea,
  onConvertIdeaToProject,
  onApproveAction,
}: AssistantViewProps) {
  const [mode, setMode] = useState<'ideas' | 'chat'>('ideas');

  // Idea assistant state
  const [interest, setInterest] = useState('');
  const [ideaLoading, setIdeaLoading] = useState(false);
  const [ideaError, setIdeaError] = useState('');
  const [validationNotice, setValidationNotice] = useState('');

  // Own idea form
  const [ownTitle, setOwnTitle] = useState('');
  const [ownPitch, setOwnPitch] = useState('');

  // Chat state
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'msg-welcome',
      role: 'assistant',
      text: 'I can inspect your free parts, active projects, and remaining budgets. Whenever you want me to add a component, create a project, log progress, or set a reminder, I will show a preview card for your approval first.',
      createdAt: new Date().toISOString(),
    },
  ]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState('');

  const freeParts = useMemo(
    () =>
      state.components
        .map((c) => {
          const stock = computeComponentStock(c, state.allocations);
          return {
            id: c.id,
            name: c.name,
            category: c.category,
            specs: c.specs,
            freeQty: stock.free,
          };
        })
        .filter((p) => p.freeQty > 0),
    [state.components, state.allocations]
  );

  const requestValidatedIdea = async () => {
    if (freeParts.length === 0) {
      setIdeaError('Add at least one free component to your inventory first.');
      return;
    }
    setIdeaLoading(true);
    setIdeaError('');
    setValidationNotice('');

    let correctionNote = '';
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const res = await fetch('/api/ai/ideas', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ freeParts, interest, correctionNote }),
        });
        const data = await res.json();
        if (!res.ok) {
          setIdeaError(data.error ?? 'Failed to generate idea.');
          setIdeaLoading(false);
          return;
        }

        const validation = validateProposedIdea(
          data.idea as RawProposedIdea,
          state.components,
          state.allocations
        );
        if (validation.valid && validation.idea) {
          onSaveIdea(validation.idea);
          setValidationNotice(
            `Validated against live inventory (${validation.idea.partsUsed.length} owned part(s) confirmed free).`
          );
          setIdeaLoading(false);
          return;
        }
        correctionNote = validation.errors.join(' ');
      } catch {
        setIdeaError('Could not reach the server AI endpoint. You can still save your own idea below.');
        setIdeaLoading(false);
        return;
      }
    }

    setIdeaError(
      `Rejected proposed idea after validation check: ${correctionNote}`
    );
    setIdeaLoading(false);
  };

  const handleSaveOwnIdea = (e: FormEvent) => {
    e.preventDefault();
    if (!ownTitle.trim()) return;
    onSaveIdea({
      id: generateId('idea'),
      title: ownTitle.trim(),
      pitch: ownPitch.trim() || 'Maker-authored build idea.',
      source: 'user',
      partsUsed: [],
      partsMissing: [],
      difficulty: 'Intermediate',
      estimatedHours: 6,
      skills: [],
      firstSteps: ['List required free parts and verify power budget.'],
      safetyNotes: [],
      createdAt: new Date().toISOString(),
    });
    setOwnTitle('');
    setOwnPitch('');
  };

  const handleChatSend = async (e: FormEvent) => {
    e.preventDefault();
    const text = chatInput.trim();
    if (!text || chatLoading) return;

    const userMsg: ChatMessage = {
      id: generateId('msg'),
      role: 'user',
      text,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setChatInput('');
    setChatLoading(true);
    setChatError('');

    const context = {
      freeParts: freeParts.slice(0, 30),
      projects: state.projects.map((p) => ({
        id: p.id,
        title: p.title,
        status: p.status,
      })),
      monthlyAllowance: formatPaise(
        state.settings.defaultMonthlyAllowancePaise,
        state.settings.currency
      ),
      activeReminders: state.reminders
        .filter((r) => r.enabled)
        .map((r) => ({ title: r.title, dueAt: r.dueAt })),
    };

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          context,
          history: messages.slice(-6).map((m) => ({ role: m.role, text: m.text })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setChatError(data.error ?? 'Assistant request failed.');
        setChatLoading(false);
        return;
      }

      const rawActions = Array.isArray(data.proposedActions)
        ? data.proposedActions
        : [];
      const parsedActions: ProposedWriteToolAction[] = rawActions
        .map((a: Record<string, unknown>) => {
          let payload: Record<string, unknown> = {};
          try {
            if (typeof a.payloadJson === 'string') {
              payload = JSON.parse(a.payloadJson);
            }
          } catch {
            payload = {};
          }
          return {
            id: generateId('act'),
            toolName: a.toolName as ProposedWriteToolAction['toolName'],
            title: String(a.title ?? 'Proposed change'),
            summary: String(a.summary ?? ''),
            payload,
            status: 'pending' as const,
          };
        });

      const assistantMsg: ChatMessage = {
        id: generateId('msg'),
        role: 'assistant',
        text: String(data.reply ?? ''),
        createdAt: new Date().toISOString(),
        readToolsUsed: ['search_inventory', 'get_project'],
        proposedActions: parsedActions,
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch {
      setChatError('Unable to reach the server AI endpoint.');
    } finally {
      setChatLoading(false);
    }
  };

  const resolveProposal = (
    msgId: string,
    action: ProposedWriteToolAction,
    decision: 'approved' | 'rejected'
  ) => {
    if (decision === 'approved') {
      onApproveAction(action);
    }
    setMessages((prev) =>
      prev.map((m) =>
        m.id !== msgId
          ? m
          : {
              ...m,
              proposedActions: m.proposedActions?.map((a) =>
                a.id === action.id ? { ...a, status: decision } : a
              ),
            }
      )
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1c1d1f] dark:text-white">
            Assistant
          </h1>
          <p className="mt-1 text-xs text-[#55575c] dark:text-[#a0a3ab]">
            The AI proposes; you confirm. Every owned part suggestion is verified against your usable stock.
          </p>
        </div>

        <div className="flex items-center gap-0.5 rounded-lg border border-[#dfddd5] bg-[#eae7df]/70 p-0.5 dark:border-[#2a2e38] dark:bg-[#171a20]">
          <button
            type="button"
            onClick={() => setMode('ideas')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${
              mode === 'ideas'
                ? 'bg-white text-[#1c1d1f] shadow-xs dark:bg-[#252931] dark:text-white'
                : 'text-[#55575c] hover:text-[#1c1d1f] dark:text-[#8d919a] dark:hover:text-white'
            }`}
          >
            <Lightbulb className="h-3.5 w-3.5" />
            <span>Idea assistant</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('chat')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${
              mode === 'chat'
                ? 'bg-white text-[#1c1d1f] shadow-xs dark:bg-[#252931] dark:text-white'
                : 'text-[#55575c] hover:text-[#1c1d1f] dark:text-[#8d919a] dark:hover:text-white'
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            <span>Workbench chat</span>
          </button>
        </div>
      </div>

      {mode === 'ideas' ? (
        <div className="space-y-5">
          <div className="grid gap-4 lg:grid-cols-12">
            <section className="rounded-xl border border-[#dfddd5] bg-white p-5 lg:col-span-7 dark:border-[#2a2e38] dark:bg-[#1a1d23]">
              <h2 className="text-base font-semibold text-[#1c1d1f] dark:text-white">
                Suggest a build from {freeParts.length} usable part type(s)
              </h2>
              <p className="mt-1 text-xs text-[#55575c] dark:text-[#a0a3ab]">
                Proposals are checked in plain code so invented owned parts are rejected automatically.
              </p>

              <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
                <input
                  type="text"
                  value={interest}
                  onChange={(e) => setInterest(e.target.value)}
                  placeholder="Optional focus (e.g. desk monitor, balcony garden, robotics)..."
                  aria-label="Project interest or focus"
                  className="flex-1 rounded-lg border border-[#d6d3c9] bg-white px-3.5 py-2 text-sm text-[#1c1d1f] focus:border-[#a34923] focus:outline-none dark:border-[#2d323c] dark:bg-[#121417] dark:text-white"
                />
                <button
                  type="button"
                  disabled={ideaLoading}
                  onClick={requestValidatedIdea}
                  className="rupy-btn-primary inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 disabled:opacity-60"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{ideaLoading ? 'Checking...' : 'Suggest idea'}</span>
                </button>
              </div>

              {validationNotice && (
                <p className="mt-3 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  {validationNotice}
                </p>
              )}
              {ideaError && (
                <p className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
                  {ideaError}
                </p>
              )}
            </section>

            <section className="rounded-xl border border-[#dfddd5] bg-white p-5 lg:col-span-5 dark:border-[#2a2e38] dark:bg-[#1a1d23]">
              <h2 className="text-base font-semibold text-[#1c1d1f] dark:text-white">
                Do you have your own idea?
              </h2>
              <form onSubmit={handleSaveOwnIdea} className="mt-3 space-y-2.5">
                <input
                  type="text"
                  required
                  value={ownTitle}
                  onChange={(e) => setOwnTitle(e.target.value)}
                  placeholder="Idea title..."
                  aria-label="Your own idea title"
                  className="w-full rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 text-sm text-[#1c1d1f] focus:border-[#a34923] focus:outline-none dark:border-[#2d323c] dark:bg-[#121417] dark:text-white"
                />
                <textarea
                  rows={2}
                  value={ownPitch}
                  onChange={(e) => setOwnPitch(e.target.value)}
                  placeholder="Short description of what you want to build..."
                  aria-label="Your own idea description"
                  className="w-full rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 text-sm text-[#1c1d1f] focus:border-[#a34923] focus:outline-none dark:border-[#2d323c] dark:bg-[#121417] dark:text-white"
                />
                <button
                  type="submit"
                  className="w-full rounded-lg border border-[#d6d3c9] py-2 text-xs font-semibold text-[#1c1d1f] hover:bg-[#f0eee8] dark:border-[#2d323c] dark:text-[#e4e6eb] dark:hover:bg-[#252931]"
                >
                  Save my idea
                </button>
              </form>
            </section>
          </div>

          <section className="space-y-3">
            <h2 className="text-base font-semibold text-[#1c1d1f] dark:text-white">
              Saved ideas ({state.savedIdeas.length})
            </h2>
            <div className="grid gap-4 lg:grid-cols-2">
              {state.savedIdeas.map((idea) => (
                <article
                  key={idea.id}
                  className="flex flex-col justify-between rounded-xl border border-[#dfddd5] bg-white p-5 dark:border-[#2a2e38] dark:bg-[#1a1d23]"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#6c6e75] dark:text-[#8d919a]">
                      <span className="font-medium text-[#a34923] dark:text-[#e08a5a]">
                        {idea.source === 'ai' ? 'Verified proposal' : 'Your idea'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{idea.difficulty}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">~{idea.estimatedHours} hrs</span>
                    </div>
                    <h3 className="mt-2 text-base font-semibold text-[#1c1d1f] dark:text-white">
                      {idea.title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-[#55575c] dark:text-[#a0a3ab]">
                      {idea.pitch}
                    </p>

                    {idea.partsUsed.length > 0 && (
                      <div className="mt-3.5">
                        <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#6c6e75] dark:text-[#8d919a]">
                          Owned usable parts
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-[#3b3d42] dark:text-[#d0d2d7]">
                          {idea.partsUsed.map((p) => `${p.name} (×${p.qty})`).join(' · ')}
                        </p>
                      </div>
                    )}

                    {idea.partsMissing.length > 0 && (
                      <div className="mt-3">
                        <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#6c6e75] dark:text-[#8d919a]">
                          Missing parts to buy
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-[#3b3d42] dark:text-[#d0d2d7]">
                          {idea.partsMissing
                            .map(
                              (m) =>
                                `${m.name} (×${m.qty}${
                                  m.estimatedPaise
                                    ? `, ~${formatPaise(m.estimatedPaise, state.settings.currency)}`
                                    : ''
                                })`
                            )
                            .join(' · ')}
                        </p>
                      </div>
                    )}

                    {idea.firstSteps.length > 0 && (
                      <ol className="mt-3.5 list-decimal space-y-1 pl-4 text-xs text-[#55575c] dark:text-[#a0a3ab]">
                        {idea.firstSteps.map((s, idx) => (
                          <li key={idx}>{s}</li>
                        ))}
                      </ol>
                    )}

                    {idea.safetyNotes.length > 0 && (
                      <div className="mt-3.5 space-y-1.5 rounded-lg border border-amber-300/70 bg-amber-50/70 p-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
                        {idea.safetyNotes.map((note, idx) => (
                          <div key={idx} className="flex items-start gap-2">
                            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                            <span>{note}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="mt-4 flex justify-end border-t border-[#eceae2] pt-3.5 dark:border-[#252931]">
                    <button
                      type="button"
                      onClick={() => onConvertIdeaToProject(idea)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#d6d3c9] px-3.5 py-1.5 text-xs font-semibold text-[#1c1d1f] hover:border-[#a34923] hover:text-[#a34923] dark:border-[#2d323c] dark:text-[#e4e6eb] dark:hover:border-[#e08a5a] dark:hover:text-[#e08a5a]"
                    >
                      <span>Create project from idea</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>
        </div>
      ) : (
        <section className="flex flex-col rounded-xl border border-[#dfddd5] bg-white dark:border-[#2a2e38] dark:bg-[#1a1d23]">
          <div className="max-h-[520px] flex-1 space-y-3.5 overflow-y-auto p-5">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.role === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-2xl rounded-xl px-4 py-2.5 text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-[#1c1d1f] text-white dark:bg-[#e8e6e0] dark:text-[#121417]'
                      : 'border border-[#eceae2] bg-[#faf9f6] text-[#2d2f34] dark:border-[#252931] dark:bg-[#121417] dark:text-[#d7d9de]'
                  }`}
                >
                  <p className="whitespace-pre-wrap">{msg.text}</p>
                  {msg.readToolsUsed && msg.readToolsUsed.length > 0 && (
                    <p className="mt-1.5 font-mono text-[10px] text-[#6c6e75] dark:text-[#8d919a]">
                      Read context: {msg.readToolsUsed.join(', ')}
                    </p>
                  )}
                </div>

                {msg.proposedActions && msg.proposedActions.length > 0 && (
                  <div className="mt-2 w-full max-w-xl space-y-2">
                    {msg.proposedActions.map((act) => (
                      <div
                        key={act.id}
                        className="rounded-xl border border-[#a34923]/35 bg-[#a34923]/5 p-4 dark:border-[#e08a5a]/40 dark:bg-[#c25e32]/10"
                      >
                        <p className="font-mono text-[11px] font-medium text-[#a34923] dark:text-[#e08a5a]">
                          Approval required · {act.toolName}
                        </p>
                        <p className="mt-1 text-sm font-semibold text-[#1c1d1f] dark:text-white">
                          {act.title}
                        </p>
                        <p className="mt-0.5 text-xs text-[#55575c] dark:text-[#a0a3ab]">
                          {act.summary}
                        </p>
                        <div className="mt-3 flex items-center gap-2">
                          {act.status === 'pending' ? (
                            <>
                              <button
                                type="button"
                                onClick={() => resolveProposal(msg.id, act, 'approved')}
                                className="rupy-btn-primary inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold"
                              >
                                <Check className="h-3.5 w-3.5" />
                                <span>Approve</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => resolveProposal(msg.id, act, 'rejected')}
                                className="inline-flex items-center gap-1 rounded-lg border border-[#d6d3c9] bg-white px-3 py-1.5 text-xs font-medium text-[#3b3d42] hover:bg-[#f0eee8] dark:border-[#2d323c] dark:bg-[#1a1d23] dark:text-[#d0d2d7]"
                              >
                                <X className="h-3.5 w-3.5" />
                                <span>Reject</span>
                              </button>
                            </>
                          ) : (
                            <span className="font-mono text-xs font-medium capitalize text-[#55575c] dark:text-[#a0a3ab]">
                              {act.status}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {chatLoading && (
              <p className="font-mono text-xs text-[#6c6e75] dark:text-[#8d919a]">Thinking...</p>
            )}
            {chatError && (
              <p className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
                {chatError}
              </p>
            )}
          </div>

          <form
            onSubmit={handleChatSend}
            className="flex items-center gap-2 border-t border-[#eceae2] p-3.5 dark:border-[#252931]"
          >
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder='Ask about your parts, or try "Add a reminder to check LiPo voltage next Friday"...'
              aria-label="Chat message"
              className="flex-1 rounded-lg border border-[#d6d3c9] bg-white px-3.5 py-2 text-sm text-[#1c1d1f] focus:border-[#a34923] focus:outline-none dark:border-[#2d323c] dark:bg-[#121417] dark:text-white"
            />
            <button
              type="submit"
              disabled={chatLoading}
              aria-label="Send message"
              className="rupy-btn-primary inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-60"
            >
              <Send className="h-3.5 w-3.5" />
              <span>Send</span>
            </button>
          </form>
        </section>
      )}
    </div>
  );
}
