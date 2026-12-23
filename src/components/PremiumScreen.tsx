import { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  ExternalLink,
  MessageCircle,
  ShieldCheck,
} from 'lucide-react';
import { BusinessSettings, FREE_MAX_PRODUCTS, PremiumState } from '../types';
import {
  formatActivationInput,
  resolveEffectiveCountry,
  validateActivationCode,
} from '../lib/license';
import { buildCubaPaymentProofMessage, buildWhatsAppUrl } from '../lib/whatsapp';

interface PremiumScreenProps {
  settings: BusinessSettings;
  premium: PremiumState;
  productCount: number;
  isOwner: boolean;
  onUnlockPremium: (code: string) => Promise<void> | void;
  onGoToSettings: () => void;
}

export function PremiumScreen({
  settings,
  premium,
  productCount,
  isOwner,
  onUnlockPremium,
  onGoToSettings,
}: PremiumScreenProps) {
  const [codeInput, setCodeInput] = useState('');
  const [codeError, setCodeError] = useState('');
  const [activating, setActivating] = useState(false);
  const [copiedField, setCopiedField] = useState<'card' | 'phone' | null>(null);

  const country = useMemo(
    () => resolveEffectiveCountry(settings.countryOverride),
    [settings.countryOverride]
  );

  const cubaProofUrl = useMemo(() => {
    const targetPhone = settings.cubaPaymentPhone || settings.whatsappPhone;
    const msg = buildCubaPaymentProofMessage(settings);
    return buildWhatsAppUrl(targetPhone, msg);
  }, [settings]);

  const copyText = async (value: string, field: 'card' | 'phone') => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 2000);
    } catch {
      // clipboard unavailable
    }
  };

  const handleActivate = (e: React.FormEvent) => {
    e.preventDefault();
    setCodeError('');
    const result = validateActivationCode(codeInput);
    if (!result.valid) {
      if (result.reason === 'empty') {
        setCodeError('Introduce tu código de activación.');
      } else if (result.reason === 'format') {
        setCodeError('El código debe tener el formato XXXX-XXXX (letras y números).');
      } else {
        setCodeError('Código no válido. Revisa el dígito de control y vuelve a intentarlo.');
      }
      return;
    }
    onUnlockPremium(result.normalized);
    setCodeInput('');
  };

  return (
    <div className="animate-gentle-in max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-28 md:pb-16">
      <div className="pb-6 border-b border-stone-200/80">
        <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-stone-900">
          Premium y pago
        </h1>
        <p className="mt-1.5 text-sm sm:text-base text-stone-600 max-w-2xl leading-relaxed">
          Amplía tu catálogo sin límites y personaliza el mensaje que reciben tus clientes por
          WhatsApp.
        </p>
      </div>

      <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-white border border-stone-200/80 p-5 sm:p-6">
          <p className="text-xs font-medium text-stone-500">Plan actual</p>
          <h2 className="font-display text-2xl font-semibold text-stone-900 mt-1">Gratis</h2>
          <ul className="mt-4 space-y-2.5 text-sm text-stone-700">
            <li className="flex items-start gap-2">
              <Check className="w-4 h-4 text-stone-500 mt-0.5 shrink-0" />
              <span>Hasta {FREE_MAX_PRODUCTS} productos (actualmente {productCount})</span>
            </li>
            <li className="flex items-start gap-2">
              <Check className="w-4 h-4 text-stone-500 mt-0.5 shrink-0" />
              <span>1 categoría activa</span>
            </li>
            <li className="flex items-start gap-2">
              <Check className="w-4 h-4 text-stone-500 mt-0.5 shrink-0" />
              <span>Pedidos directos por WhatsApp con total automático</span>
            </li>
          </ul>
        </div>

        <div className="rounded-2xl bg-[#EBF2EE] border border-[#1B5E42]/20 p-5 sm:p-6">
          <p className="text-xs font-medium text-[#144832]">
            {premium.isUnlocked ? 'Activado permanentemente' : settings.premiumPlanLabel}
          </p>
          <h2 className="font-display text-2xl font-semibold text-stone-900 mt-1">Premium</h2>
          <ul className="mt-4 space-y-2.5 text-sm text-stone-800">
            <li className="flex items-start gap-2">
              <Check className="w-4 h-4 text-[#1B5E42] mt-0.5 shrink-0" />
              <span>Productos ilimitados con fotos comprimidas locales</span>
            </li>
            <li className="flex items-start gap-2">
              <Check className="w-4 h-4 text-[#1B5E42] mt-0.5 shrink-0" />
              <span>Categorías ilimitadas para organizar tu escaparate</span>
            </li>
            <li className="flex items-start gap-2">
              <Check className="w-4 h-4 text-[#1B5E42] mt-0.5 shrink-0" />
              <span>Personalización del mensaje de pedido por WhatsApp</span>
            </li>
          </ul>
        </div>
      </div>

      {premium.isUnlocked ? (
        <section className="mt-6 rounded-2xl bg-white border border-[#1B5E42]/25 p-6 sm:p-8 text-center">
          <div className="w-12 h-12 rounded-full bg-[#EBF2EE] text-[#1B5E42] flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-stone-900 mt-4">
            Ya tienes Premium activo
          </h2>
          <p className="mt-2 text-sm text-stone-600 max-w-md mx-auto">
            La activación queda guardada de forma permanente en este dispositivo.
          </p>
          {premium.activationCode && (
            <p className="mt-3 text-xs text-stone-500">
              Código activado:{' '}
              <span className="font-mono font-semibold text-stone-800 tabular-nums">
                {premium.activationCode}
              </span>
              {premium.unlockedAt
                ? ` · ${new Date(premium.unlockedAt).toLocaleDateString('es-ES')}`
                : ''}
            </p>
          )}
          <button
            type="button"
            onClick={onGoToSettings}
            className="mt-6 min-h-[46px] px-5 rounded-xl bg-[#1B5E42] text-white text-sm font-semibold hover:bg-[#144832] transition-colors cursor-pointer"
          >
            Personalizar mensaje en Ajustes
          </button>
        </section>
      ) : (
        <section className="mt-6 rounded-2xl bg-white border border-stone-200/80 p-5 sm:p-7 space-y-6">
          <div className="flex items-start gap-3 p-4 rounded-xl bg-[#F3F1EC] text-stone-800">
            <ShieldCheck className="w-5 h-5 text-[#1B5E42] shrink-0 mt-0.5" />
            <p className="text-sm leading-relaxed">
              Pago manual verificado por el equipo. Recibirás tu código de activación tras confirmar
              la transferencia.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-stone-100">
            <p className="text-xs sm:text-sm text-stone-600">
              Región detectada:{' '}
              <span className="font-semibold text-stone-900">
                {country.isCuba ? 'Cuba (CU)' : 'Internacional (fuera de Cuba)'}
              </span>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span className="text-stone-500">{country.sourceLabel}</span>
            </p>
            <button
              type="button"
              onClick={onGoToSettings}
              className="text-xs font-semibold text-[#1B5E42] hover:underline self-start sm:self-auto cursor-pointer whitespace-nowrap"
            >
              Cambiar país en Ajustes
            </button>
          </div>

          {country.isCuba ? (
            <div className="space-y-5">
              <div className="rounded-2xl bg-[#FAF9F6] border border-stone-200 p-5 space-y-4">
                <div className="flex items-center gap-2 text-stone-900">
                  <CreditCard className="w-5 h-5 text-[#1B5E42]" />
                  <h2 className="font-display text-xl font-semibold">
                    Transferencia en Cuba
                  </h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-3.5 rounded-xl bg-white border border-stone-200/80">
                    <p className="text-xs text-stone-500">Número de tarjeta</p>
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <span className="font-mono text-sm sm:text-base font-semibold text-stone-900 tabular-nums break-all">
                        {settings.cubaCardNumber || 'Configúralo en Ajustes'}
                      </span>
                      {settings.cubaCardNumber && (
                        <button
                          type="button"
                          onClick={() => copyText(settings.cubaCardNumber, 'card')}
                          aria-label="Copiar número de tarjeta"
                          className="w-9 h-9 rounded-lg bg-[#F3F1EC] text-stone-700 hover:bg-stone-200 flex items-center justify-center shrink-0 cursor-pointer"
                        >
                          {copiedField === 'card' ? (
                            <Check className="w-4 h-4 text-[#1B5E42]" />
                          ) : (
                            <Copy className="w-4 h-4" />
                          )}
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-white border border-stone-200/80">
                    <p className="text-xs text-stone-500">Teléfono del negocio</p>
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <span className="font-mono text-sm sm:text-base font-semibold text-stone-900 tabular-nums">
                        {settings.cubaPaymentPhone || settings.whatsappPhone || 'Configúralo en Ajustes'}
                      </span>
                      {(settings.cubaPaymentPhone || settings.whatsappPhone) && (
                        <button
                          type="button"
                          onClick={() =>
                            copyText(
                              settings.cubaPaymentPhone || settings.whatsappPhone,
                              'phone'
                            )
                          }
                          aria-label="Copiar teléfono del negocio"
                          className="w-9 h-9 rounded-lg bg-[#F3F1EC] text-stone-700 hover:bg-stone-200 flex items-center justify-center shrink-0 cursor-pointer"
                        >
                          {copiedField === 'phone' ? (
                            <Check className="w-4 h-4 text-[#1B5E42]" />
                          ) : (
                            <Copy className="w-4 h-4" />
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <p className="text-sm text-stone-700 leading-relaxed">
                  {settings.cubaInstructions}
                </p>

                <a
                  href={cubaProofUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full min-h-[52px] px-5 rounded-xl bg-[#1B5E42] text-white text-base font-semibold hover:bg-[#144832] transition-colors flex items-center justify-center gap-2.5"
                >
                  <MessageCircle className="w-5 h-5 shrink-0" />
                  <span>Enviar captura por WhatsApp</span>
                </a>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl bg-[#FAF9F6] border border-stone-200 p-5 space-y-4">
              <h2 className="font-display text-xl font-semibold text-stone-900">
                Pago internacional con PayPal
              </h2>
              <p className="text-sm text-stone-700 leading-relaxed">
                Realiza el pago en el enlace oficial de PayPal del comercio. Cuando el administrador
                verifique la operación, te enviará tu código de activación con formato{' '}
                <span className="font-mono font-medium">XXXX-XXXX</span>.
              </p>
              <a
                href={settings.paypalUrl || 'https://paypal.me/tu-negocio'}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full sm:w-auto min-h-[52px] px-6 rounded-xl bg-[#1B5E42] text-white text-base font-semibold hover:bg-[#144832] transition-colors inline-flex items-center justify-center gap-2.5"
              >
                <span>Pagar con PayPal</span>
                <ExternalLink className="w-4 h-4 shrink-0" />
              </a>
              <p className="text-xs text-stone-500 break-all">
                Enlace configurado: {settings.paypalUrl || 'https://paypal.me/tu-negocio'}
              </p>
            </div>
          )}

          <form onSubmit={handleActivate} className="pt-5 border-t border-stone-200/80 space-y-3">
            <label
              htmlFor="activation-code"
              className="block text-sm font-semibold text-stone-900"
            >
              Código de activación
            </label>
            <p className="text-xs text-stone-500">
              Introduce el código que te entregó el administrador tras confirmar el pago (formato
              XXXX-XXXX).
            </p>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                id="activation-code"
                type="text"
                value={codeInput}
                onChange={(e) => {
                  setCodeError('');
                  setCodeInput(formatActivationInput(e.target.value));
                }}
                placeholder="ABCD-2345"
                autoComplete="off"
                spellCheck={false}
                className="flex-1 h-12 px-4 rounded-xl bg-[#FAF9F6] border border-stone-200 font-mono text-base tracking-[0.14em] uppercase text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-[#1B5E42]/25 focus:border-[#1B5E42]"
              />
              {isOwner ? (
                <button
                  type="submit"
                  disabled={activating}
                  className="min-h-[48px] px-6 rounded-xl bg-stone-900 text-white text-sm font-semibold hover:bg-stone-800 disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer"
                >
                  {activating ? 'Activando...' : 'Activar Premium'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onGoToSettings}
                  className="min-h-[48px] px-6 rounded-xl bg-stone-900 text-white text-sm font-semibold hover:bg-stone-800 transition-colors whitespace-nowrap cursor-pointer"
                >
                  Entrar como dueño
                </button>
              )}
            </div>
            {codeError && (
              <p className="text-xs font-medium text-red-600" role="alert">
                {codeError}
              </p>
            )}
          </form>
        </section>
      )}
    </div>
  );
}
