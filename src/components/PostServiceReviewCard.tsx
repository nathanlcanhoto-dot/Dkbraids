import React, { useState } from 'react';
import { MessageCircle, Star } from 'lucide-react';
import { Booking, ReviewRecord } from '../types';
import { buildReferralWhatsAppUrl } from '../utils/storage';

interface PostServiceReviewCardProps {
  booking: Booking;
  onSubmitReview: (review: Omit<ReviewRecord, 'id' | 'createdAt' | 'isPublic'>) => void;
}

export const PostServiceReviewCard: React.FC<PostServiceReviewCardProps> = ({
  booking,
  onSubmitReview,
}) => {
  const [rating, setRating] = useState<number>(0);
  const [comment, setComment] = useState('');
  const [submittedRating, setSubmittedRating] = useState<number | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (rating < 1 || rating > 5) return;
    onSubmitReview({
      bookingId: booking.id,
      clientName: booking.clientName,
      whatsapp: booking.whatsapp,
      serviceName: booking.serviceName,
      rating,
      comment: comment.trim(),
    });
    setSubmittedRating(rating);
  };

  if (submittedRating !== null) {
    if (submittedRating === 5) {
      const shareUrl = buildReferralWhatsAppUrl({
        referrerName: booking.clientName,
      });
      return (
        <section className="card-noir p-5 border border-[#C6A15B]/50 space-y-3 animate-fade-in">
          <p className="text-sm font-semibold text-white">
            Você amou? Indica 1 amiga e ganha R$ 20 OFF. Compartilhar agora
          </p>
          <a
            href={shareUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full h-11 rounded-[10px] bg-[#C6A15B] hover:bg-[#D4B06A] text-[#0F0F0F] font-display text-xs font-bold tracking-[0.1em] uppercase inline-flex items-center justify-center gap-2"
          >
            <MessageCircle className="w-4 h-4" />
            Compartilhar no WhatsApp
          </a>
        </section>
      );
    }

    if (submittedRating === 4) {
      return (
        <section className="card-noir p-5 text-sm text-emerald-400">
          Obrigada pela avaliação! Que bom que gostou — vamos usar seu comentário para melhorar ainda mais.
        </section>
      );
    }

    if (submittedRating === 3) {
      return (
        <section className="card-noir p-5 text-sm text-amber-300">
          Obrigada pelo feedback! A DK vai te chamar pra entender.
        </section>
      );
    }

    // 1 or 2 stars — private only
    return (
      <section className="card-noir p-5 text-sm text-white">
        Obrigada, a DK vai te chamar em particular.
      </section>
    );
  }

  return (
    <section className="card-noir p-5 border border-[#C6A15B]/45 space-y-4">
      <div>
        <p className="text-sm font-semibold text-white">
          Sua trança ficou pronta! Como foi? ⭐⭐⭐⭐⭐
        </p>
        <p className="text-[11px] text-[#A8A8A8] mt-0.5">
          {booking.serviceName} · toque nas estrelas para avaliar
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="flex items-center gap-2" role="radiogroup" aria-label="Nota de 1 a 5 estrelas">
          {[1, 2, 3, 4, 5].map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setRating(value)}
              aria-label={`${value} ${value === 1 ? 'estrela' : 'estrelas'}`}
              className="p-1 cursor-pointer transition-transform active:scale-95"
            >
              <Star
                className={`w-7 h-7 ${
                  value <= rating
                    ? 'fill-[#C6A15B] text-[#C6A15B]'
                    : 'text-[#444444]'
                }`}
                strokeWidth={1.5}
              />
            </button>
          ))}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor={`review-comment-${booking.id}`}
            className="block text-xs text-[#A8A8A8]"
          >
            {rating === 4
              ? 'Que bom! O que podia ser melhor?'
              : 'Conta pra gente como foi'}
          </label>
          <textarea
            id={`review-comment-${booking.id}`}
            rows={2}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Escreva aqui..."
            className="w-full p-3 rounded-[10px] bg-[#141414] border border-[#2A2A2A] text-white text-xs focus:outline-none focus:border-[#C6A15B]"
          />
        </div>

        <button
          type="submit"
          disabled={rating < 1}
          className="w-full h-11 rounded-[10px] bg-[#C6A15B] hover:bg-[#D4B06A] disabled:opacity-40 disabled:cursor-not-allowed text-[#0F0F0F] font-display text-xs font-bold tracking-[0.1em] uppercase cursor-pointer"
        >
          Enviar Avaliação
        </button>
      </form>
    </section>
  );
};
