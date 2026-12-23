import { useState } from 'react';
import { Store } from 'lucide-react';

interface MerchantAuthCardProps {
  mode: 'signin' | 'create';
  userEmail?: string | null;
  authError?: string;
  submitting?: boolean;
  onSignIn: () => Promise<void>;
  onCreateStore: (params: {
    businessName: string;
    whatsappPhone: string;
    currency: string;
    includeStarterProducts: boolean;
  }) => Promise<void>;
  onSignOut?: () => Promise<void>;
}

export function MerchantAuthCard({
  mode,
  userEmail,
  authError,
  submitting,
  onSignIn,
  onCreateStore,
  onSignOut,
}: MerchantAuthCardProps) {
  const [businessName, setBusinessName] = useState('');
  const [whatsappPhone, setWhatsappPhone] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [includeStarterProducts, setIncludeStarterProducts] = useState(true);
  const [localError, setLocalError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError('');
    if (!businessName.trim()) {
      setLocalError('Escribe el nombre de tu comercio.');
      return;
    }
    await onCreateStore({
      businessName: businessName.trim(),
      whatsappPhone: whatsappPhone.trim(),
      currency: currency.trim() || 'USD',
      includeStarterProducts,
    });
  };

  if (mode === 'signin') {
    return (
      <div className="animate-gentle-in max-w-md mx-auto px-4 pt-10 pb-28">
        <div className="rounded-2xl bg-white border border-stone-200/80 p-7 text-center">
          <div className="w-12 h-12 rounded-full bg-[#EBF2EE] text-[#1B5E42] flex items-center justify-center mx-auto">
            <Store className="w-6 h-6" />
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-stone-900 mt-4">
            Panel de comercio
          </h1>
          <p className="mt-2 text-sm text-stone-600 leading-relaxed">
            Inicia sesión con Google para crear o administrar tu catálogo público en la nube y
            compartir tu enlace con cualquier cliente.
          </p>

          {authError && (
            <p className="mt-3 text-xs font-medium text-red-600" role="alert">
              {authError}
            </p>
          )}

          <button
            type="button"
            disabled={submitting}
            onClick={onSignIn}
            className="mt-6 w-full min-h-[48px] px-5 rounded-xl bg-[#1B5E42] text-white text-sm font-semibold hover:bg-[#144832] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {submitting ? 'Conectando...' : 'Continuar con Google'}
          </button>

          <p className="mt-3 text-xs text-stone-500">
            Tus clientes no necesitan iniciar sesión para ver tu catálogo ni enviarte pedidos.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-gentle-in max-w-md mx-auto px-4 pt-8 pb-28">
      <div className="rounded-2xl bg-white border border-stone-200/80 p-6 sm:p-7">
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-stone-900">
          Crea tu catálogo público
        </h1>
        <p className="mt-1.5 text-sm text-stone-600">
          Conectado como <span className="font-medium text-stone-800">{userEmail}</span>. Configura
          los datos básicos para generar tu enlace compartible.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="new-store-name"
              className="block text-sm font-medium text-stone-700 mb-1.5"
            >
              Nombre de tu comercio
            </label>
            <input
              id="new-store-name"
              type="text"
              maxLength={80}
              required
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder="Ej: Velas y Jabones Aurora"
              className="w-full h-11 px-3.5 rounded-xl bg-[#FAF9F6] border border-stone-200 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#1B5E42]/25 focus:border-[#1B5E42]"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label
                htmlFor="new-store-phone"
                className="block text-sm font-medium text-stone-700 mb-1.5"
              >
                WhatsApp (con país)
              </label>
              <input
                id="new-store-phone"
                type="tel"
                maxLength={25}
                value={whatsappPhone}
                onChange={(e) => setWhatsappPhone(e.target.value)}
                placeholder="5351234567"
                className="w-full h-11 px-3.5 rounded-xl bg-[#FAF9F6] border border-stone-200 text-sm text-stone-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-[#1B5E42]/25 focus:border-[#1B5E42]"
              />
            </div>

            <div>
              <label
                htmlFor="new-store-currency"
                className="block text-sm font-medium text-stone-700 mb-1.5"
              >
                Moneda
              </label>
              <input
                id="new-store-currency"
                type="text"
                maxLength={6}
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                placeholder="USD"
                className="w-full h-11 px-3.5 rounded-xl bg-[#FAF9F6] border border-stone-200 text-sm text-stone-900 uppercase focus:outline-none focus:ring-2 focus:ring-[#1B5E42]/25 focus:border-[#1B5E42]"
              />
            </div>
          </div>

          <label className="flex items-start gap-2.5 cursor-pointer select-none pt-1">
            <input
              type="checkbox"
              checked={includeStarterProducts}
              onChange={(e) => setIncludeStarterProducts(e.target.checked)}
              className="mt-0.5 w-4 h-4 rounded border-stone-300 text-[#1B5E42] focus:ring-[#1B5E42]"
            />
            <span className="text-xs sm:text-sm text-stone-700 leading-snug">
              Empezar con 6 productos de ejemplo para editarlos o sustituirlos luego
            </span>
          </label>

          {(localError || authError) && (
            <p className="text-xs font-medium text-red-600" role="alert">
              {localError || authError}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[48px] px-5 rounded-xl bg-[#1B5E42] text-white text-sm font-semibold hover:bg-[#144832] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {submitting ? 'Publicando...' : 'Crear y publicar mi catálogo'}
          </button>

          {onSignOut && (
            <button
              type="button"
              onClick={onSignOut}
              className="w-full min-h-[40px] text-xs font-medium text-stone-500 hover:text-stone-800 cursor-pointer"
            >
              Cambiar cuenta de Google
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
