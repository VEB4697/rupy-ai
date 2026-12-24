import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  open: boolean;
  title: string;
  description?: string;
  onClose: () => void;
  children: ReactNode;
  maxWidth?: 'md' | 'lg' | 'xl';
}

export function Modal({
  open,
  title,
  description,
  onClose,
  children,
  maxWidth = 'lg',
}: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const widthCls =
    maxWidth === 'md'
      ? 'max-w-md'
      : maxWidth === 'xl'
        ? 'max-w-2xl'
        : 'max-w-lg';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rupy-modal-title"
    >
      <button
        type="button"
        aria-label="Close modal"
        onClick={onClose}
        className="fixed inset-0 bg-[#121417]/50 backdrop-blur-xs"
      />
      <div
        className={`relative z-10 max-h-[90vh] w-full overflow-y-auto rounded-xl border border-[#dfddd5] bg-white p-5 sm:p-6 shadow-2xl dark:border-[#2a2e38] dark:bg-[#1a1d23] ${widthCls}`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#eceae2] pb-3.5 dark:border-[#252931]">
          <div>
            <h2
              id="rupy-modal-title"
              className="text-lg font-semibold tracking-tight text-[#1c1d1f] dark:text-white"
            >
              {title}
            </h2>
            {description && (
              <p className="mt-1 text-xs leading-relaxed text-[#55575c] dark:text-[#a0a3ab]">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-lg p-1.5 text-[#6c6e75] transition-colors hover:bg-[#f0eee8] hover:text-[#1c1d1f] dark:text-[#8d919a] dark:hover:bg-[#252931] dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="pt-4">{children}</div>
      </div>
    </div>
  );
}
