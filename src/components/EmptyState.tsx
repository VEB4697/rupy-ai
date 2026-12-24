import type { ReactNode } from 'react';
import { ParticleField } from './ParticleField';

interface EmptyStateProps {
  title: string;
  description: string;
  action?: ReactNode;
  dark?: boolean;
}

export function EmptyState({ title, description, action, dark = false }: EmptyStateProps) {
  return (
    <div className="relative overflow-hidden rounded-xl border border-dashed border-[#cfccc2] bg-white px-6 py-14 text-center dark:border-[#2e333e] dark:bg-[#1a1d23]">
      <ParticleField density={16} dark={dark} />
      <div className="relative z-10 mx-auto max-w-md">
        <h3 className="text-base font-semibold tracking-tight text-[#1c1d1f] dark:text-white">
          {title}
        </h3>
        <p className="mt-1.5 text-xs leading-relaxed text-[#55575c] dark:text-[#a0a3ab]">
          {description}
        </p>
        {action && <div className="mt-5 flex justify-center">{action}</div>}
      </div>
    </div>
  );
}
