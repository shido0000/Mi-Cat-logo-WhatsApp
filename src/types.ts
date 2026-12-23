export type ScreenId = 'catalog' | 'cart' | 'admin' | 'premium';

export type CountryMode = 'auto' | 'CU' | 'OTHER';

export interface Product {
  id: string;
  ownerUid?: string;
  name: string;
  price: number;
  category: string;
  description: string;
  imageDataUrl: string;
  imageSizeKb?: number;
  createdAt: number;
}

export interface CartItem {
  productId: string;
  quantity: number;
}

export interface PublicStore {
  id: string;
  ownerUid: string;
  businessName: string;
  whatsappPhone: string;
  currency: string;
  customOrderTemplate: string;
  isPremium: boolean;
  isPublished: boolean;
}

export interface BusinessSettings {
  businessName: string;
  whatsappPhone: string;
  currency: string;
  adminPin: string;
  paypalUrl: string;
  cubaCardNumber: string;
  cubaPaymentPhone: string;
  cubaInstructions: string;
  countryOverride: CountryMode;
  customOrderTemplate: string;
  premiumPlanLabel: string;
  isPublished: boolean;
}

export interface PremiumState {
  isUnlocked: boolean;
  activationCode?: string;
  unlockedAt?: number;
}

export const FREE_MAX_PRODUCTS = 10;
export const FREE_MAX_CATEGORIES = 1;

export const DEFAULT_ORDER_TEMPLATE =
  'Hola {negocio}, me gustaría hacer el siguiente pedido:\n\n{items}\n\nTotal estimado: {total}{nota}';
