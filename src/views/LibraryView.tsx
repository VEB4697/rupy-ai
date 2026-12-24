import { useMemo, useState, type FormEvent } from 'react';
import { FileText, Plus, Search, Sparkles, Trash2 } from 'lucide-react';
import type { DocumentItem, WorkspaceState } from '../types/domain';
import { buildAllChunks, hybridSearchChunks } from '../core/rag';
import { formatRelativeDate } from '../core/money';
import { Modal } from '../components/Modal';

interface LibraryViewProps {
  state: WorkspaceState;
  onAddDocument: (doc: Omit<DocumentItem, 'id' | 'updatedAt'>) => void;
  onDeleteDocument: (id: string) => void;
}

export function LibraryView({
  state,
  onAddDocument,
  onDeleteDocument,
}: LibraryViewProps) {
  const [question, setQuestion] = useState('');
  const [activeQuery, setActiveQuery] = useState('');
  const [aiAnswer, setAiAnswer] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [selectedDocId, setSelectedDocId] = useState<string>(
    state.documents[0]?.id ?? ''
  );

  const [addOpen, setAddOpen] = useState(false);
  const [docTitle, setDocTitle] = useState('');
  const [docSource, setDocSource] = useState('');
  const [docType, setDocType] = useState<DocumentItem['type']>('note');
  const [docContent, setDocContent] = useState('');

  const allChunks = useMemo(
    () => buildAllChunks(state.documents),
    [state.documents]
  );

  const hits = useMemo(() => {
    if (!activeQuery.trim()) return [];
    return hybridSearchChunks(activeQuery, allChunks, 5);
  }, [activeQuery, allChunks]);

  const selectedDoc =
    state.documents.find((d) => d.id === selectedDocId) ?? state.documents[0];

  const handleSearch = async (e: FormEvent, synthesize = false) => {
    e.preventDefault();
    const q = question.trim();
    if (!q) return;
    setActiveQuery(q);
    setAiAnswer('');
    setAiError('');

    const matched = hybridSearchChunks(q, allChunks, 5);
    if (!synthesize) return;

    if (matched.length === 0) {
      setAiAnswer('Not found in your indexed library documents.');
      return;
    }

    setAiLoading(true);
    try {
      const res = await fetch('/api/ai/rag-answer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: q,
          chunks: matched.map((h) => ({
            source: h.chunk.source,
            section: h.chunk.section,
            text: h.chunk.text,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAiError(data.error ?? 'Could not generate cited answer.');
      } else {
        setAiAnswer(data.answer ?? '');
      }
    } catch {
      setAiError('Could not reach server AI endpoint. Relevant source sections are shown below.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleAddDoc = (e: FormEvent) => {
    e.preventDefault();
    if (!docTitle.trim() || !docContent.trim()) return;
    onAddDocument({
      title: docTitle.trim(),
      source: docSource.trim() || `notes/${docTitle.trim().toLowerCase().replace(/\s+/g, '-')}.md`,
      type: docType,
      content: docContent.trim(),
    });
    setDocTitle('');
    setDocSource('');
    setDocContent('');
    setAddOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1c1d1f] dark:text-white">
            Library
          </h1>
          <p className="mt-1 font-mono text-xs text-[#55575c] tabular-nums dark:text-[#a0a3ab]">
            {state.documents.length} document(s) · {allChunks.length} heading chunks · Search with sources
          </p>
        </div>

        <button
          type="button"
          onClick={() => setAddOpen(true)}
          className="rupy-btn-primary inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Add document</span>
        </button>
      </div>

      {/* Hybrid Search & Cited Q&A */}
      <section className="rounded-xl border border-[#dfddd5] bg-white p-5 dark:border-[#2a2e38] dark:bg-[#1a1d23]">
        <form onSubmit={(e) => handleSearch(e, true)} className="flex flex-col gap-2.5 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#787a82]" />
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask about wiring pins, LiPo storage voltage, or README notes..."
              aria-label="Search datasheets and notes"
              className="w-full rounded-lg border border-[#d6d3c9] bg-white py-2 pl-10 pr-4 text-sm text-[#1c1d1f] focus:border-[#a34923] focus:outline-none dark:border-[#2d323c] dark:bg-[#121417] dark:text-white"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={(e) => handleSearch(e, false)}
              className="rounded-lg border border-[#d6d3c9] px-3.5 py-2 text-xs font-medium text-[#3b3d42] hover:bg-[#f0eee8] whitespace-nowrap shrink-0 dark:border-[#2d323c] dark:text-[#d0d2d7] dark:hover:bg-[#252931]"
            >
              Search chunks
            </button>
            <button
              type="submit"
              disabled={aiLoading}
              className="rupy-btn-primary inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{aiLoading ? 'Answering...' : 'Ask with sources'}</span>
            </button>
          </div>
        </form>

        {aiAnswer && (
          <div className="mt-4 rounded-lg border border-[#eceae2] bg-[#faf9f6] p-4 text-xs leading-relaxed text-[#2d2f34] dark:border-[#252931] dark:bg-[#121417] dark:text-[#d7d9de]">
            {aiAnswer}
          </div>
        )}
        {aiError && (
          <p className="mt-3 text-xs text-red-600 dark:text-red-400">{aiError}</p>
        )}

        {activeQuery && (
          <div className="mt-4 border-t border-[#eceae2] pt-4 dark:border-[#252931]">
            <p className="font-mono text-[11px] text-[#6c6e75] dark:text-[#8d919a]">
              {hits.length > 0
                ? `${hits.length} cited excerpt(s) matched "${activeQuery}"`
                : `Not found: no indexed sections matched "${activeQuery}".`}
            </p>
            <ul className="mt-2.5 space-y-2.5">
              {hits.map((hit) => (
                <li
                  key={hit.chunk.id}
                  className="rounded-lg border border-[#eceae2] bg-[#faf9f6]/60 p-3.5 dark:border-[#252931] dark:bg-[#121417]/70"
                >
                  <p className="font-mono text-[11px] font-medium text-[#a34923] dark:text-[#e08a5a]">
                    {hit.chunk.source} · {hit.chunk.section}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#3b3d42] dark:text-[#d0d2d7]">
                    {hit.chunk.text}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Document Browser */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="rounded-xl border border-[#dfddd5] bg-white p-3.5 lg:col-span-4 dark:border-[#2a2e38] dark:bg-[#1a1d23]">
          <h2 className="px-2 pb-2.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#6c6e75] dark:text-[#8d919a]">
            Indexed sources
          </h2>
          <ul className="space-y-1">
            {state.documents.map((doc) => {
              const active = selectedDoc?.id === doc.id;
              return (
                <li key={doc.id} className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setSelectedDocId(doc.id)}
                    className={`flex min-w-0 flex-1 items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                      active
                        ? 'bg-[#a34923]/12 text-[#873a19] dark:bg-[#c25e32]/20 dark:text-[#e8a37d]'
                        : 'text-[#3b3d42] hover:bg-[#f0eee8] dark:text-[#d0d2d7] dark:hover:bg-[#252931]'
                    }`}
                  >
                    <FileText className="h-3.5 w-3.5 shrink-0" />
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{doc.title}</p>
                      <p
                        className={`truncate font-mono text-[10px] ${
                          active ? 'text-[#a34923] dark:text-[#e08a5a]' : 'text-[#6c6e75] dark:text-[#8d919a]'
                        }`}
                      >
                        {doc.source}
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteDocument(doc.id)}
                    aria-label={`Delete document ${doc.title}`}
                    className="rounded-lg p-1.5 text-[#787a82] hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <article className="rounded-xl border border-[#dfddd5] bg-white p-5 sm:p-6 lg:col-span-8 dark:border-[#2a2e38] dark:bg-[#1a1d23]">
          {selectedDoc ? (
            <>
              <div className="border-b border-[#eceae2] pb-3.5 dark:border-[#252931]">
                <p className="font-mono text-[11px] text-[#6c6e75] dark:text-[#8d919a]">
                  {selectedDoc.source} · {selectedDoc.type} · Updated{' '}
                  {formatRelativeDate(selectedDoc.updatedAt)}
                </p>
                <h2 className="mt-1 text-xl font-bold text-[#1c1d1f] dark:text-white">
                  {selectedDoc.title}
                </h2>
              </div>
              <pre className="mt-4 whitespace-pre-wrap font-sans text-sm leading-relaxed text-[#3b3d42] dark:text-[#d0d2d7]">
                {selectedDoc.content}
              </pre>
            </>
          ) : (
            <p className="text-xs text-[#6c6e75] dark:text-[#8d919a]">
              Select or add a Markdown note, datasheet excerpt, or README to browse its indexed text.
            </p>
          )}
        </article>
      </div>

      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add Markdown document"
        description="Headings (#, ##) are chunked automatically for source-cited search. Treated strictly as untrusted reference text."
      >
        <form onSubmit={handleAddDoc} className="space-y-4">
          <div className="grid gap-3.5 sm:grid-cols-2">
            <div>
              <label htmlFor="doc-title" className="block text-xs font-medium text-[#3b3d42] dark:text-[#c7cad1]">
                Title
              </label>
              <input
                id="doc-title"
                type="text"
                required
                value={docTitle}
                onChange={(e) => setDocTitle(e.target.value)}
                placeholder="e.g. BME280 Wiring Notes"
                className="mt-1.5 w-full rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 text-sm text-[#1c1d1f] focus:border-[#a34923] focus:outline-none dark:border-[#2d323c] dark:bg-[#121417] dark:text-white"
              />
            </div>
            <div>
              <label htmlFor="doc-type" className="block text-xs font-medium text-[#3b3d42] dark:text-[#c7cad1]">
                Document type
              </label>
              <select
                id="doc-type"
                value={docType}
                onChange={(e) => setDocType(e.target.value as DocumentItem['type'])}
                className="mt-1.5 w-full rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 text-sm text-[#1c1d1f] focus:border-[#a34923] focus:outline-none dark:border-[#2d323c] dark:bg-[#121417] dark:text-white"
              >
                <option value="datasheet">Datasheet excerpt</option>
                <option value="readme">Project README</option>
                <option value="guide">Safety / Build guide</option>
                <option value="note">Lab note</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="doc-source" className="block text-xs font-medium text-[#3b3d42] dark:text-[#c7cad1]">
              Source path (for citations)
            </label>
            <input
              id="doc-source"
              type="text"
              value={docSource}
              onChange={(e) => setDocSource(e.target.value)}
              placeholder="datasheets/bme280.md"
              className="mt-1.5 w-full rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 font-mono text-xs text-[#1c1d1f] focus:border-[#a34923] focus:outline-none dark:border-[#2d323c] dark:bg-[#121417] dark:text-white"
            />
          </div>

          <div>
            <label htmlFor="doc-content" className="block text-xs font-medium text-[#3b3d42] dark:text-[#c7cad1]">
              Markdown content
            </label>
            <textarea
              id="doc-content"
              rows={8}
              required
              value={docContent}
              onChange={(e) => setDocContent(e.target.value)}
              placeholder={'# Overview\n...\n\n## Pinout\n...'}
              className="mt-1.5 w-full rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 font-mono text-xs text-[#1c1d1f] focus:border-[#a34923] focus:outline-none dark:border-[#2d323c] dark:bg-[#121417] dark:text-white"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAddOpen(false)}
              className="rounded-lg border border-[#d6d3c9] px-4 py-2 text-xs font-medium text-[#3b3d42] hover:bg-[#f0eee8] dark:border-[#2d323c] dark:text-[#d0d2d7]"
            >
              Cancel
            </button>
            <button type="submit" className="rupy-btn-primary rounded-lg px-4 py-2 text-xs font-semibold">
              Index document
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
