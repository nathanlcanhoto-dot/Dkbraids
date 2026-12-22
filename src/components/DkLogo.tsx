import React from 'react';

interface DkLogoProps {
  size?: 'sm' | 'md' | 'lg';
  stacked?: boolean;
  name?: string;
}

export const DkLogo: React.FC<DkLogoProps> = ({
  size = 'md',
  stacked = false,
  name,
}) => {
  const rawName = name?.trim() || 'DK Braids - by Drika';
  const [brandPartRaw, ...suffixParts] = rawName.split(/\s+[-–]\s+/);
  const brandUpper = (brandPartRaw?.trim() || 'DK BRAIDS').toUpperCase();
  const suffixText = suffixParts.join(' - ').trim();
  const parts = brandUpper.split(/\s+/);
  const firstWord = parts[0] || 'DK';
  const restWords = parts.slice(1).join(' ');

  const dkSize =
    size === 'sm'
      ? 'text-lg'
      : size === 'lg'
        ? 'text-4xl sm:text-5xl'
        : 'text-2xl';

  const braidsSize =
    size === 'sm'
      ? 'text-[10px] tracking-[0.32em]'
      : size === 'lg'
        ? 'text-xs sm:text-sm tracking-[0.46em]'
        : 'text-[11px] tracking-[0.36em]';

  if (stacked) {
    return (
      <div
        className="inline-flex flex-col items-center leading-none select-none"
        aria-label={rawName}
      >
        <span
          className={`font-display ${dkSize} font-bold tracking-[0.22em] text-white pl-[0.22em] text-center`}
        >
          {firstWord}
        </span>
        {restWords && (
          <span
            className={`font-display ${braidsSize} font-light text-dk-accent mt-2 pl-[0.46em] text-center`}
          >
            {restWords}
          </span>
        )}
        {suffixText && (
          <span className="mt-2 text-[11px] sm:text-xs font-light tracking-[0.16em] text-[#C9A86A]/90 text-center">
            - {suffixText}
          </span>
        )}
      </div>
    );
  }

  return (
    <div
      className="inline-flex items-baseline gap-2 leading-none select-none whitespace-nowrap shrink-0"
      aria-label={rawName}
    >
      <span
        className={`font-display ${dkSize} font-bold tracking-[0.18em] text-white`}
      >
        {firstWord}
      </span>
      {restWords && (
        <span
          className={`font-display ${braidsSize} font-light text-dk-accent`}
        >
          {restWords}
        </span>
      )}
      {suffixText && size !== 'sm' && (
        <span className="text-[10px] font-light tracking-[0.12em] text-[#A8A8A8]">
          - {suffixText}
        </span>
      )}
    </div>
  );
};

