import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ImagePlus,
  Pencil,
  Plus,
  Star,
  Trash2,
} from 'lucide-react';
import { ModalSheet } from '../ModalSheet';
import {
  GalleryCategory,
  GalleryItem,
  Service,
  ServiceAudience,
} from '../../types';
import {
  compressImageToDataUrl,
  GALLERY_CATEGORIES,
  getAudienceBadge,
} from '../../utils/storage';

interface AdminGalleryTabProps {
  items: GalleryItem[];
  services: Service[];
  onAddItem: (item: Omit<GalleryItem, 'id' | 'createdAt'>) => void;
  onUpdateCategory: (id: string, category: GalleryCategory) => void;
  onUpdateItem: (
    id: string,
    updates: Partial<Omit<GalleryItem, 'id' | 'createdAt'>>
  ) => void;
  onMoveItem: (id: string, direction: 'up' | 'down') => void;
  onToggleFeatured: (id: string) => void;
  onDeleteItem: (id: string) => void;
}

export const AdminGalleryTab: React.FC<AdminGalleryTabProps> = ({
  items,
  services,
  onAddItem,
  onUpdateCategory,
  onUpdateItem,
  onMoveItem,
  onToggleFeatured,
  onDeleteItem,
}) => {
  const [modalMode, setModalMode] = useState<'add' | 'edit' | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [imageData, setImageData] = useState('');
  const [category, setCategory] = useState<GalleryCategory>('Box Braids');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [serviceId, setServiceId] = useState(services[0]?.id ?? '');
  const [audience, setAudience] = useState<ServiceAudience>(
    services[0]?.audience ?? 'feminino'
  );
  const [clientNameInternal, setClientNameInternal] = useState('');
  const [consentGranted, setConsentGranted] = useState(false);
  const [formError, setFormError] = useState('');
  const [isProcessingImage, setIsProcessingImage] = useState(false);

  const resetForm = () => {
    setEditingId(null);
    setImageData('');
    setCategory('Box Braids');
    setTitle('');
    setDescription('');
    setServiceId(services[0]?.id ?? '');
    setAudience(services[0]?.audience ?? 'feminino');
    setClientNameInternal('');
    setConsentGranted(false);
    setFormError('');
  };

  const openAdd = () => {
    resetForm();
    setModalMode('add');
  };

  const openEdit = (item: GalleryItem) => {
    const related = services.find((s) => s.id === item.serviceId);
    setEditingId(item.id);
    setImageData(item.image);
    setCategory(item.category);
    setTitle(item.title);
    setDescription(item.description);
    setServiceId(item.serviceId);
    setAudience(item.audience ?? related?.audience ?? 'feminino');
    setClientNameInternal(item.clientNameInternal);
    setConsentGranted(item.consentGranted);
    setFormError('');
    setModalMode('edit');
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsProcessingImage(true);
    setFormError('');
    try {
      const dataUrl = await compressImageToDataUrl(file);
      setImageData(dataUrl);
    } catch {
      setFormError('Não foi possível carregar a foto. Tente outra imagem.');
    } finally {
      setIsProcessingImage(false);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!consentGranted) {
      setFormError(
        'Marque a autorização da cliente para divulgar essa foto antes de salvar.'
      );
      return;
    }
    if (!imageData) {
      setFormError('Envie uma foto para publicar na galeria.');
      return;
    }
    if (!title.trim()) {
      setFormError('Informe um título para a foto.');
      return;
    }
    if (!serviceId) {
      setFormError('Selecione o serviço relacionado.');
      return;
    }

    if (modalMode === 'edit' && editingId) {
      onUpdateItem(editingId, {
        image: imageData,
        category,
        title: title.trim(),
        description: description.trim(),
        serviceId,
        audience,
        clientNameInternal: clientNameInternal.trim(),
        consentGranted: true,
      });
    } else {
      onAddItem({
        image: imageData,
        category,
        title: title.trim(),
        description: description.trim(),
        serviceId,
        audience,
        clientNameInternal: clientNameInternal.trim(),
        consentGranted: true,
      });
    }

    resetForm();
    setModalMode(null);
  };

  const serviceNameById = (id: string) =>
    services.find((s) => s.id === id)?.name ?? 'Serviço';

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xs font-semibold tracking-[0.14em] uppercase text-white">
            Galeria ({items.length})
          </h2>
          <p className="text-[11px] text-[#A1A1AA] mt-0.5">
            Marque uma foto como &ldquo;Destaque&rdquo; para usar na capa da tela inicial.
          </p>
        </div>

        <button
          type="button"
          onClick={openAdd}
          className="h-9 px-3.5 rounded-[10px] bg-dk-accent hover:opacity-90 text-[#0F0F0F] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5" strokeWidth={2.2} />
          Adicionar Foto
        </button>
      </div>

      {items.length === 0 ? (
        <div className="card-noir p-8 text-center space-y-2">
          <ImagePlus className="w-6 h-6 text-dk-accent opacity-80 mx-auto" strokeWidth={1.3} />
          <p className="text-xs text-[#A8A8A8]">
            Nenhuma foto real adicionada ainda. Clique em &ldquo;+ Adicionar Foto&rdquo;.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((item, index) => (
            <article key={item.id} className="card-noir overflow-hidden flex flex-col">
              <div className="aspect-[4/3] bg-[#141414] overflow-hidden relative">
                <img
                  src={item.image}
                  alt={item.title}
                  className="w-full h-full object-cover"
                />
                {item.featured && (
                  <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] bg-dk-accent text-[#0F0F0F] text-[10px] font-semibold">
                    <Star className="w-2.5 h-2.5 fill-current" />
                    Destaque
                  </span>
                )}
                {item.consentGranted && (
                  <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] bg-[#121212]/90 border border-[#2A2A2E] text-[10px] font-medium text-[#D4D4D8]">
                    <CheckCircle2 className="w-3 h-3 text-[#8BC8A0]" />
                    Autorizada
                  </span>
                )}
              </div>

              <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 min-w-0">
                    {(() => {
                      const related = services.find((s) => s.id === item.serviceId);
                      const badge = getAudienceBadge(item.audience ?? related?.audience);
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
                      {item.title}
                    </p>
                  </div>
                  {item.description && (
                    <p className="text-[11px] text-[#A1A1AA] line-clamp-2">
                      {item.description}
                    </p>
                  )}
                  <p className="text-[11px] text-[#8A8A8A] truncate">
                    Serviço: {serviceNameById(item.serviceId)}
                  </p>
                  <p className="text-[11px] text-dk-accent truncate">
                    Cliente (interno): {item.clientNameInternal || 'Não informado'}
                  </p>
                </div>

                <div className="pt-2.5 border-t border-[#262626] space-y-2">
                  <div className="flex items-center gap-2">
                    <label className="sr-only" htmlFor={`cat-${item.id}`}>
                      Editar categoria
                    </label>
                    <select
                      id={`cat-${item.id}`}
                      value={item.category}
                      onChange={(e) =>
                        onUpdateCategory(item.id, e.target.value as GalleryCategory)
                      }
                      className="flex-1 h-9 px-2.5 rounded-[8px] bg-[#141414] border border-[#2A2A2A] text-white text-xs focus:outline-none focus:border-dk-accent"
                    >
                      {GALLERY_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      disabled={index === 0}
                      onClick={() => onMoveItem(item.id, 'up')}
                      aria-label={`Mover ${item.title} para cima`}
                      className="h-9 w-8 rounded-[8px] border border-[#2A2A2A] text-[#A1A1AA] hover:text-white disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={index === items.length - 1}
                      onClick={() => onMoveItem(item.id, 'down')}
                      aria-label={`Mover ${item.title} para baixo`}
                      className="h-9 w-8 rounded-[8px] border border-[#2A2A2A] text-[#A1A1AA] hover:text-white disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onToggleFeatured(item.id)}
                      className={`flex-1 h-8 px-2.5 rounded-[8px] border text-[11px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                        item.featured
                          ? 'border-dk-accent bg-dk-accent text-[#0F0F0F]'
                          : 'border-[#2A2A2E] text-[#D4D4D8] hover:border-dk-accent'
                      }`}
                    >
                      <Star className={`w-3 h-3 ${item.featured ? 'fill-current' : ''}`} />
                      {item.featured ? 'Na capa' : 'Destaque'}
                    </button>

                    <button
                      type="button"
                      onClick={() => openEdit(item)}
                      className="h-8 px-2.5 rounded-[8px] border border-[#2A2A2E] hover:border-white text-white text-[11px] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Pencil className="w-3 h-3" />
                      Editar
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteItem(item.id)}
                      aria-label={`Excluir foto ${item.title}`}
                      className="h-8 w-8 rounded-[8px] border border-[#2A2A2A] hover:border-red-400 text-[#A8A8A8] hover:text-red-400 flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Add / Edit Photo Modal */}
      {modalMode && (
        <ModalSheet
          title={modalMode === 'edit' ? 'Editar Foto' : 'Adicionar Foto'}
          titleId="gallery-modal-title"
          onClose={() => setModalMode(null)}
        >
            <form onSubmit={handleSave} className="space-y-4">
              {/* Photo Upload / Swap */}
              <div className="space-y-2">
                <label className="block text-xs text-[#A8A8A8]">Foto</label>
                {imageData ? (
                  <div className="relative aspect-[4/3] rounded-[10px] overflow-hidden bg-[#141414] border border-[#2A2A2A]">
                    <img
                      src={imageData}
                      alt="Prévia"
                      className="w-full h-full object-cover"
                    />
                    <label className="absolute top-2 right-2 h-7 px-2.5 rounded-[6px] bg-black/80 hover:bg-black text-white text-[11px] inline-flex items-center cursor-pointer">
                      {isProcessingImage ? 'Trocando...' : 'Trocar foto'}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleFileChange}
                        className="sr-only"
                      />
                    </label>
                  </div>
                ) : (
                  <label className="flex flex-col items-center justify-center gap-2 h-32 rounded-[10px] border border-dashed border-[#3A3A3A] hover:border-dk-accent bg-[#141414] cursor-pointer transition-colors">
                    <ImagePlus className="w-6 h-6 text-dk-accent" strokeWidth={1.4} />
                    <span className="text-xs text-[#A8A8A8]">
                      {isProcessingImage ? 'Processando foto...' : 'Toque para escolher foto'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileChange}
                      className="sr-only"
                    />
                  </label>
                )}
              </div>

              {/* Category + Related Service */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs text-[#A8A8A8]">Categoria</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as GalleryCategory)}
                    className="w-full h-11 px-3 rounded-[10px] bg-[#141414] border border-[#2A2A2A] text-white text-xs focus:outline-none focus:border-dk-accent"
                  >
                    {GALLERY_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs text-[#A8A8A8]">
                    Serviço relacionado
                  </label>
                  <select
                    value={serviceId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setServiceId(nextId);
                      const match = services.find((s) => s.id === nextId);
                      if (match?.audience) setAudience(match.audience);
                    }}
                    className="w-full h-11 px-3 rounded-[10px] bg-[#141414] border border-[#2A2A2A] text-white text-xs focus:outline-none focus:border-dk-accent"
                  >
                    {services.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs text-[#A8A8A8]">Público</label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'feminino', label: 'Feminino' },
                      { id: 'masculino', label: 'Masculino' },
                      { id: 'unissex', label: 'Unissex' },
                    ] as Array<{ id: ServiceAudience; label: string }>
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setAudience(opt.id)}
                      className={`h-9 rounded-[8px] border text-xs font-semibold cursor-pointer transition-colors ${
                        audience === opt.id
                          ? 'bg-dk-accent border-dk-accent text-[#0F0F0F]'
                          : 'bg-[#141414] border-[#2A2A2A] text-[#A8A8A8] hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Title */}
              <div className="space-y-1.5">
                <label className="block text-xs text-[#A8A8A8]">Título</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ex: Box Braids Ruiva"
                  className="w-full h-11 px-3.5 rounded-[10px] bg-[#141414] border border-[#2A2A2A] text-white text-sm focus:outline-none focus:border-dk-accent"
                />
              </div>

              {/* Description */}
              <div className="space-y-1.5">
                <label className="block text-xs text-[#A8A8A8]">Descrição curta</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Ex: Acabamento leve e comprimento médio."
                  className="w-full p-3 rounded-[10px] bg-[#141414] border border-[#2A2A2A] text-white text-xs focus:outline-none focus:border-dk-accent"
                />
              </div>

              {/* Internal Client Name */}
              <div className="space-y-1.5">
                <label className="block text-xs text-[#A8A8A8]">
                  Nome da cliente (controle interno — não aparece para outras clientes)
                </label>
                <input
                  type="text"
                  value={clientNameInternal}
                  onChange={(e) => setClientNameInternal(e.target.value)}
                  placeholder="Ex: Camila Oliveira"
                  className="w-full h-11 px-3.5 rounded-[10px] bg-[#141414] border border-[#2A2A2A] text-white text-sm focus:outline-none focus:border-dk-accent"
                />
              </div>

              {/* Mandatory Consent Checkbox */}
              <label className="flex items-start gap-2.5 p-3 rounded-[10px] bg-[#141414] border border-[#2A2A2E] cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentGranted}
                  onChange={(e) => {
                    setConsentGranted(e.target.checked);
                    if (e.target.checked) setFormError('');
                  }}
                  className="mt-0.5 w-4 h-4 accent-[#C6A15B] shrink-0"
                />
                <span className="text-xs text-white leading-snug">
                  Tenho autorização da cliente para divulgar essa foto
                  <span className="block text-[10px] text-dk-accent mt-0.5">
                    Obrigatório para salvar na galeria
                  </span>
                </span>
              </label>

              {formError && (
                <p role="alert" className="text-xs text-red-400">
                  {formError}
                </p>
              )}

              <button
                type="submit"
                disabled={!consentGranted || isProcessingImage}
                className="w-full h-[52px] mb-10 rounded-[12px] bg-dk-accent hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed text-[#121212] font-display text-xs font-semibold tracking-[0.12em] uppercase cursor-pointer"
              >
                {modalMode === 'edit' ? 'Salvar Alterações' : 'Salvar Foto'}
              </button>
            </form>
        </ModalSheet>
      )}
    </section>
  );
};

