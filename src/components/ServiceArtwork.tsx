import React, { useState } from 'react';
import { ArtworkVariant } from '../types';

interface ServiceArtworkProps {
  name: string;
  image?: string;
  artwork?: ArtworkVariant;
  className?: string;
}

const DarkBraidMark: React.FC<{ variant: ArtworkVariant }> = ({ variant }) => {
  if (variant === 'nago-simples') {
    return (
      <div className="w-full h-full bg-[#141414] flex items-center justify-center relative overflow-hidden">
        <svg viewBox="0 0 80 80" className="w-full h-full" aria-hidden="true">
          {[22, 34, 46, 58].map((y, idx) => (
            <path
              key={y}
              d={`M 10 ${y} Q 40 ${idx % 2 === 0 ? y - 8 : y + 8}, 70 ${y}`}
              fill="none"
              stroke={idx === 1 || idx === 2 ? '#C6A15B' : '#FFFFFF'}
              strokeWidth="1.1"
              strokeLinecap="round"
              opacity={idx === 1 || idx === 2 ? 0.78 : 0.22}
            />
          ))}
        </svg>
      </div>
    );
  }

  if (variant === 'fulani') {
    return (
      <div className="w-full h-full bg-[#141414] flex items-center justify-center relative overflow-hidden">
        <svg viewBox="0 0 80 80" className="w-full h-full" aria-hidden="true">
          <circle
            cx="40"
            cy="36"
            r="20"
            fill="none"
            stroke="#C6A15B"
            strokeWidth="1"
            opacity="0.75"
          />
          {[-12, 0, 12].map((dx) => (
            <path
              key={dx}
              d={`M ${40 + dx * 0.5} 16 Q ${40 + dx} 40, ${40 + dx * 1.15} 66`}
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="0.9"
              opacity="0.22"
            />
          ))}
          <circle cx="40" cy="48" r="2" fill="#C6A15B" opacity="0.85" />
        </svg>
      </div>
    );
  }

  if (variant === 'infantil') {
    return (
      <div className="w-full h-full bg-[#141414] flex items-center justify-center relative overflow-hidden">
        <svg viewBox="0 0 80 80" className="w-full h-full" aria-hidden="true">
          {[24, 40, 56].map((x, idx) => (
            <path
              key={x}
              d={`M ${x} 16 C ${x - 6} 32, ${x + 6} 48, ${x} 64`}
              fill="none"
              stroke={idx === 1 ? '#C6A15B' : '#FFFFFF'}
              strokeWidth="1"
              strokeLinecap="round"
              opacity={idx === 1 ? 0.78 : 0.22}
            />
          ))}
          <circle cx="24" cy="36" r="1.8" fill="#C6A15B" opacity="0.75" />
          <circle cx="56" cy="44" r="1.8" fill="#C6A15B" opacity="0.75" />
        </svg>
      </div>
    );
  }

  return (
    <div className="w-full h-full bg-[#141414] flex items-center justify-center">
      <span className="font-display text-xs font-medium tracking-[0.18em] text-[#C6A15B]">
        DK
      </span>
    </div>
  );
};

export const ServiceArtwork: React.FC<ServiceArtworkProps> = ({
  name,
  image,
  artwork = 'custom',
  className = '',
}) => {
  const [imgError, setImgError] = useState(false);

  if (image && !imgError) {
    return (
      <img
        src={image}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className={`w-full h-full object-cover object-top ${className}`}
      />
    );
  }

  return <DarkBraidMark variant={artwork} />;
};
