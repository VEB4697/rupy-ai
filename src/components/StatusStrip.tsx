import { RotateCcw, X } from 'lucide-react';

interface StatusStripProps {
  undoLabel?: string;
  onUndo?: () => void;
  onDismissUndo?: () => void;
  authModeLabel: string;
}

/**
 * Quiet Workbench bottom status strip (SPEC-02 §6): model, sync state, branch, and undo affordance.
 */
export function StatusStrip({
  undoLabel,
  onUndo,
  onDismissUndo,
  authModeLabel,
}: StatusStripProps) {
  return (
    <footer className="sticky bottom-0 z-20 flex h-8 items-center justify-between gap-4 border-t border-[#dfddd5] bg-[#faf9f6] px-4 text-[11px] text-[#55575c] dark:border-[#252931] dark:bg-[#171a20] dark:text-[#9ca0a9]">
      <div className="flex min-w-0 items-center gap-3 overflow-hidden font-mono whitespace-nowrap">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400" aria-hidden="true" />
          <span>Model: Server AI</span>
        </span>
        <span className="text-[#c8c5bc] dark:text-[#343944]" aria-hidden="true">|</span>
        <span className="hidden sm:inline">{authModeLabel}</span>
        <span className="hidden text-[#c8c5bc] sm:inline dark:text-[#343944]" aria-hidden="true">|</span>
        <span className="hidden md:inline">branch: main (local)</span>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {undoLabel && onUndo && (
          <div className="inline-flex items-center gap-2 rounded bg-[#eae7df] px-2 py-0.5 text-[#1c1d1f] dark:bg-[#252931] dark:text-white">
            <span className="hidden sm:inline">{undoLabel}</span>
            <button
              type="button"
              onClick={onUndo}
              className="inline-flex items-center gap-1 font-semibold text-[#a34923] hover:underline dark:text-[#e08a5a]"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Undo</span>
            </button>
            {onDismissUndo && (
              <button
                type="button"
                onClick={onDismissUndo}
                aria-label="Dismiss undo bar"
                className="text-[#6c6e75] hover:text-[#1c1d1f] dark:hover:text-white"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        )}
        <span className="font-mono text-[#6c6e75] dark:text-[#8d919a]">Ctrl+K</span>
      </div>
    </footer>
  );
}
