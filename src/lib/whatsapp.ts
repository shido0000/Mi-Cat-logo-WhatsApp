import { BusinessSettings, CartItem, DEFAULT_ORDER_TEMPLATE, Product } from '../types';

export function formatMoney(amount: number, currency: string): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const formatted = safeAmount.toLocaleString('es-ES', {
    minimumFractionDigits: safeAmount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return `${formatted} ${currency}`;
}

export function sanitizePhone(raw: string): string {
  return raw.replace(/\D/g, '');
}

export function buildOrderMessage(
  items: CartItem[],
  products: Product[],
  settings: BusinessSettings,
  isPremium: boolean,
  customerNote: string
): string {
  const productMap = new Map(products.map((p) => [p.id, p]));
  const lines: string[] = [];
  let total = 0;

  for (const item of items) {
    const product = productMap.get(item.productId);
    if (!product || item.quantity <= 0) continue;
    const subtotal = product.price * item.quantity;
    total += subtotal;
    lines.push(
      `• ${product.name} x${item.quantity} — ${formatMoney(subtotal, settings.currency)} (${formatMoney(product.price, settings.currency)} c/u)`
    );
  }

  const noteBlock = customerNote.trim()
    ? `\n\nNota del cliente: ${customerNote.trim()}`
    : '';

  const template =
    isPremium && settings.customOrderTemplate.trim()
      ? settings.customOrderTemplate
      : DEFAULT_ORDER_TEMPLATE;

  return template
    .replaceAll('{negocio}', settings.businessName)
    .replaceAll('{items}', lines.join('\n'))
    .replaceAll('{total}', formatMoney(total, settings.currency))
    .replaceAll('{nota}', noteBlock);
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const cleanPhone = sanitizePhone(phone);
  const encoded = encodeURIComponent(message);
  if (!cleanPhone) {
    return `https://wa.me/?text=${encoded}`;
  }
  return `https://wa.me/${cleanPhone}?text=${encoded}`;
}

export function buildCubaPaymentProofMessage(settings: BusinessSettings): string {
  return [
    `Hola ${settings.businessName}, acabo de realizar la transferencia para activar el plan Premium de Mi Catálogo WhatsApp.`,
    `Adjunto la captura del comprobante de pago.`,
    settings.cubaCardNumber ? `Tarjeta destino: ${settings.cubaCardNumber}` : '',
    `Quedo atento a mi código de activación. ¡Gracias!`,
  ]
    .filter(Boolean)
    .join('\n');
}
