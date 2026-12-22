import React, { useState } from 'react';
import { Plus, Power, Tag, Trash2 } from 'lucide-react';
import { ModalSheet } from '../ModalSheet';
import { Coupon, CouponType, Service } from '../../types';
import { formatCurrency, formatDateBR, getTodayIso } from '../../utils/storage';

interface AdminCouponsTabProps {
  coupons: Coupon[];
  services: Service[];
  onAddCoupon: (coupon: Omit<Coupon, 'id' | 'usedCount' | 'createdAt' | 'active'>) => void;
  onToggleCouponActive: (id: string) => void;
  onDeleteCoupon: (id: string) => void;
}

export const AdminCouponsTab: React.FC<AdminCouponsTabProps> = ({
  coupons,
  services,
  onAddCoupon,
  onToggleCouponActive,
  onDeleteCoupon,
}) => {
  const [showModal, setShowModal] = useState(false);
  const [code, setCode] = useState('');
  const [type, setType] = useState<CouponType>('percent');
  const [value, setValue] = useState('10');
  const [expiresAt, setExpiresAt] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d.toISOString().slice(0, 10);
  });
  const [maxUses, setMaxUses] = useState('20');
  const [serviceId, setServiceId] = useState('all');
  const [formError, setFormError] = useState('');

  const todayIso = getTodayIso();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const normalizedCode = code.trim().toUpperCase().replace(/\s+/g, '');
    const numericVal = Number(value.replace(',', '.'));
    const numericMaxUses = Math.max(1, parseInt(maxUses, 10) || 1);

    if (normalizedCode.length < 2) {
      setFormError('Digite um código válido (ex: DK10).');
      return;
    }
    if (coupons.some((c) => c.code.toUpperCase() === normalizedCode)) {
      setFormError('Já existe um cupom com este código.');
      return;
    }
    if (Number.isNaN(numericVal) || numericVal <= 0) {
      setFormError('Informe um valor de desconto válido.');
      return;
    }
    if (type === 'percent' && numericVal > 100) {
      setFormError('Desconto percentual deve ser até 100%.');
      return;
    }

    onAddCoupon({
      code: normalizedCode,
      type,
      value: numericVal,
      expiresAt,
      maxUses: numericMaxUses,
      serviceId,
    });

    setCode('');
    setValue('10');
    setMaxUses('20');
    setServiceId('all');
    setShowModal(false);
  };

  const getServiceLabel = (id: string) => {
    if (id === 'all') return 'Todos os serviços';
    return services.find((s) => s.id === id)?.name ?? 'Serviço';
  };

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xs font-semibold tracking-[0.14em] uppercase text-white">
            Cupons ({coupons.length})
          </h2>
          <p className="text-[11px] text-[#8A8A8A] mt-0.5">
            Crie códigos promocionais ou cupons de indicação para aplicar no agendamento.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setFormError('');
            setShowModal(true);
          }}
          className="h-9 px-3.5 rounded-[10px] bg-[#C6A15B] hover:bg-[#D4B06A] text-[#0F0F0F] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5" strokeWidth={2.2} />
          Criar Cupom
        </button>
      </div>

      {coupons.length === 0 ? (
        <div className="card-noir p-8 text-center space-y-2">
          <Tag className="w-6 h-6 text-[#C6A15B]/70 mx-auto" strokeWidth={1.3} />
          <p className="text-xs text-[#A8A8A8]">
            Nenhum cupom cadastrado ainda. Clique em &ldquo;+ Criar Cupom&rdquo;.
          </p>
        </div>
      ) : (
        <div className="card-noir divide-y divide-[#262626] overflow-hidden">
          {coupons.map((c) => {
            const expired = Boolean(c.expiresAt && c.expiresAt < todayIso);
            const exhausted = c.maxUses > 0 && c.usedCount >= c.maxUses;
            const discountText =
              c.type === 'percent' ? `${c.value}% OFF` : `${formatCurrency(c.value)} OFF`;

            return (
              <div
                key={c.id}
                className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-sm font-bold tracking-[0.08em] text-[#C6A15B]">
                      {c.code}
                    </span>
                    <span className="text-xs font-semibold text-white">
                      {discountText}
                    </span>
                    {!c.active && (
                      <span className="px-2 py-0.5 rounded bg-[#262626] text-[10px] text-[#A8A8A8] uppercase">
                        Desativado
                      </span>
                    )}
                    {c.active && expired && (
                      <span className="px-2 py-0.5 rounded bg-red-950/70 text-[10px] text-red-300 uppercase">
                        Vencido
                      </span>
                    )}
                    {c.active && !expired && exhausted && (
                      <span className="px-2 py-0.5 rounded bg-amber-950/70 text-[10px] text-amber-300 uppercase">
                        Esgotado
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#A8A8A8] tabular-nums">
                    Usos: {c.usedCount}/{c.maxUses} · Validade:{' '}
                    {c.expiresAt ? formatDateBR(c.expiresAt) : 'Sem validade'} ·{' '}
                    {getServiceLabel(c.serviceId)}
                  </p>
                  {c.note && (
                    <p className="text-[11px] text-[#8A8A8A]">{c.note}</p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onToggleCouponActive(c.id)}
                    className={`h-8 px-3 rounded-[8px] border text-xs font-medium inline-flex items-center gap-1 cursor-pointer transition-colors ${
                      c.active
                        ? 'border-[#3A3A3A] text-[#A8A8A8] hover:text-white'
                        : 'border-emerald-500/50 text-emerald-400 hover:bg-emerald-500/10'
                    }`}
                  >
                    <Power className="w-3 h-3" />
                    {c.active ? 'Desativar' : 'Ativar'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteCoupon(c.id)}
                    aria-label={`Excluir cupom ${c.code}`}
                    className="h-8 w-8 rounded-[8px] border border-[#2A2A2A] hover:border-red-400 text-[#A8A8A8] hover:text-red-400 flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Coupon Modal */}
      {showModal && (
        <ModalSheet
          title="Criar Cupom"
          titleId="coupon-modal-title"
          onClose={() => setShowModal(false)}
        >
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs text-[#A8A8A8]">
                  Código (ex: DK10, NAGÔ20, AMIGA15)
                </label>
                <input
                  type="text"
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="DK10"
                  className="w-full h-11 px-3.5 rounded-[10px] bg-[#141414] border border-[#2A2A2A] text-white text-sm uppercase tracking-[0.08em] focus:outline-none focus:border-[#C6A15B]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs text-[#A8A8A8]">Tipo</label>
                  <select
                    value={type}
                    onChange={(e) => setType(e.target.value as CouponType)}
                    className="w-full h-11 px-3 rounded-[10px] bg-[#141414] border border-[#2A2A2A] text-white text-xs focus:outline-none focus:border-[#C6A15B]"
                  >
                    <option value="percent">% OFF</option>
                    <option value="fixed">R$ OFF</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs text-[#A8A8A8]">
                    Valor ({type === 'percent' ? '%' : 'R$'})
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    max={type === 'percent' ? 100 : undefined}
                    step="0.01"
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-[10px] bg-[#141414] border border-[#2A2A2A] text-white text-sm tabular-nums focus:outline-none focus:border-[#C6A15B]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs text-[#A8A8A8]">Validade</label>
                  <input
                    type="date"
                    required
                    value={expiresAt}
                    onChange={(e) => setExpiresAt(e.target.value)}
                    className="w-full h-11 px-3 rounded-[10px] bg-[#141414] border border-[#2A2A2A] text-white text-xs tabular-nums focus:outline-none focus:border-[#C6A15B]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs text-[#A8A8A8]">
                    Máximo de usos
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={maxUses}
                    onChange={(e) => setMaxUses(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-[10px] bg-[#141414] border border-[#2A2A2A] text-white text-sm tabular-nums focus:outline-none focus:border-[#C6A15B]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs text-[#A8A8A8]">
                  Serviço aplicável
                </label>
                <select
                  value={serviceId}
                  onChange={(e) => setServiceId(e.target.value)}
                  className="w-full h-11 px-3 rounded-[10px] bg-[#141414] border border-[#2A2A2A] text-white text-xs focus:outline-none focus:border-[#C6A15B]"
                >
                  <option value="all">Todos os serviços</option>
                  {services.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              {formError && (
                <p role="alert" className="text-xs text-red-400">
                  {formError}
                </p>
              )}

              <button
                type="submit"
                className="w-full h-[52px] mb-10 rounded-[12px] bg-[#C9A86A] hover:opacity-90 text-[#121212] font-display text-xs font-semibold tracking-[0.12em] uppercase cursor-pointer"
              >
                Salvar Cupom
              </button>
            </form>
        </ModalSheet>
      )}
    </section>
  );
};
