import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  MessageCircle,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { BusinessSettings, CartItem, Product } from '../types';
import { buildOrderMessage, buildWhatsAppUrl, formatMoney } from '../lib/whatsapp';
import { ProductImage } from './ProductImage';

interface CartScreenProps {
  products: Product[];
  cart: CartItem[];
  settings: BusinessSettings;
  isPremium: boolean;
  onUpdateQty: (productId: string, delta: number) => void;
  onRemoveItem: (productId: string) => void;
  onClearCart: () => void;
  onBackToCatalog: () => void;
}

export function CartScreen({
  products,
  cart,
  settings,
  isPremium,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onBackToCatalog,
}: CartScreenProps) {
  const [customerNote, setCustomerNote] = useState('');
  const [showPreview, setShowPreview] = useState(false);

  const detailedItems = useMemo(() => {
    const productMap = new Map(products.map((p) => [p.id, p]));
    return cart
      .map((item) => {
        const product = productMap.get(item.productId);
        if (!product || item.quantity <= 0) return null;
        return {
          product,
          quantity: item.quantity,
          subtotal: product.price * item.quantity,
        };
      })
      .filter((entry): entry is NonNullable<typeof entry> => entry !== null);
  }, [cart, products]);

  const totalCount = useMemo(
    () => detailedItems.reduce((sum, entry) => sum + entry.quantity, 0),
    [detailedItems]
  );

  const totalAmount = useMemo(
    () => detailedItems.reduce((sum, entry) => sum + entry.subtotal, 0),
    [detailedItems]
  );

  const orderMessage = useMemo(
    () => buildOrderMessage(cart, products, settings, isPremium, customerNote),
    [cart, products, settings, isPremium, customerNote]
  );

  const whatsappUrl = useMemo(
    () => buildWhatsAppUrl(settings.whatsappPhone, orderMessage),
    [settings.whatsappPhone, orderMessage]
  );

  if (detailedItems.length === 0) {
    return (
      <div className="animate-gentle-in max-w-2xl mx-auto px-4 sm:px-6 pt-12 pb-28">
        <div className="rounded-2xl bg-white border border-stone-200/80 p-8 sm:p-12 text-center">
          <div className="w-12 h-12 rounded-full bg-[#F3F1EC] text-stone-500 flex items-center justify-center mx-auto">
            <ShoppingBag className="w-6 h-6 stroke-[1.5]" />
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-stone-900 mt-4">
            Tu pedido está vacío
          </h1>
          <p className="mt-2 text-sm sm:text-base text-stone-600 max-w-sm mx-auto leading-relaxed">
            Añade productos desde el escaparate para calcular el total y enviarlo por WhatsApp.
          </p>
          <button
            type="button"
            onClick={onBackToCatalog}
            className="mt-6 min-h-[48px] px-6 rounded-xl bg-[#1B5E42] text-white text-sm font-semibold hover:bg-[#144832] transition-colors inline-flex items-center gap-2 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Explorar catálogo</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-gentle-in max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-28 md:pb-16">
      <div className="flex items-end justify-between gap-4 pb-5 border-b border-stone-200/80">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-stone-900">
            Tu pedido
          </h1>
          <p className="mt-1 text-sm text-stone-600 tabular-nums">
            {totalCount} {totalCount === 1 ? 'unidad' : 'unidades'}
            <span className="mx-1.5" aria-hidden="true">·</span>
            {settings.businessName}
          </p>
        </div>
        <button
          type="button"
          onClick={onClearCart}
          className="min-h-[40px] px-3 rounded-lg text-sm font-medium text-stone-500 hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer whitespace-nowrap"
        >
          Vaciar pedido
        </button>
      </div>

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-3">
          {detailedItems.map(({ product, quantity, subtotal }) => (
            <div
              key={product.id}
              className="flex gap-3.5 sm:gap-4 p-3.5 sm:p-4 rounded-2xl bg-white border border-stone-200/80"
            >
              <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-xl overflow-hidden bg-[#F3F1EC] shrink-0">
                <ProductImage
                  src={product.imageDataUrl}
                  alt={product.name}
                  className="w-full h-full"
                />
              </div>

              <div className="flex flex-col flex-1 min-w-0 justify-between">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="text-sm sm:text-base font-semibold text-stone-900 truncate">
                      {product.name}
                    </h2>
                    <p className="text-xs sm:text-sm text-stone-500 tabular-nums mt-0.5">
                      {formatMoney(product.price, settings.currency)} c/u
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveItem(product.id)}
                    aria-label={`Eliminar ${product.name}`}
                    className="w-9 h-9 rounded-lg text-stone-400 hover:text-red-600 hover:bg-red-50 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center justify-between gap-3 mt-3">
                  <div className="flex items-center bg-[#F3F1EC] rounded-xl p-1 gap-1">
                    <button
                      type="button"
                      onClick={() => onUpdateQty(product.id, -1)}
                      aria-label={`Disminuir cantidad de ${product.name}`}
                      className="w-9 h-9 rounded-lg bg-white text-stone-800 hover:bg-stone-50 flex items-center justify-center cursor-pointer"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="min-w-[2rem] text-center text-sm font-semibold text-stone-900 tabular-nums">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => onUpdateQty(product.id, 1)}
                      aria-label={`Aumentar cantidad de ${product.name}`}
                      className="w-9 h-9 rounded-lg bg-white text-stone-800 hover:bg-stone-50 flex items-center justify-center cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>

                  <span className="text-base font-semibold text-stone-900 tabular-nums">
                    {formatMoney(subtotal, settings.currency)}
                  </span>
                </div>
              </div>
            </div>
          ))}

          <button
            type="button"
            onClick={onBackToCatalog}
            className="mt-2 min-h-[44px] px-2 text-sm font-medium text-[#1B5E42] hover:text-[#144832] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Seguir añadiendo productos</span>
          </button>
        </div>

        <aside className="lg:col-span-5 rounded-2xl bg-white border border-stone-200/80 p-5 sm:p-6 lg:sticky lg:top-24">
          <h2 className="font-display text-xl font-semibold text-stone-900">
            Resumen del pedido
          </h2>

          <div className="mt-4">
            <label
              htmlFor="customer-note"
              className="block text-sm font-medium text-stone-700 mb-1.5"
            >
              Nota opcional para el comercio
            </label>
            <textarea
              id="customer-note"
              rows={2}
              value={customerNote}
              onChange={(e) => setCustomerNote(e.target.value)}
              placeholder="Ej: Nombre, dirección de entrega o dedicatoria"
              className="w-full rounded-xl bg-[#FAF9F6] border border-stone-200 px-3.5 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-[#1B5E42]/25 focus:border-[#1B5E42] resize-none"
            />
          </div>

          <div className="mt-5 pt-4 border-t border-stone-200/80 flex items-baseline justify-between gap-2">
            <span className="text-sm font-medium text-stone-600">Total estimado</span>
            <span className="font-display text-2xl sm:text-3xl font-semibold text-stone-900 tabular-nums">
              {formatMoney(totalAmount, settings.currency)}
            </span>
          </div>

          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-5 w-full min-h-[54px] px-5 rounded-xl bg-[#1B5E42] text-white text-base font-semibold hover:bg-[#144832] active:scale-[0.99] transition-all flex items-center justify-center gap-2.5 shadow-sm"
          >
            <MessageCircle className="w-5 h-5 shrink-0" />
            <span>Enviar pedido por WhatsApp</span>
          </a>

          <p className="mt-3 text-xs text-stone-500 text-center leading-relaxed">
            Se abrirá WhatsApp con el mensaje prellenado hacia el número{' '}
            <span className="tabular-nums font-medium text-stone-700">
              +{settings.whatsappPhone.replace(/\D/g, '') || 'sin configurar'}
            </span>
            . No se realiza ningún cobro dentro de la app.
          </p>

          <div className="mt-4 pt-3 border-t border-stone-100">
            <button
              type="button"
              onClick={() => setShowPreview((v) => !v)}
              className="w-full min-h-[40px] flex items-center justify-between text-xs font-medium text-stone-600 hover:text-stone-900 cursor-pointer"
            >
              <span>Ver vista previa del mensaje</span>
              {showPreview ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </button>
            {showPreview && (
              <pre className="mt-2 p-3.5 rounded-xl bg-[#FAF9F6] border border-stone-200/80 text-xs text-stone-700 whitespace-pre-wrap font-sans leading-relaxed">
                {orderMessage}
              </pre>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
