import { useMemo, useState } from 'react';
import { Check, Minus, Plus, Search, Share2, ShoppingBag, Store, X } from 'lucide-react';
import { BusinessSettings, CartItem, Product, PublicStore } from '../types';
import { formatMoney } from '../lib/whatsapp';
import { getStoreUrl } from '../lib/storeService';
import { ProductImage } from './ProductImage';

interface CatalogScreenProps {
  products: Product[];
  cart: CartItem[];
  settings: BusinessSettings;
  activeStoreId: string | null;
  publishedStores: PublicStore[];
  isPreviewDemo: boolean;
  onSelectStore: (storeId: string) => void;
  onAddToCart: (productId: string) => void;
  onUpdateQty: (productId: string, delta: number) => void;
  onGoToCart: () => void;
  onGoToAdmin: () => void;
}

export function CatalogScreen({
  products,
  cart,
  settings,
  activeStoreId,
  publishedStores,
  isPreviewDemo,
  onSelectStore,
  onAddToCart,
  onUpdateQty,
  onGoToCart,
  onGoToAdmin,
}: CatalogScreenProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Todas');
  const [copiedLink, setCopiedLink] = useState(false);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(products.map((p) => p.category.trim()).filter(Boolean)));
    return ['Todas', ...unique];
  }, [products]);

  const effectiveCategory = categories.includes(selectedCategory) ? selectedCategory : 'Todas';

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((product) => {
      const matchesCat = effectiveCategory === 'Todas' || product.category === effectiveCategory;
      const matchesQuery =
        !q ||
        product.name.toLowerCase().includes(q) ||
        product.description.toLowerCase().includes(q) ||
        product.category.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [products, effectiveCategory, searchQuery]);

  const cartQtyMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of cart) {
      map.set(item.productId, item.quantity);
    }
    return map;
  }, [cart]);

  const { totalCount, totalAmount } = useMemo(() => {
    const priceMap = new Map(products.map((p) => [p.id, p.price]));
    let count = 0;
    let sum = 0;
    for (const item of cart) {
      const price = priceMap.get(item.productId);
      if (price === undefined) continue;
      count += item.quantity;
      sum += price * item.quantity;
    }
    return { totalCount: count, totalAmount: sum };
  }, [cart, products]);

  const handleCopyStoreLink = async () => {
    if (!activeStoreId) return;
    try {
      await navigator.clipboard.writeText(getStoreUrl(activeStoreId));
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      // ignore clipboard restriction
    }
  };

  return (
    <div className="animate-gentle-in pb-28 md:pb-16">
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-4">
        {isPreviewDemo && (
          <div className="mb-5 rounded-2xl bg-[#EBF2EE] border border-[#1B5E42]/20 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm text-stone-800 leading-relaxed">
              Este es el catálogo de ejemplo. Crea y publica tu tienda en la nube para que
              cualquier cliente vea tus productos y te escriba por WhatsApp.
            </p>
            <button
              type="button"
              onClick={onGoToAdmin}
              className="min-h-[40px] px-4 rounded-xl bg-[#1B5E42] text-white text-sm font-semibold hover:bg-[#144832] whitespace-nowrap self-start sm:self-auto cursor-pointer"
            >
              Publicar mi catálogo
            </button>
          </div>
        )}

        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-stone-200/80">
          <div className="max-w-xl">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-stone-900 leading-[1.15] [text-wrap:balance]">
                {settings.businessName}
              </h1>
              {activeStoreId && (
                <button
                  type="button"
                  onClick={handleCopyStoreLink}
                  className="min-h-[36px] px-3 rounded-lg bg-[#F3F1EC] text-stone-700 hover:bg-stone-200/80 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  {copiedLink ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#1B5E42]" />
                      <span>Enlace copiado</span>
                    </>
                  ) : (
                    <>
                      <Share2 className="w-3.5 h-3.5" />
                      <span>Compartir tienda</span>
                    </>
                  )}
                </button>
              )}
            </div>
            <p className="mt-1.5 text-sm sm:text-base text-stone-600 leading-relaxed">
              Elige tus productos favoritos y envía tu pedido listo por WhatsApp.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full md:w-auto shrink-0">
            {publishedStores.length > 1 && (
              <div className="relative">
                <Store
                  className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <select
                  aria-label="Cambiar de comercio"
                  value={activeStoreId || ''}
                  onChange={(e) => onSelectStore(e.target.value)}
                  className="w-full sm:w-48 h-11 pl-9 pr-3 rounded-xl bg-white border border-stone-200 text-sm text-stone-800 focus:outline-none focus:ring-2 focus:ring-[#1B5E42]/25 focus:border-[#1B5E42]"
                >
                  {publishedStores.map((store) => (
                    <option key={store.id} value={store.id}>
                      {store.businessName}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="relative w-full md:w-64">
              <Search
                className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar producto..."
                aria-label="Buscar producto por nombre"
                className="w-full h-11 pl-10 pr-9 rounded-xl bg-white border border-stone-200 text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-[#1B5E42]/25 focus:border-[#1B5E42] transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Limpiar búsqueda"
                  className="w-8 h-8 flex items-center justify-center rounded-lg text-stone-400 hover:text-stone-700 absolute right-1.5 top-1/2 -translate-y-1/2"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div
            className="flex items-center gap-1.5 overflow-x-auto pb-1 -mb-1 max-w-full"
            role="tablist"
            aria-label="Filtrar por categoría"
          >
            {categories.map((cat) => {
              const active = effectiveCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedCategory(cat)}
                  className={`min-h-[40px] px-4 rounded-xl text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#1B5E42] text-white'
                      : 'bg-[#F3F1EC] text-stone-700 hover:bg-stone-200/80'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          <p className="text-xs sm:text-sm text-stone-500 tabular-nums shrink-0">
            {filteredProducts.length} {filteredProducts.length === 1 ? 'producto' : 'productos'}
          </p>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-2">
        {products.length === 0 ? (
          <div className="rounded-2xl bg-white border border-stone-200/80 p-10 text-center max-w-md mx-auto mt-6">
            <p className="font-display text-xl text-stone-900">Tu catálogo está vacío</p>
            <p className="mt-2 text-sm text-stone-600">
              Entra en Administración para añadir tus primeros productos con foto y precio.
            </p>
            <button
              type="button"
              onClick={onGoToAdmin}
              className="mt-5 min-h-[44px] px-5 rounded-xl bg-[#1B5E42] text-white text-sm font-medium hover:bg-[#144832] transition-colors cursor-pointer"
            >
              Ir a Administración
            </button>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="rounded-2xl bg-white border border-stone-200/80 p-10 text-center max-w-md mx-auto mt-6">
            <p className="font-display text-xl text-stone-900">Sin resultados</p>
            <p className="mt-2 text-sm text-stone-600">
              No encontramos productos que coincidan con “{searchQuery}”.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('Todas');
              }}
              className="mt-5 min-h-[44px] px-5 rounded-xl bg-[#F3F1EC] text-stone-800 text-sm font-medium hover:bg-stone-200 transition-colors cursor-pointer"
            >
              Ver todo el catálogo
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-6">
            {filteredProducts.map((product) => {
              const qty = cartQtyMap.get(product.id) ?? 0;
              return (
                <article
                  key={product.id}
                  className="group flex flex-col bg-white rounded-2xl border border-stone-200/80 overflow-hidden transition-transform duration-200 hover:-translate-y-0.5"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden bg-[#F3F1EC]">
                    <ProductImage
                      src={product.imageDataUrl}
                      alt={product.name}
                      className="w-full h-full transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </div>

                  <div className="flex flex-col flex-1 p-3.5 sm:p-5">
                    <p className="text-xs text-stone-500 truncate">
                      {product.category}
                      {product.description ? (
                        <>
                          <span className="mx-1.5" aria-hidden="true">·</span>
                          <span>{product.description}</span>
                        </>
                      ) : null}
                    </p>

                    <h2 className="mt-1 text-sm sm:text-base font-semibold text-stone-900 leading-snug line-clamp-2 min-h-[2.45rem] sm:min-h-[2.75rem]">
                      {product.name}
                    </h2>

                    <div className="mt-auto pt-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                      <span className="text-base sm:text-lg font-semibold text-stone-900 tabular-nums">
                        {formatMoney(product.price, settings.currency)}
                      </span>

                      {qty === 0 ? (
                        <button
                          type="button"
                          onClick={() => onAddToCart(product.id)}
                          className="min-h-[44px] w-full sm:w-auto px-4 rounded-xl bg-[#1B5E42] text-white text-sm font-medium hover:bg-[#144832] active:scale-[0.98] transition-all flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                        >
                          <Plus className="w-4 h-4 shrink-0" />
                          <span>Añadir</span>
                        </button>
                      ) : (
                        <div className="flex items-center justify-between w-full sm:w-auto bg-[#EBF2EE] rounded-xl p-1 gap-1">
                          <button
                            type="button"
                            onClick={() => onUpdateQty(product.id, -1)}
                            aria-label={`Quitar una unidad de ${product.name}`}
                            className="w-9 h-9 rounded-lg bg-white text-stone-800 hover:bg-stone-50 flex items-center justify-center transition-colors cursor-pointer"
                          >
                            <Minus className="w-4 h-4" />
                          </button>
                          <span
                            className="min-w-[1.75rem] text-center text-sm font-semibold text-[#144832] tabular-nums"
                            aria-live="polite"
                          >
                            {qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateQty(product.id, 1)}
                            aria-label={`Añadir otra unidad de ${product.name}`}
                            className="w-9 h-9 rounded-lg bg-[#1B5E42] text-white hover:bg-[#144832] flex items-center justify-center transition-colors cursor-pointer"
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {totalCount > 0 && (
        <div className="fixed bottom-20 md:bottom-6 left-4 right-4 md:left-auto md:right-8 z-30 flex justify-center md:justify-end pointer-events-none">
          <button
            type="button"
            onClick={onGoToCart}
            className="pointer-events-auto w-full max-w-md md:w-auto min-h-[52px] px-5 rounded-2xl bg-[#1B5E42] text-white shadow-lg shadow-stone-900/15 hover:bg-[#144832] active:scale-[0.99] transition-all flex items-center justify-between md:justify-center gap-4 cursor-pointer"
          >
            <span className="flex items-center gap-2.5 text-sm font-semibold whitespace-nowrap">
              <ShoppingBag className="w-4.5 h-4.5 shrink-0" />
              <span>Ver pedido ({totalCount})</span>
            </span>
            <span className="text-sm font-semibold tabular-nums text-emerald-50 pl-3 border-l border-white/20 whitespace-nowrap">
              {formatMoney(totalAmount, settings.currency)}
            </span>
          </button>
        </div>
      )}
    </div>
  );
}
