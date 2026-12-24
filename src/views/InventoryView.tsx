import { useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Download, LayoutGrid, List, Pencil, Plus, Search, Trash2, Upload } from 'lucide-react';
import type { ComponentCategory, ComponentItem, WorkspaceState } from '../types/domain';
import {
  COMPONENT_CATEGORIES,
  computeComponentStock,
  exportInventoryToCsv,
  parseInventoryCsv,
} from '../core/inventory';
import { formatPaise, paiseToRupeesInput, rupeesToPaise } from '../core/money';
import { Modal } from '../components/Modal';
import { EmptyState } from '../components/EmptyState';

interface InventoryViewProps {
  state: WorkspaceState;
  onAdd: (item: Omit<ComponentItem, 'id' | 'createdAt' | 'updatedAt'>) => void;
  onUpdate: (id: string, patch: Partial<Omit<ComponentItem, 'id' | 'createdAt'>>) => void;
  onDelete: (id: string) => void;
  onImportCsv: (items: ComponentItem[]) => void;
  onInspectPart: (id: string) => void;
}

interface FormState {
  name: string;
  category: ComponentCategory;
  specs: string;
  qtyOwned: string;
  qtyDamaged: string;
  unitCost: string;
  location: string;
  datasheetUrl: string;
}

const EMPTY_FORM: FormState = {
  name: '',
  category: 'Microcontroller',
  specs: '',
  qtyOwned: '1',
  qtyDamaged: '0',
  unitCost: '0',
  location: '',
  datasheetUrl: '',
};

export function InventoryView({
  state,
  onAdd,
  onUpdate,
  onDelete,
  onImportCsv,
  onInspectPart,
}: InventoryViewProps) {
  const [query, setQuery] = useState('');
  const [viewMode, setViewMode] = useState<'bins' | 'table'>('bins');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ComponentItem | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [csvFeedback, setCsvFeedback] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const enriched = useMemo(() => {
    return state.components.map((c) => ({
      component: c,
      stock: computeComponentStock(c, state.allocations),
    }));
  }, [state.components, state.allocations]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return enriched.filter(({ component }) => {
      if (categoryFilter !== 'All' && component.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        component.name.toLowerCase().includes(q) ||
        component.specs.toLowerCase().includes(q) ||
        component.location.toLowerCase().includes(q) ||
        component.category.toLowerCase().includes(q)
      );
    });
  }, [enriched, query, categoryFilter]);

  const totals = useMemo(() => {
    return enriched.reduce(
      (acc, { component, stock }) => ({
        owned: acc.owned + stock.owned,
        allocated: acc.allocated + stock.allocated,
        free: acc.free + stock.free,
        damaged: acc.damaged + stock.damaged,
        valuePaise: acc.valuePaise + stock.owned * component.unitCostPaise,
      }),
      { owned: 0, allocated: 0, free: 0, damaged: 0, valuePaise: 0 }
    );
  }, [enriched]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (item: ComponentItem) => {
    setEditing(item);
    setForm({
      name: item.name,
      category: item.category,
      specs: item.specs,
      qtyOwned: String(item.qtyOwned),
      qtyDamaged: String(item.qtyDamaged),
      unitCost: paiseToRupeesInput(item.unitCostPaise),
      location: item.location,
      datasheetUrl: item.datasheetUrl ?? '',
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const name = form.name.trim();
    if (!name) {
      setFormError('Component name is required.');
      return;
    }
    const owned = Number.parseInt(form.qtyOwned, 10);
    const damaged = Number.parseInt(form.qtyDamaged || '0', 10);
    if (!Number.isFinite(owned) || owned < 0) {
      setFormError('Owned quantity must be 0 or greater.');
      return;
    }
    if (!Number.isFinite(damaged) || damaged < 0 || damaged > owned) {
      setFormError('Damaged quantity must be between 0 and owned quantity.');
      return;
    }
    const costPaise = Math.max(0, rupeesToPaise(form.unitCost));
    if (editing) {
      const allocated = state.allocations
        .filter((a) => a.componentId === editing.id)
        .reduce((s, a) => s + a.qty, 0);
      if (owned - damaged < allocated) {
        setFormError(
          `Cannot lower available stock below ${allocated} currently allocated unit(s). Release project allocations first.`
        );
        return;
      }
      onUpdate(editing.id, {
        name,
        category: form.category,
        specs: form.specs.trim(),
        qtyOwned: owned,
        qtyDamaged: damaged,
        unitCostPaise: costPaise,
        location: form.location.trim() || 'Unassigned',
        datasheetUrl: form.datasheetUrl.trim() || undefined,
      });
    } else {
      onAdd({
        name,
        category: form.category,
        specs: form.specs.trim(),
        qtyOwned: owned,
        qtyDamaged: damaged,
        unitCostPaise: costPaise,
        location: form.location.trim() || 'Unassigned',
        datasheetUrl: form.datasheetUrl.trim() || undefined,
      });
    }
    setModalOpen(false);
  };

  const handleExport = () => {
    const csv = exportInventoryToCsv(state.components, state.allocations);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'rupy-inventory.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setCsvFeedback(`Exported ${state.components.length} components to rupy-inventory.csv.`);
  };

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const text = await file.text();
    const result = parseInventoryCsv(text);
    if (result.items.length === 0) {
      setCsvFeedback(result.errors[0] ?? 'No valid rows found in CSV.');
      return;
    }
    onImportCsv(result.items);
    setCsvFeedback(
      `Imported ${result.items.length} part(s)${result.skipped > 0 ? ` (${result.skipped} skipped)` : ''}.`
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1c1d1f] dark:text-white">
            Parts
          </h1>
          <p className="mt-1 font-mono text-xs text-[#55575c] tabular-nums dark:text-[#a0a3ab]">
            {totals.free} you can use · {totals.owned} owned · {totals.allocated} in use ·{' '}
            {totals.damaged} damaged · Value{' '}
            {formatPaise(totals.valuePaise, state.settings.currency)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleImportFile}
            className="hidden"
            aria-label="Import inventory CSV file"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-lg border border-[#d6d3c9] bg-white px-3.5 py-2 text-xs font-medium text-[#3b3d42] hover:bg-[#f0eee8] whitespace-nowrap shrink-0 dark:border-[#2d323c] dark:bg-[#1a1d23] dark:text-[#d0d2d7] dark:hover:bg-[#252931]"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Import CSV</span>
          </button>
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-2 rounded-lg border border-[#d6d3c9] bg-white px-3.5 py-2 text-xs font-medium text-[#3b3d42] hover:bg-[#f0eee8] whitespace-nowrap shrink-0 dark:border-[#2d323c] dark:bg-[#1a1d23] dark:text-[#d0d2d7] dark:hover:bg-[#252931]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="rupy-btn-primary inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add part</span>
          </button>
        </div>
      </div>

      {csvFeedback && (
        <div className="flex items-center justify-between rounded-xl border border-[#dfddd5] bg-white px-4 py-2.5 text-xs text-[#3b3d42] dark:border-[#2a2e38] dark:bg-[#1a1d23] dark:text-[#d0d2d7]">
          <span>{csvFeedback}</span>
          <button
            type="button"
            onClick={() => setCsvFeedback('')}
            className="text-xs font-medium text-[#6c6e75] hover:text-[#1c1d1f] dark:hover:text-white"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Search, Category Filter & Drawer Bins / Table Switch */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#787a82]" />
          <label htmlFor="inventory-search" className="sr-only">
            Search parts
          </label>
          <input
            id="inventory-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search parts, specs, or drawer bin..."
            className="w-full rounded-lg border border-[#d6d3c9] bg-white py-2 pl-10 pr-4 text-sm text-[#1c1d1f] placeholder:text-[#787a82] focus:border-[#a34923] focus:outline-none dark:border-[#2d323c] dark:bg-[#1a1d23] dark:text-white"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-0.5 overflow-x-auto rounded-lg border border-[#dfddd5] bg-[#eae7df]/70 p-0.5 dark:border-[#2a2e38] dark:bg-[#171a20]">
            {['All', 'Microcontroller', 'Sensor', 'Actuator', 'Power & Battery', 'RF & Comms'].map(
              (cat) => {
                const active = categoryFilter === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-white text-[#1c1d1f] shadow-xs dark:bg-[#252931] dark:text-white'
                        : 'text-[#55575c] hover:text-[#1c1d1f] dark:text-[#8d919a] dark:hover:text-white'
                    }`}
                  >
                    {cat}
                  </button>
                );
              }
            )}
          </div>

          <div className="flex items-center gap-0.5 rounded-lg border border-[#dfddd5] bg-[#eae7df]/70 p-0.5 dark:border-[#2a2e38] dark:bg-[#171a20]">
            <button
              type="button"
              onClick={() => setViewMode('bins')}
              aria-label="Drawer bins view"
              className={`rounded-md p-1.5 ${
                viewMode === 'bins'
                  ? 'bg-white text-[#1c1d1f] shadow-xs dark:bg-[#252931] dark:text-white'
                  : 'text-[#6c6e75] dark:text-[#8d919a]'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-label="Table view"
              className={`rounded-md p-1.5 ${
                viewMode === 'table'
                  ? 'bg-white text-[#1c1d1f] shadow-xs dark:bg-[#252931] dark:text-white'
                  : 'text-[#6c6e75] dark:text-[#8d919a]'
              }`}
            >
              <List className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No parts match"
          description="Add a part manually or import a CSV spreadsheet to organize labelled storage bins."
          dark={state.settings.theme === 'dark'}
          action={
            <button
              type="button"
              onClick={openCreate}
              className="rupy-btn-primary rounded-lg px-4 py-2 text-xs font-semibold"
            >
              Add part
            </button>
          }
        />
      ) : viewMode === 'bins' ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map(({ component, stock }) => (
            <article
              key={component.id}
              onClick={() => onInspectPart(component.id)}
              className="group cursor-pointer rounded-xl border border-[#dfddd5] bg-white p-4 transition-colors hover:border-[#a34923] dark:border-[#2a2e38] dark:bg-[#1a1d23] dark:hover:border-[#e08a5a]"
            >
              <div className="flex items-center justify-between gap-2 border-b border-[#eceae2] pb-2 dark:border-[#252931]">
                <span className="truncate font-mono text-[11px] font-medium text-[#6c6e75] dark:text-[#8d919a]">
                  {component.location}
                </span>
                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold tabular-nums whitespace-nowrap shrink-0">
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      stock.free > 0 ? 'bg-emerald-600' : 'bg-amber-500'
                    }`}
                    aria-hidden="true"
                  />
                  <span className={stock.free > 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}>
                    {stock.free} usable
                  </span>
                </span>
              </div>

              <h2 className="mt-2.5 text-sm font-semibold text-[#1c1d1f] dark:text-white">
                {component.name}
              </h2>
              <p className="mt-1 line-clamp-2 text-xs text-[#55575c] dark:text-[#a0a3ab]">
                {component.category} · {component.specs || 'No specs'}
              </p>

              <div
                className="mt-3 flex items-center justify-between border-t border-[#eceae2] pt-2.5 font-mono text-[11px] text-[#6c6e75] tabular-nums dark:border-[#252931] dark:text-[#8d919a]"
                onClick={(e) => e.stopPropagation()}
              >
                <span>
                  {stock.owned} own · {stock.allocated} used · {formatPaise(component.unitCostPaise, state.settings.currency)}
                </span>
                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEdit(component)}
                    aria-label={`Edit ${component.name}`}
                    className="rounded p-1 hover:bg-[#f0eee8] hover:text-[#1c1d1f] dark:hover:bg-[#252931] dark:hover:text-white"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(component.id)}
                    aria-label={`Delete ${component.name}`}
                    className="rounded p-1 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[#dfddd5] bg-white dark:border-[#2a2e38] dark:bg-[#1a1d23]">
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead className="border-b border-[#eceae2] bg-[#faf9f6] text-[11px] font-medium text-[#6c6e75] dark:border-[#252931] dark:bg-[#15181e] dark:text-[#8d919a]">
              <tr>
                <th className="px-4 py-3">Part</th>
                <th className="px-4 py-3">Drawer bin</th>
                <th className="px-3 py-3 text-right">Owned</th>
                <th className="px-3 py-3 text-right">In use</th>
                <th className="px-3 py-3 text-right">Usable</th>
                <th className="px-3 py-3 text-right">Damaged</th>
                <th className="px-4 py-3 text-right">Unit cost</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eceae2] dark:divide-[#252931]">
              {filtered.map(({ component, stock }) => (
                <tr
                  key={component.id}
                  onClick={() => onInspectPart(component.id)}
                  className="cursor-pointer transition-colors hover:bg-[#f7f5f0] dark:hover:bg-[#20242c]"
                >
                  <td className="px-4 py-3">
                    <p className="font-semibold text-[#1c1d1f] dark:text-white">
                      {component.name}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#6c6e75] dark:text-[#8d919a]">
                      {component.category} · {component.specs || 'No specs recorded'}
                    </p>
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-[#55575c] whitespace-nowrap dark:text-[#a0a3ab]">
                    {component.location}
                  </td>
                  <td className="px-3 py-3 text-right font-mono tabular-nums text-[#3b3d42] dark:text-[#d0d2d7]">
                    {stock.owned}
                  </td>
                  <td className="px-3 py-3 text-right font-mono tabular-nums text-[#6c6e75] dark:text-[#8d919a]">
                    {stock.allocated}
                  </td>
                  <td
                    className={`px-3 py-3 text-right font-mono font-semibold tabular-nums ${
                      stock.free > 0
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-amber-700 dark:text-amber-400'
                    }`}
                  >
                    {stock.free}
                  </td>
                  <td className="px-3 py-3 text-right font-mono tabular-nums text-[#6c6e75] dark:text-[#8d919a]">
                    {stock.damaged}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-[#3b3d42] whitespace-nowrap dark:text-[#d0d2d7]">
                    {formatPaise(component.unitCostPaise, state.settings.currency)}
                  </td>
                  <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(component)}
                        aria-label={`Edit ${component.name}`}
                        className="rounded-lg p-1.5 text-[#6c6e75] hover:bg-[#eae7df] hover:text-[#1c1d1f] dark:text-[#8d919a] dark:hover:bg-[#2a2e38] dark:hover:text-white"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(component.id)}
                        aria-label={`Delete ${component.name}`}
                        className="rounded-lg p-1.5 text-[#6c6e75] hover:bg-red-50 hover:text-red-600 dark:text-[#8d919a] dark:hover:bg-red-950/40 dark:hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit part' : 'Add part'}
        description="Stock rule: usable = owned - damaged - in use (never negative)."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
              {formError}
            </p>
          )}
          <div className="grid gap-3.5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="cmp-name" className="block text-xs font-medium text-[#3b3d42] dark:text-[#c7cad1]">
                Part name
              </label>
              <input
                id="cmp-name"
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="e.g. ESP32-S3 DevKitC"
                className="mt-1.5 w-full rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 text-sm text-[#1c1d1f] focus:border-[#a34923] focus:outline-none dark:border-[#2d323c] dark:bg-[#121417] dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="cmp-category" className="block text-xs font-medium text-[#3b3d42] dark:text-[#c7cad1]">
                Category
              </label>
              <select
                id="cmp-category"
                value={form.category}
                onChange={(e) => setForm((f) => ({ ...f, category: e.target.value as ComponentCategory }))}
                className="mt-1.5 w-full rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 text-sm text-[#1c1d1f] focus:border-[#a34923] focus:outline-none dark:border-[#2d323c] dark:bg-[#121417] dark:text-white"
              >
                {COMPONENT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="cmp-location" className="block text-xs font-medium text-[#3b3d42] dark:text-[#c7cad1]">
                Drawer bin / location
              </label>
              <input
                id="cmp-location"
                type="text"
                value={form.location}
                onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))}
                placeholder="Drawer A1 · MCU"
                className="mt-1.5 w-full rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 text-sm text-[#1c1d1f] focus:border-[#a34923] focus:outline-none dark:border-[#2d323c] dark:bg-[#121417] dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="cmp-owned" className="block text-xs font-medium text-[#3b3d42] dark:text-[#c7cad1]">
                Quantity owned
              </label>
              <input
                id="cmp-owned"
                type="number"
                min="0"
                required
                value={form.qtyOwned}
                onChange={(e) => setForm((f) => ({ ...f, qtyOwned: e.target.value }))}
                className="mt-1.5 w-full rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 font-mono text-sm tabular-nums text-[#1c1d1f] focus:border-[#a34923] focus:outline-none dark:border-[#2d323c] dark:bg-[#121417] dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="cmp-damaged" className="block text-xs font-medium text-[#3b3d42] dark:text-[#c7cad1]">
                Quantity damaged
              </label>
              <input
                id="cmp-damaged"
                type="number"
                min="0"
                value={form.qtyDamaged}
                onChange={(e) => setForm((f) => ({ ...f, qtyDamaged: e.target.value }))}
                className="mt-1.5 w-full rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 font-mono text-sm tabular-nums text-[#1c1d1f] focus:border-[#a34923] focus:outline-none dark:border-[#2d323c] dark:bg-[#121417] dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="cmp-cost" className="block text-xs font-medium text-[#3b3d42] dark:text-[#c7cad1]">
                Unit cost ({state.settings.currency})
              </label>
              <input
                id="cmp-cost"
                type="number"
                min="0"
                step="0.01"
                value={form.unitCost}
                onChange={(e) => setForm((f) => ({ ...f, unitCost: e.target.value }))}
                className="mt-1.5 w-full rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 font-mono text-sm tabular-nums text-[#1c1d1f] focus:border-[#a34923] focus:outline-none dark:border-[#2d323c] dark:bg-[#121417] dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="cmp-ds" className="block text-xs font-medium text-[#3b3d42] dark:text-[#c7cad1]">
                Datasheet URL (optional)
              </label>
              <input
                id="cmp-ds"
                type="url"
                value={form.datasheetUrl}
                onChange={(e) => setForm((f) => ({ ...f, datasheetUrl: e.target.value }))}
                placeholder="https://..."
                className="mt-1.5 w-full rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 text-sm text-[#1c1d1f] focus:border-[#a34923] focus:outline-none dark:border-[#2d323c] dark:bg-[#121417] dark:text-white"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="cmp-specs" className="block text-xs font-medium text-[#3b3d42] dark:text-[#c7cad1]">
                Key specs
              </label>
              <input
                id="cmp-specs"
                type="text"
                value={form.specs}
                onChange={(e) => setForm((f) => ({ ...f, specs: e.target.value }))}
                placeholder="e.g. 3.3V logic, I2C, 240 MHz dual-core"
                className="mt-1.5 w-full rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 text-sm text-[#1c1d1f] focus:border-[#a34923] focus:outline-none dark:border-[#2d323c] dark:bg-[#121417] dark:text-white"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-[#d6d3c9] px-4 py-2 text-xs font-medium text-[#3b3d42] hover:bg-[#f0eee8] dark:border-[#2d323c] dark:text-[#d0d2d7] dark:hover:bg-[#252931]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rupy-btn-primary rounded-lg px-4 py-2 text-xs font-semibold"
            >
              {editing ? 'Save changes' : 'Add part'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
