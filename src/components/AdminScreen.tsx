import { useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Copy,
  ImagePlus,
  KeyRound,
  Lock,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  BusinessSettings,
  CountryMode,
  FREE_MAX_CATEGORIES,
  FREE_MAX_PRODUCTS,
  PremiumState,
  Product,
} from '../types';
import { compressImageFile } from '../lib/image';
import { generateActivationCode, resolveEffectiveCountry } from '../lib/license';
import { formatMoney } from '../lib/whatsapp';
import { ProductImage } from './ProductImage';

interface AdminScreenProps {
  products: Product[];
  settings: BusinessSettings;
  premium: PremiumState;
  initialTab?: 'products' | 'settings';
  onSaveProduct: (product: Product) => Promise<void>;
  onDeleteProduct: (productId: string) => Promise<void>;
  onUpdateSettings: (next: BusinessSettings) => void;
  onLockAdmin: () => void;
  onGoToPremium: () => void;
}

type AdminTab = 'products' | 'settings';

export function AdminScreen({
  products,
  settings,
  premium,
  initialTab = 'products',
  onSaveProduct,
  onDeleteProduct,
  onUpdateSettings,
  onLockAdmin,
  onGoToPremium,
}: AdminScreenProps) {
  const [tab, setTab] = useState<AdminTab>(initialTab);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Product form state
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [imageDataUrl, setImageDataUrl] = useState('');
  const [imageSizeKb, setImageSizeKb] = useState<number | undefined>(undefined);
  const [formError, setFormError] = useState('');
  const [compressing, setCompressing] = useState(false);

  const galleryInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  // Settings form state
  const [draftSettings, setDraftSettings] = useState<BusinessSettings>(settings);
  const [settingsSavedMsg, setSettingsSavedMsg] = useState('');
  const [generatedCode, setGeneratedCode] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);

  const existingCategories = useMemo(
    () => Array.from(new Set(products.map((p) => p.category.trim()).filter(Boolean))),
    [products]
  );

  const isFreeLimitReached = !premium.isUnlocked && products.length >= FREE_MAX_PRODUCTS;

  const openNewForm = () => {
    if (isFreeLimitReached) return;
    setEditingProduct(null);
    setName('');
    setPrice('');
    setCategory(existingCategories[0] ?? 'Artesanía');
    setDescription('');
    setImageDataUrl('');
    setImageSizeKb(undefined);
    setFormError('');
    setIsFormOpen(true);
  };

  const openEditForm = (product: Product) => {
    setEditingProduct(product);
    setName(product.name);
    setPrice(String(product.price));
    setCategory(product.category);
    setDescription(product.description);
    setImageDataUrl(product.imageDataUrl);
    setImageSizeKb(product.imageSizeKb);
    setFormError('');
    setIsFormOpen(true);
  };

  const closeForm = () => {
    setIsFormOpen(false);
    setEditingProduct(null);
    setFormError('');
  };

  const handleImagePick = async (file?: File) => {
    if (!file) return;
    setFormError('');
    setCompressing(true);
    try {
      const result = await compressImageFile(file, 720, 0.74);
      setImageDataUrl(result.dataUrl);
      setImageSizeKb(result.sizeKb);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'No se pudo cargar la foto.');
    } finally {
      setCompressing(false);
    }
  };

  const handleProductSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const cleanName = name.trim();
    const numericPrice = Number(price.replace(',', '.'));
    const cleanCategory = category.trim() || 'Artesanía';

    if (!cleanName) {
      setFormError('Escribe el nombre del producto.');
      return;
    }
    if (!Number.isFinite(numericPrice) || numericPrice < 0) {
      setFormError('Introduce un precio válido.');
      return;
    }

    if (!editingProduct && !premium.isUnlocked && products.length >= FREE_MAX_PRODUCTS) {
      setFormError(
        `El plan Gratis permite hasta ${FREE_MAX_PRODUCTS} productos. Activa Premium para añadir más.`
      );
      return;
    }

    // Enforce 1-category limit on Free plan
    if (!premium.isUnlocked) {
      const nextCategories = new Set(
        products
          .filter((p) => p.id !== editingProduct?.id)
          .map((p) => p.category.trim())
          .filter(Boolean)
      );
      nextCategories.add(cleanCategory);
      if (nextCategories.size > FREE_MAX_CATEGORIES) {
        setFormError(
          `El plan Gratis permite ${FREE_MAX_CATEGORIES} categoría. Usa "${existingCategories[0] ?? 'Artesanía'}" o activa Premium para categorías ilimitadas.`
        );
        return;
      }
    }

    const nextProduct: Product = {
      id: editingProduct ? editingProduct.id : `prod-${Date.now()}`,
      name: cleanName,
      price: numericPrice,
      category: cleanCategory,
      description: description.trim(),
      imageDataUrl,
      imageSizeKb,
      createdAt: editingProduct ? editingProduct.createdAt : Date.now(),
    };

    await onSaveProduct(nextProduct);
    closeForm();
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    const normalizedPin = draftSettings.adminPin.replace(/\D/g, '').slice(0, 4);
    if (normalizedPin.length !== 4) {
      setSettingsSavedMsg('El PIN debe tener exactamente 4 dígitos.');
      return;
    }
    const cleanSettings: BusinessSettings = {
      ...draftSettings,
      businessName: draftSettings.businessName.trim() || 'Mi Comercio',
      whatsappPhone: draftSettings.whatsappPhone.trim(),
      currency: draftSettings.currency.trim().toUpperCase() || 'USD',
      adminPin: normalizedPin,
      paypalUrl: draftSettings.paypalUrl.trim() || 'https://paypal.me/tu-negocio',
      cubaCardNumber: draftSettings.cubaCardNumber.trim(),
      cubaPaymentPhone: draftSettings.cubaPaymentPhone.trim(),
      cubaInstructions: draftSettings.cubaInstructions.trim(),
    };
    setDraftSettings(cleanSettings);
    onUpdateSettings(cleanSettings);
    setSettingsSavedMsg('Ajustes guardados localmente.');
    setTimeout(() => setSettingsSavedMsg(''), 2800);
  };

  const handleGenerateCode = () => {
    setGeneratedCode(generateActivationCode());
    setCopiedCode(false);
  };

  const handleCopyGenerated = async () => {
    if (!generatedCode) return;
    try {
      await navigator.clipboard.writeText(generatedCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // clipboard blocked in some environments
    }
  };

  const effectiveCountry = resolveEffectiveCountry(draftSettings.countryOverride);

  return (
    <div className="animate-gentle-in max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-28 md:pb-16">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-stone-200/80">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-stone-900">
            Administración
          </h1>
          <p className="mt-1 text-sm text-stone-600">
            {premium.isUnlocked
              ? 'Plan Premium activo · Productos y categorías ilimitados'
              : `Plan Gratis · ${products.length} de ${FREE_MAX_PRODUCTS} productos · ${existingCategories.length} de ${FREE_MAX_CATEGORIES} categoría`}
          </p>
        </div>

        <button
          type="button"
          onClick={onLockAdmin}
          className="min-h-[40px] px-4 rounded-xl bg-[#F3F1EC] text-stone-700 hover:bg-stone-200/80 text-sm font-medium inline-flex items-center justify-center gap-2 self-start sm:self-auto cursor-pointer whitespace-nowrap"
        >
          <Lock className="w-4 h-4" />
          <span>Bloquear</span>
        </button>
      </div>

      <div className="mt-5 flex items-center justify-between gap-3 flex-wrap">
        <div
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#F3F1EC]"
          role="tablist"
          aria-label="Secciones de administración"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'products'}
            onClick={() => setTab('products')}
            className={`min-h-[40px] px-4 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'products' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            Productos ({products.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'settings'}
            onClick={() => {
              setDraftSettings(settings);
              setTab('settings');
            }}
            className={`min-h-[40px] px-4 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'settings' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            Ajustes y Pagos
          </button>
        </div>

        {tab === 'products' && (
          <button
            type="button"
            onClick={isFreeLimitReached ? onGoToPremium : openNewForm}
            className="min-h-[44px] px-4 rounded-xl bg-[#1B5E42] text-white text-sm font-semibold hover:bg-[#144832] transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>{isFreeLimitReached ? 'Pasar a Premium' : 'Añadir producto'}</span>
          </button>
        )}
      </div>

      {tab === 'products' ? (
        <div className="mt-6">
          {!premium.isUnlocked && (
            <div className="mb-5 rounded-2xl bg-[#F3F1EC] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-sm text-stone-700 leading-relaxed">
                Usas <span className="font-semibold tabular-nums">{products.length}/{FREE_MAX_PRODUCTS}</span>{' '}
                productos en el plan Gratis (1 categoría). Desbloquea productos, categorías y mensaje
                personalizado con Premium.
              </p>
              <button
                type="button"
                onClick={onGoToPremium}
                className="min-h-[40px] px-4 rounded-xl bg-white text-[#1B5E42] border border-stone-200 text-sm font-semibold hover:bg-emerald-50/50 whitespace-nowrap self-start sm:self-auto cursor-pointer"
              >
                Ver Premium
              </button>
            </div>
          )}

          {products.length === 0 ? (
            <div className="rounded-2xl bg-white border border-stone-200/80 p-10 text-center">
              <p className="font-display text-xl text-stone-900">Aún no hay productos</p>
              <p className="mt-1.5 text-sm text-stone-600">
                Pulsa “Añadir producto” para subir tu primer artículo con foto.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {products.map((product) => (
                <div
                  key={product.id}
                  className="flex flex-col sm:flex-row sm:items-center gap-3.5 p-3.5 sm:p-4 rounded-2xl bg-white border border-stone-200/80"
                >
                  <div className="flex items-center gap-3.5 flex-1 min-w-0">
                    <div className="w-16 h-16 sm:w-20 sm:h-16 rounded-xl overflow-hidden bg-[#F3F1EC] shrink-0">
                      <ProductImage
                        src={product.imageDataUrl}
                        alt={product.name}
                        className="w-full h-full"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h2 className="text-sm sm:text-base font-semibold text-stone-900 truncate">
                        {product.name}
                      </h2>
                      <p className="text-xs text-stone-500 mt-0.5 truncate">
                        {product.category}
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span className="tabular-nums font-medium text-stone-800">
                          {formatMoney(product.price, settings.currency)}
                        </span>
                        {product.imageSizeKb ? (
                          <>
                            <span className="mx-1.5" aria-hidden="true">·</span>
                            <span className="tabular-nums">Foto {product.imageSizeKb} KB</span>
                          </>
                        ) : null}
                      </p>
                      {product.description && (
                        <p className="text-xs text-stone-500 truncate mt-0.5">
                          {product.description}
                        </p>
                      )}
                    </div>
                  </div>

                  {confirmDeleteId === product.id ? (
                    <div className="flex items-center gap-2 self-end sm:self-center">
                      <span className="text-xs font-medium text-red-700 mr-1">¿Eliminar?</span>
                      <button
                        type="button"
                        onClick={async () => {
                          await onDeleteProduct(product.id);
                          setConfirmDeleteId(null);
                        }}
                        className="min-h-[38px] px-3 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 cursor-pointer"
                      >
                        Sí, borrar
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="min-h-[38px] px-3 rounded-lg bg-[#F3F1EC] text-stone-700 text-xs font-medium hover:bg-stone-200 cursor-pointer"
                      >
                        Cancelar
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditForm(product)}
                        className="min-h-[40px] px-3.5 rounded-xl bg-[#F3F1EC] text-stone-800 hover:bg-stone-200/80 text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Editar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(product.id)}
                        aria-label={`Eliminar ${product.name}`}
                        className="w-10 h-10 rounded-xl text-stone-400 hover:text-red-600 hover:bg-red-50 flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <form onSubmit={handleSaveSettings} className="mt-6 space-y-6 max-w-3xl">
          <section className="rounded-2xl bg-white border border-stone-200/80 p-5 sm:p-6 space-y-4">
            <h2 className="font-display text-xl font-semibold text-stone-900">
              Datos del comercio
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="setting-business-name"
                  className="block text-sm font-medium text-stone-700 mb-1.5"
                >
                  Nombre del comercio
                </label>
                <input
                  id="setting-business-name"
                  type="text"
                  value={draftSettings.businessName}
                  onChange={(e) =>
                    setDraftSettings((prev) => ({ ...prev, businessName: e.target.value }))
                  }
                  className="w-full h-11 px-3.5 rounded-xl bg-[#FAF9F6] border border-stone-200 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#1B5E42]/25 focus:border-[#1B5E42]"
                />
              </div>

              <div>
                <label
                  htmlFor="setting-whatsapp"
                  className="block text-sm font-medium text-stone-700 mb-1.5"
                >
                  Número de WhatsApp (con código de país)
                </label>
                <input
                  id="setting-whatsapp"
                  type="tel"
                  value={draftSettings.whatsappPhone}
                  onChange={(e) =>
                    setDraftSettings((prev) => ({ ...prev, whatsappPhone: e.target.value }))
                  }
                  placeholder="Ej: 5351234567 o 34600112233"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#FAF9F6] border border-stone-200 text-sm text-stone-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-[#1B5E42]/25 focus:border-[#1B5E42]"
                />
              </div>

              <div>
                <label
                  htmlFor="setting-currency"
                  className="block text-sm font-medium text-stone-700 mb-1.5"
                >
                  Moneda
                </label>
                <input
                  id="setting-currency"
                  type="text"
                  maxLength={6}
                  value={draftSettings.currency}
                  onChange={(e) =>
                    setDraftSettings((prev) => ({ ...prev, currency: e.target.value }))
                  }
                  placeholder="USD, CUP, EUR, MXN"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#FAF9F6] border border-stone-200 text-sm text-stone-900 uppercase focus:outline-none focus:ring-2 focus:ring-[#1B5E42]/25 focus:border-[#1B5E42]"
                />
              </div>

              <div>
                <label
                  htmlFor="setting-pin"
                  className="block text-sm font-medium text-stone-700 mb-1.5"
                >
                  PIN de administración (4 dígitos)
                </label>
                <input
                  id="setting-pin"
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  value={draftSettings.adminPin}
                  onChange={(e) =>
                    setDraftSettings((prev) => ({
                      ...prev,
                      adminPin: e.target.value.replace(/\D/g, '').slice(0, 4),
                    }))
                  }
                  className="w-full h-11 px-3.5 rounded-xl bg-[#FAF9F6] border border-stone-200 text-sm text-stone-900 font-mono tracking-widest focus:outline-none focus:ring-2 focus:ring-[#1B5E42]/25 focus:border-[#1B5E42]"
                />
              </div>
            </div>

            <div className="pt-2">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label
                  htmlFor="setting-order-template"
                  className="text-sm font-medium text-stone-700"
                >
                  Plantilla del mensaje de pedido
                </label>
                {!premium.isUnlocked && (
                  <button
                    type="button"
                    onClick={onGoToPremium}
                    className="text-xs font-semibold text-[#1B5E42] hover:underline cursor-pointer"
                  >
                    Solo Premium
                  </button>
                )}
              </div>
              <textarea
                id="setting-order-template"
                rows={4}
                disabled={!premium.isUnlocked}
                value={draftSettings.customOrderTemplate}
                onChange={(e) =>
                  setDraftSettings((prev) => ({ ...prev, customOrderTemplate: e.target.value }))
                }
                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm leading-relaxed resize-none ${
                  premium.isUnlocked
                    ? 'bg-[#FAF9F6] border-stone-200 text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#1B5E42]/25 focus:border-[#1B5E42]'
                    : 'bg-stone-100 border-stone-200 text-stone-400 cursor-not-allowed'
                }`}
              />
              <p className="mt-1.5 text-xs text-stone-500">
                Variables disponibles: <code className="font-mono">{'{negocio}'}</code>,{' '}
                <code className="font-mono">{'{items}'}</code>,{' '}
                <code className="font-mono">{'{total}'}</code>,{' '}
                <code className="font-mono">{'{nota}'}</code>
              </p>
            </div>
          </section>

          <section className="rounded-2xl bg-white border border-stone-200/80 p-5 sm:p-6 space-y-4">
            <div>
              <h2 className="font-display text-xl font-semibold text-stone-900">Pagos</h2>
              <p className="mt-1 text-sm text-stone-600">
                Configura el método manual de cobro según el país del cliente y prueba ambos flujos.
              </p>
            </div>

            <div>
              <label
                htmlFor="setting-country"
                className="block text-sm font-medium text-stone-700 mb-1.5"
              >
                País simulado para pruebas / selector manual
              </label>
              <select
                id="setting-country"
                value={draftSettings.countryOverride}
                onChange={(e) =>
                  setDraftSettings((prev) => ({
                    ...prev,
                    countryOverride: e.target.value as CountryMode,
                  }))
                }
                className="w-full h-11 px-3.5 rounded-xl bg-[#FAF9F6] border border-stone-200 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#1B5E42]/25 focus:border-[#1B5E42]"
              >
                <option value="auto">Automático (detectar con locale del dispositivo)</option>
                <option value="CU">Cuba (CU) — Transferencia por tarjeta + captura WhatsApp</option>
                <option value="OTHER">Internacional (No Cuba) — Enlace PayPal</option>
              </select>
              <p className="mt-1.5 text-xs text-stone-500">
                Flujo activo actualmente: {effectiveCountry.isCuba ? 'Cuba (CU)' : 'Internacional'} ·{' '}
                {effectiveCountry.sourceLabel}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label
                  htmlFor="setting-paypal"
                  className="block text-sm font-medium text-stone-700 mb-1.5"
                >
                  Enlace de PayPal (para fuera de Cuba)
                </label>
                <input
                  id="setting-paypal"
                  type="url"
                  value={draftSettings.paypalUrl}
                  onChange={(e) =>
                    setDraftSettings((prev) => ({ ...prev, paypalUrl: e.target.value }))
                  }
                  placeholder="https://paypal.me/tu-negocio"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#FAF9F6] border border-stone-200 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#1B5E42]/25 focus:border-[#1B5E42]"
                />
              </div>

              <div>
                <label
                  htmlFor="setting-cuba-card"
                  className="block text-sm font-medium text-stone-700 mb-1.5"
                >
                  Número de tarjeta (Cuba)
                </label>
                <input
                  id="setting-cuba-card"
                  type="text"
                  value={draftSettings.cubaCardNumber}
                  onChange={(e) =>
                    setDraftSettings((prev) => ({ ...prev, cubaCardNumber: e.target.value }))
                  }
                  placeholder="9225 9598 1234 5678"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#FAF9F6] border border-stone-200 text-sm text-stone-900 font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#1B5E42]/25 focus:border-[#1B5E42]"
                />
              </div>

              <div>
                <label
                  htmlFor="setting-cuba-phone"
                  className="block text-sm font-medium text-stone-700 mb-1.5"
                >
                  Teléfono para capturas (Cuba)
                </label>
                <input
                  id="setting-cuba-phone"
                  type="tel"
                  value={draftSettings.cubaPaymentPhone}
                  onChange={(e) =>
                    setDraftSettings((prev) => ({ ...prev, cubaPaymentPhone: e.target.value }))
                  }
                  placeholder="5350000000"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#FAF9F6] border border-stone-200 text-sm text-stone-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-[#1B5E42]/25 focus:border-[#1B5E42]"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="setting-cuba-instructions"
                  className="block text-sm font-medium text-stone-700 mb-1.5"
                >
                  Instrucciones de transferencia (Cuba)
                </label>
                <textarea
                  id="setting-cuba-instructions"
                  rows={2}
                  value={draftSettings.cubaInstructions}
                  onChange={(e) =>
                    setDraftSettings((prev) => ({ ...prev, cubaInstructions: e.target.value }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-stone-200 text-sm text-stone-900 resize-none focus:outline-none focus:ring-2 focus:ring-[#1B5E42]/25 focus:border-[#1B5E42]"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-stone-200/80">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-stone-900 flex items-center gap-1.5">
                    <KeyRound className="w-4 h-4 text-[#1B5E42]" />
                    <span>Emitir código de activación (uso del administrador)</span>
                  </h3>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Genera un código válido en formato XXXX-XXXX con dígito de control para entregar
                    al cliente tras verificar su pago.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleGenerateCode}
                  className="min-h-[40px] px-4 rounded-xl bg-[#F3F1EC] text-stone-800 hover:bg-stone-200 text-sm font-medium whitespace-nowrap self-start sm:self-auto cursor-pointer"
                >
                  Generar código
                </button>
              </div>

              {generatedCode && (
                <div className="mt-3 p-3.5 rounded-xl bg-[#EBF2EE] flex items-center justify-between gap-3">
                  <span className="font-mono text-lg font-semibold tracking-wider text-[#144832] tabular-nums">
                    {generatedCode}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyGenerated}
                    className="min-h-[38px] px-3 rounded-lg bg-white text-[#144832] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedCode ? 'Copiado' : 'Copiar'}</span>
                  </button>
                </div>
              )}
            </div>
          </section>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <button
              type="submit"
              className="min-h-[48px] px-6 rounded-xl bg-[#1B5E42] text-white text-sm font-semibold hover:bg-[#144832] transition-colors cursor-pointer"
            >
              Guardar ajustes
            </button>
            {settingsSavedMsg && (
              <p className="text-sm font-medium text-[#1B5E42]" role="status">
                {settingsSavedMsg}
              </p>
            )}
          </div>
        </form>
      )}

      {isFormOpen && (
        <div
          className="fixed inset-0 z-50 bg-stone-950/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="product-form-title"
        >
          <div className="w-full max-w-lg bg-white rounded-t-3xl sm:rounded-2xl max-h-[92vh] overflow-y-auto p-5 sm:p-6 shadow-xl">
            <div className="flex items-center justify-between gap-3 pb-4 border-b border-stone-200/80">
              <h2
                id="product-form-title"
                className="font-display text-2xl font-semibold text-stone-900"
              >
                {editingProduct ? 'Editar producto' : 'Nuevo producto'}
              </h2>
              <button
                type="button"
                onClick={closeForm}
                aria-label="Cerrar formulario"
                className="w-10 h-10 rounded-xl text-stone-500 hover:bg-[#F3F1EC] flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleProductSubmit} className="mt-5 space-y-4">
              <div>
                <p className="text-sm font-medium text-stone-700 mb-2">
                  Foto del producto (se comprime automáticamente)
                </p>
                <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
                  <div className="w-full sm:w-32 aspect-[4/3] rounded-xl overflow-hidden bg-[#F3F1EC] border border-stone-200/80 shrink-0">
                    <ProductImage
                      src={imageDataUrl}
                      alt={name || 'Vista previa'}
                      className="w-full h-full"
                    />
                  </div>
                  <div className="flex flex-col gap-2 flex-1">
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => galleryInputRef.current?.click()}
                        className="min-h-[44px] px-3 rounded-xl bg-[#F3F1EC] text-stone-800 hover:bg-stone-200 text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <ImagePlus className="w-4 h-4" />
                        <span>Galería</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => cameraInputRef.current?.click()}
                        className="min-h-[44px] px-3 rounded-xl bg-[#F3F1EC] text-stone-800 hover:bg-stone-200 text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Camera className="w-4 h-4" />
                        <span>Cámara</span>
                      </button>
                    </div>
                    <p className="text-xs text-stone-500">
                      {compressing
                        ? 'Comprimiendo foto...'
                        : imageSizeKb
                        ? `Guardada en local · ${imageSizeKb} KB comprimidos`
                        : 'Formato JPEG optimizado para almacenamiento local.'}
                    </p>
                  </div>
                </div>

                <input
                  ref={galleryInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    handleImagePick(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={(e) => {
                    handleImagePick(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
              </div>

              <div>
                <label
                  htmlFor="prod-name"
                  className="block text-sm font-medium text-stone-700 mb-1.5"
                >
                  Nombre del producto
                </label>
                <input
                  id="prod-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ej: Vela de eucalipto 200 g"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#FAF9F6] border border-stone-200 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#1B5E42]/25 focus:border-[#1B5E42]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="prod-price"
                    className="block text-sm font-medium text-stone-700 mb-1.5"
                  >
                    Precio ({settings.currency})
                  </label>
                  <input
                    id="prod-price"
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="12.00"
                    className="w-full h-11 px-3.5 rounded-xl bg-[#FAF9F6] border border-stone-200 text-sm text-stone-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-[#1B5E42]/25 focus:border-[#1B5E42]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="prod-category"
                    className="block text-sm font-medium text-stone-700 mb-1.5"
                  >
                    Categoría
                  </label>
                  <input
                    id="prod-category"
                    type="text"
                    list="existing-categories"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    placeholder="Artesanía"
                    className="w-full h-11 px-3.5 rounded-xl bg-[#FAF9F6] border border-stone-200 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#1B5E42]/25 focus:border-[#1B5E42]"
                  />
                  <datalist id="existing-categories">
                    {existingCategories.map((cat) => (
                      <option key={cat} value={cat} />
                    ))}
                  </datalist>
                </div>
              </div>

              {!premium.isUnlocked && (
                <p className="text-xs text-stone-500">
                  Plan Gratis: usa la categoría actual ({existingCategories[0] ?? 'Artesanía'}).
                  Para añadir varias categorías, activa Premium.
                </p>
              )}

              <div>
                <label
                  htmlFor="prod-desc"
                  className="block text-sm font-medium text-stone-700 mb-1.5"
                >
                  Detalle corto (opcional)
                </label>
                <input
                  id="prod-desc"
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Ej: 180 g · Aroma suave"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#FAF9F6] border border-stone-200 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#1B5E42]/25 focus:border-[#1B5E42]"
                />
              </div>

              {formError && (
                <p className="text-xs font-medium text-red-600" role="alert">
                  {formError}
                </p>
              )}

              <div className="pt-2 flex items-center gap-3">
                <button
                  type="button"
                  onClick={closeForm}
                  className="flex-1 min-h-[48px] rounded-xl bg-[#F3F1EC] text-stone-700 text-sm font-medium hover:bg-stone-200 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={compressing}
                  className="flex-1 min-h-[48px] rounded-xl bg-[#1B5E42] text-white text-sm font-semibold hover:bg-[#144832] disabled:opacity-60 cursor-pointer"
                >
                  {editingProduct ? 'Guardar cambios' : 'Guardar producto'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
