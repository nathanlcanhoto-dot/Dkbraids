import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

let openModalCount = 0;

export function acquireModalLock() {
  openModalCount += 1;
  document.body.classList.add('dk-modal-open');
}

export function releaseModalLock() {
  openModalCount = Math.max(0, openModalCount - 1);
  if (openModalCount === 0) {
    document.body.classList.remove('dk-modal-open');
  }
}

interface ModalSheetProps {
  title: string;
  subtitle?: string;
  titleId: string;
  onClose: () => void;
  maxWidth?: 'md' | 'lg';
  surface?: 'card' | 'dark';
  headerExtra?: React.ReactNode;
  children: React.ReactNode;
}

export const ModalSheet: React.FC<ModalSheetProps> = ({
  title,
  subtitle,
  titleId,
  onClose,
  maxWidth = 'md',
  surface = 'card',
  headerExtra,
  children,
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    acquireModalLock();

    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      releaseModalLock();
    };
  }, []);

  const widthClass = maxWidth === 'lg' ? 'max-w-lg' : 'max-w-md';
  const surfaceBg = surface === 'dark' ? 'bg-[#121212]' : 'bg-[#1C1C1E]';

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/80 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={scrollRef}
        className={`w-full ${widthClass} max-h-[88vh] overflow-y-auto overscroll-contain rounded-t-[20px] sm:rounded-[16px] ${surfaceBg} border border-[#2A2A2E] pb-[120px] animate-sheet-up`}
      >
        <div className={`sticky top-0 z-20 ${surfaceBg} border-b border-[#2A2A2E] px-5 sm:px-6 pt-5 pb-4 flex items-start justify-between gap-3`}>
          <div className="min-w-0 flex-1">
            {headerExtra ? (
              headerExtra
            ) : (
              <>
                <h2
                  id={titleId}
                  className="font-display text-[15px] font-medium text-white truncate"
                >
                  {title}
                </h2>
                {subtitle && (
                  <p className="text-xs text-[#A1A1AA] mt-0.5">{subtitle}</p>
                )}
              </>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="w-8 h-8 rounded-[8px] border border-[#2A2A2E] bg-[#121212] flex items-center justify-center text-[#A1A1AA] hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" strokeWidth={1.6} />
          </button>
        </div>

        <div className="px-5 sm:px-6 pt-5 space-y-4">{children}</div>
      </div>
    </div>
  );
};
