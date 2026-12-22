import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Eye,
  EyeOff,
  Pencil,
  Plus,
  Upload,
} from 'lucide-react';
import { ModalSheet } from '../ModalSheet';
import { BraidCategory, Service, ServiceAudience } from '../../types';
import { parseFlexiblePrice } from '../../data/defaultSettings';
import {
  formatCurrency,
  getAudienceBadge,
  SERVICE_CATEGORIES_FORM,
} from '../../utils/storage';
import { ServiceArtwork } from '../ServiceArtwork';

interface AdminServicesTabProps {
  services: Service[];
  categoryLabels?: Record<string, string>;
  onAddService: (service: Omit<Service, 'id' | 'rating'>) => void;
  onUpdateService: (serviceId: string, updates: Partial<Omit<Service, 'id'>>) => void;
  onToggleServiceActive: (serviceId: string) => void;
  onMoveService: (serviceId: string, direction: 'up' | 'down') => void;
  onDuplicateService: (service: Service) => void;
}

export const AdminServicesTab: React.FC<AdminServicesTabProps> = ({
  services,
  categoryLabels,
  onAddService,
  onUpdateService,
  onToggleServiceActive,
  onMoveService,
  onDuplicateService,
}) => {
  const [modalMode, setModalMode] = useState<'add' | 'edit' | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [category, setCategory] = useState<BraidCategory>('Box Braids');
  const [price, setPrice] = useState('');
  const [duration, setDuration] = useState('3h');
  const [description, setDescription] = useState('');
  const [image, setImage] = useState('');
  const [audience, setAudience] = useState<ServiceAudience>('feminino');
  const [priceError, setPriceError] = useState('');

  const getCategoryLabel = (cat: string) => categoryLabels?.[cat]?.trim() || cat;

  const openAdd = () => {
    setModalMode('add');
    setEditingId(null);
    setName('');
    setCategory('Box Braids');
    setPrice('');
    setDuration('3h');
    setDescription('');
    setImage('');
    setAudience('feminino');
    setPriceError('');
  };

  const openEdit = (service: Service) => {
    setModalMode('edit');
    setEditingId(service.id);
    setName(service.name);
    setCategory(service.category);
    setPrice(String(service.price).replace('.', ','));
    setDuration(service.duration);
    setDescription(service.description);
    setImage(service.image ?? '');
    setAudience(service.audience ?? 'feminino');
    setPriceError('');
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImage(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPriceError('');
    const numericPrice = parseFlexiblePrice(price);
    if (!name.trim()) return;
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      setPriceError('Informe um preço válido (ex: 199,90).');
      return;
    }

    const cleanImage = image.trim() || undefined;

    if (modalMode === 'edit' && editingId) {
      onUpdateService(editingId, {
        name: name.trim(),
        category,
        price: numericPrice,
        duration: duration.trim() || '3h',
        description: description.trim() || 'Atendimento personalizado.',
        image: cleanImage,
        audience,
      });
    } else {
      onAddService({
        name: name.trim(),
        category,
        price: numericPrice,
        duration: duration.trim() || '3h',
        description: description.trim() || 'Atendimento personalizado.',
        image: cleanImage,
        artwork: 'custom',
        active: true,
        audience,
      });
    }

    setModalMode(null);
    setEditingId(null);
  };

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xs font-semibold tracking-[0.14em] uppercase text-white">
            Serviços ({services.length})
          </h2>
          <p className="text-[11px] text-[#A1A1AA] mt-0.5">
            Use as setas para mudar a ordem exibida para a cliente.
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="h-9 px-3.5 rounded-[10px] bg-dk-accent hover:opacity-90 text-[#0F0F0F] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5" strokeWidth={2} />
          Adicionar Serviço
        </button>
      </div>

      <div className="card-noir divide-y divide-[#262626] overflow-hidden">
        {services.map((service, index) => {
          const isActive = service.active !== false;
          const isFirst = index === 0;
          const isLast = index === services.length - 1;
          return (
            <div
              key={service.id}
              className={`px-4 py-4 sm:px-5 flex flex-col gap-3 ${
                isActive ? '' : 'opacity-60'
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-12 h-12 rounded-[8px] overflow-hidden shrink-0 bg-[#121212]">
                    <ServiceArtwork
                      name={service.name}
                      image={service.image}
                      artwork={service.artwork}
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 min-w-0">
                      {(() => {
                        const badge = getAudienceBadge(service.audience);
                        return (
                          <span
                            title={badge.title}
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded-[5px] shrink-0 ${badge.className}`}
                          >
                            {badge.label}
                          </span>
                        );
                      })()}
                      <p className="font-display text-sm font-semibold text-white truncate">
                        {service.name}
                      </p>
                      {!isActive && (
                        <span className="text-[10px] uppercase tracking-[0.06em] px-1.5 py-0.5 rounded bg-white/10 text-[#A8A8A8] shrink-0">
                          Inativo
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#A8A8A8] font-light truncate">
                      {getCategoryLabel(service.category)} · {service.duration} ·{' '}
                      <span className="text-dk-accent font-medium tabular-nums">
                        {formatCurrency(service.price)}
                      </span>
                    </p>
                  </div>
                </div>

                {/* Order arrows */}
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={isFirst}
                    onClick={() => onMoveService(service.id, 'up')}
                    aria-label={`Mover ${service.name} para cima`}
                    className="w-8 h-8 rounded-[8px] border border-[#2A2A2E] text-[#A1A1AA] hover:text-white hover:border-[#4A4A50] disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center cursor-pointer"
                  >
                    <ArrowUp className="w-3.5 h-3.5" strokeWidth={1.6} />
                  </button>
                  <button
                    type="button"
                    disabled={isLast}
                    onClick={() => onMoveService(service.id, 'down')}
                    aria-label={`Mover ${service.name} para baixo`}
                    className="w-8 h-8 rounded-[8px] border border-[#2A2A2E] text-[#A1A1AA] hover:text-white hover:border-[#4A4A50] disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center cursor-pointer"
                  >
                    <ArrowDown className="w-3.5 h-3.5" strokeWidth={1.6} />
                  </button>
                </div>
              </div>

              <div className="flex items-center flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => openEdit(service)}
                  className="h-8 px-3 rounded-[8px] border border-[#3A3A3A] hover:border-white text-white text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Pencil className="w-3 h-3" strokeWidth={1.5} />
                  Editar
                </button>
                <button
                  type="button"
                  onClick={() => onDuplicateService(service)}
                  className="h-8 px-3 rounded-[8px] border border-[#3A3A3A] hover:border-dk-accent text-[#D4D4D8] hover:text-white text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Copy className="w-3 h-3" strokeWidth={1.5} />
                  Duplicar
                </button>
                <button
                  type="button"
                  onClick={() => onToggleServiceActive(service.id)}
                  className="h-8 px-3 rounded-[8px] border border-[#3A3A3A] hover:border-dk-accent text-[#A8A8A8] hover:text-white text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {isActive ? (
                    <>
                      <EyeOff className="w-3 h-3" strokeWidth={1.5} />
                      Desativar
                    </>
                  ) : (
                    <>
                      <Eye className="w-3 h-3 text-dk-accent" strokeWidth={1.5} />
                      Ativar
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add / Edit Service Modal */}
      {modalMode && (
        <ModalSheet
          title={modalMode === 'edit' ? 'Editar Serviço' : 'Adicionar Serviço'}
          titleId="service-modal-title"
          onClose={() => setModalMode(null)}
        >
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs text-[#A8A8A8]">Nome</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex: Goddess Braids"
                  className="w-full h-11 px-3.5 rounded-[10px] bg-[#141414] border border-[#2A2A2A] text-white text-sm focus:outline-none focus:border-dk-accent"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs text-[#A8A8A8]">
                    Preço (R$)
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    required
                    value={price}
                    onChange={(e) => {
                      setPrice(e.target.value);
                      if (priceError) setPriceError('');
                    }}
                    placeholder="Ex: 199,90"
                    className="w-full h-11 px-3.5 rounded-[10px] bg-[#141414] border border-[#2A2A2A] text-white text-sm tabular-nums focus:outline-none focus:border-dk-accent"
                  />
                  {priceError && (
                    <p className="text-[11px] text-red-400">{priceError}</p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs text-[#A8A8A8]">Duração</label>
                  <input
                    type="text"
                    required
                    value={duration}
                    onChange={(e) => setDuration(e.target.value)}
                    placeholder="Ex: 4h ou 2h30"
                    className="w-full h-11 px-3.5 rounded-[10px] bg-[#141414] border border-[#2A2A2A] text-white text-sm focus:outline-none focus:border-dk-accent"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs text-[#A8A8A8]">Categoria</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as BraidCategory)}
                  className="w-full h-11 px-3.5 rounded-[10px] bg-[#141414] border border-[#2A2A2A] text-white text-sm focus:outline-none focus:border-dk-accent"
                >
                  {SERVICE_CATEGORIES_FORM.map((cat) => (
                    <option key={cat} value={cat}>
                      {getCategoryLabel(cat)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs text-[#A8A8A8]">
                  Público (obrigatório)
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'feminino', label: 'Feminino' },
                      { id: 'masculino', label: 'Masculino' },
                      { id: 'unissex', label: 'Unissex' },
                    ] as Array<{ id: ServiceAudience; label: string }>
                  ).map((opt) => {
                    const selected = audience === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setAudience(opt.id)}
                        className={`h-10 rounded-[10px] border text-xs font-semibold transition-colors cursor-pointer ${
                          selected
                            ? 'bg-dk-accent border-dk-accent text-[#0F0F0F]'
                            : 'bg-[#141414] border-[#2A2A2A] text-[#A8A8A8] hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs text-[#A8A8A8]">Descrição</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Detalhes do modelo"
                  className="w-full p-3 rounded-[10px] bg-[#141414] border border-[#2A2A2A] text-white text-sm focus:outline-none focus:border-dk-accent"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-xs text-[#A8A8A8]">
                  Foto (link ou enviar imagem)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={image}
                    onChange={(e) => setImage(e.target.value)}
                    placeholder="URL da imagem ou use o botão ao lado"
                    className="flex-1 h-10 px-3 rounded-[10px] bg-[#141414] border border-[#2A2A2A] text-white text-xs focus:outline-none focus:border-dk-accent"
                  />
                  <label className="h-10 px-3 rounded-[10px] border border-[#3A3A3A] hover:border-dk-accent text-white text-xs inline-flex items-center gap-1.5 cursor-pointer shrink-0">
                    <Upload className="w-3.5 h-3.5" />
                    Foto
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <button
                type="submit"
                className="w-full h-[52px] mb-10 rounded-[12px] bg-dk-accent hover:opacity-90 text-[#121212] font-display text-xs font-semibold tracking-[0.12em] uppercase cursor-pointer"
              >
                {modalMode === 'edit' ? 'Salvar Alterações' : 'Salvar Serviço'}
              </button>
            </form>
        </ModalSheet>
      )}
    </section>
  );
};

