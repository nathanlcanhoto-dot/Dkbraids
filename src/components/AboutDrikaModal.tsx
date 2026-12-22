import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { AppSettings } from '../types';
import {
  DEFAULT_ABOUT_PHOTO,
  DEFAULT_APP_SETTINGS,
} from '../data/defaultSettings';
import { acquireModalLock, releaseModalLock } from './ModalSheet';

interface AboutDrikaModalProps {
  settings: AppSettings;
  onClose: () => void;
  onBookNow: () => void;
  onOpenGallery: () => void;
}

export const AboutDrikaModal: React.FC<AboutDrikaModalProps> = ({
  settings,
  onClose,
  onBookNow,
  onOpenGallery,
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

  const photoSrc =
    settings.aboutPhoto?.trim() || DEFAULT_ABOUT_PHOTO;

  const chips = (
    settings.aboutHighlights?.length
      ? settings.aboutHighlights
      : DEFAULT_APP_SETTINGS.aboutHighlights
  )
    .map((item) => item?.trim() ?? '')
    .filter(Boolean)
    .slice(0, 4);

  const locationText =
    settings.aboutLocation?.trim() ||
    DEFAULT_APP_SETTINGS.aboutLocation ||
    'São Domingos - Guarulhos';

  return (
    <div
      className="fixed inset-0 z-[70] bg-[#121212] animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="about-drika-modal-title"
    >
      {/* Floating top-left close button always visible above the photo */}
      <button
        type="button"
        onClick={onClose}
        aria-label="Voltar"
        className="fixed top-4 left-4 z-30 w-10 h-10 rounded-full bg-black/65 backdrop-blur-sm border border-[#2A2A2E] text-white hover:bg-black/85 flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
      >
        <X className="w-5 h-5" strokeWidth={1.8} />
      </button>

      {/* Full-screen scroll container: photo sits above content, text never overlaps photo */}
      <div
        ref={scrollRef}
        className="w-full h-full overflow-y-auto overscroll-contain bg-[#121212]"
      >
        <div className="w-full max-w-xl mx-auto">
          {/* Full-width uncropped photo — preserves all embedded text without distortion */}
          <div className="w-full bg-[#121212]">
            <img
              src={photoSrc}
              alt="Andrielly, conhecida como Drika"
              className="w-full h-auto block object-contain"
            />
          </div>

          {/* Scrollable text content strictly below the photo */}
          <div className="px-4 sm:px-5 pt-5 pb-[120px] space-y-4 bg-[#121212]">
            <div className="space-y-1">
              <h2
                id="about-drika-modal-title"
                className="font-display text-[18px] font-medium text-white leading-snug"
              >
                {settings.aboutTitle?.trim() || DEFAULT_APP_SETTINGS.aboutTitle}
              </h2>
              <p className="text-[13px] text-[#A1A1AA]">{locationText}</p>
            </div>

            <p className="text-[13px] sm:text-sm text-[#E4E4E7] leading-relaxed whitespace-pre-line">
              {settings.aboutBio?.trim() || DEFAULT_APP_SETTINGS.aboutBio}
            </p>

            {/* 4 clean chips in 2 columns */}
            {chips.length > 0 && (
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                {chips.map((text, idx) => (
                  <div
                    key={`${idx}-${text.slice(0, 10)}`}
                    className="rounded-[12px] bg-[#1C1C1E] border border-[#2A2A2E] p-3 text-[12px] text-white leading-relaxed"
                  >
                    {text}
                  </div>
                ))}
              </div>
            )}

            {/* Action buttons */}
            <div className="space-y-2.5 pt-3">
              <button
                type="button"
                onClick={onBookNow}
                className="w-full h-[48px] rounded-[12px] bg-[#C9A86A] hover:opacity-90 active:scale-[0.98] text-black font-display text-[13px] font-semibold transition-colors cursor-pointer"
              >
                Quero agendar com a Drika
              </button>
              <button
                type="button"
                onClick={onOpenGallery}
                className="w-full h-[48px] rounded-[12px] bg-[#1C1C1E] hover:bg-[#232326] border border-[#2A2A2E] active:scale-[0.98] text-white font-display text-[13px] font-normal transition-colors cursor-pointer"
              >
                Ver Galeria
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
