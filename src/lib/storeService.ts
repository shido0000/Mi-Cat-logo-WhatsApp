import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  BusinessSettings,
  CartItem,
  DEFAULT_ORDER_TEMPLATE,
  PremiumState,
  Product,
  PublicStore,
} from '../types';
import { DEFAULT_SETTINGS, INITIAL_PRODUCTS } from './storage';

const STORE_ID_PATTERN = /^[a-zA-Z0-9_-]{1,128}$/;

export function makeStoreSlug(businessName: string, uid: string): string {
  const base = businessName
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  const suffix = uid.slice(0, 5).toLowerCase().replace(/[^a-z0-9]/g, 'x');
  const candidate = `${base || 'tienda'}-${suffix}`;
  return candidate.slice(0, 64);
}

export function isValidStoreId(storeId: string): boolean {
  return STORE_ID_PATTERN.test(storeId);
}

export function getStoreUrl(storeId: string): string {
  if (typeof window === 'undefined') return `?tienda=${storeId}`;
  const url = new URL(window.location.href);
  url.searchParams.set('tienda', storeId);
  return url.toString();
}

export function loadStoreCart(storeId: string): CartItem[] {
  try {
    const raw = localStorage.getItem(`mcw_cart_v2_${storeId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveStoreCart(storeId: string, cart: CartItem[]): void {
  try {
    localStorage.setItem(`mcw_cart_v2_${storeId}`, JSON.stringify(cart));
  } catch {
    // ignore storage quota errors
  }
}

function toEpochMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  return Date.now();
}

export async function fetchPublishedStores(): Promise<PublicStore[]> {
  const path = 'stores';
  try {
    const q = query(collection(db, path), where('isPublished', '==', true), limit(15));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerUid: String(data.ownerUid || ''),
        businessName: String(data.businessName || 'Mi Comercio'),
        whatsappPhone: String(data.whatsappPhone || ''),
        currency: String(data.currency || 'USD'),
        customOrderTemplate: String(data.customOrderTemplate || DEFAULT_ORDER_TEMPLATE),
        isPremium: Boolean(data.isPremium),
        isPublished: Boolean(data.isPublished),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchOwnedStore(uid: string): Promise<PublicStore | null> {
  const path = 'stores';
  try {
    const q = query(collection(db, path), where('ownerUid', '==', uid), limit(1));
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const d = snap.docs[0];
    const data = d.data();
    return {
      id: d.id,
      ownerUid: String(data.ownerUid || ''),
      businessName: String(data.businessName || 'Mi Comercio'),
      whatsappPhone: String(data.whatsappPhone || ''),
      currency: String(data.currency || 'USD'),
      customOrderTemplate: String(data.customOrderTemplate || DEFAULT_ORDER_TEMPLATE),
      isPremium: Boolean(data.isPremium),
      isPublished: Boolean(data.isPublished),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchStoreById(storeId: string): Promise<PublicStore | null> {
  if (!isValidStoreId(storeId)) return null;
  const path = `stores/${storeId}`;
  try {
    const snap = await getDoc(doc(db, 'stores', storeId));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      id: snap.id,
      ownerUid: String(data.ownerUid || ''),
      businessName: String(data.businessName || 'Mi Comercio'),
      whatsappPhone: String(data.whatsappPhone || ''),
      currency: String(data.currency || 'USD'),
      customOrderTemplate: String(data.customOrderTemplate || DEFAULT_ORDER_TEMPLATE),
      isPremium: Boolean(data.isPremium),
      isPublished: Boolean(data.isPublished),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchStoreProducts(storeId: string): Promise<Product[]> {
  if (!isValidStoreId(storeId)) return [];
  const path = `stores/${storeId}/products`;
  try {
    const q = query(collection(db, 'stores', storeId, 'products'), limit(100));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerUid: String(data.ownerUid || ''),
        name: String(data.name || ''),
        price: Number(data.price || 0),
        category: String(data.category || 'Artesanía'),
        description: String(data.description || ''),
        imageDataUrl: String(data.imageDataUrl || ''),
        imageSizeKb: typeof data.imageSizeKb === 'number' ? data.imageSizeKb : undefined,
        createdAt: toEpochMs(data.createdAt),
      };
    });
    return items.sort((a, b) => a.createdAt - b.createdAt);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchPrivateSettings(
  storeId: string
): Promise<{ settings: Partial<BusinessSettings>; premium: PremiumState } | null> {
  if (!isValidStoreId(storeId)) return null;
  const path = `stores/${storeId}/private/settings`;
  try {
    const snap = await getDoc(doc(db, 'stores', storeId, 'private', 'settings'));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      settings: {
        adminPin: String(data.adminPin || '1234'),
        paypalUrl: String(data.paypalUrl || DEFAULT_SETTINGS.paypalUrl),
        cubaCardNumber: String(data.cubaCardNumber || DEFAULT_SETTINGS.cubaCardNumber),
        cubaPaymentPhone: String(data.cubaPaymentPhone || DEFAULT_SETTINGS.cubaPaymentPhone),
        cubaInstructions: String(data.cubaInstructions || DEFAULT_SETTINGS.cubaInstructions),
        countryOverride: (data.countryOverride as BusinessSettings['countryOverride']) || 'auto',
        premiumPlanLabel: String(data.premiumPlanLabel || DEFAULT_SETTINGS.premiumPlanLabel),
      },
      premium: {
        isUnlocked: Boolean(data.activationCode),
        activationCode: data.activationCode ? String(data.activationCode) : undefined,
        unlockedAt: typeof data.unlockedAt === 'number' && data.unlockedAt > 0 ? data.unlockedAt : undefined,
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createCloudStore(params: {
  uid: string;
  businessName: string;
  whatsappPhone: string;
  currency: string;
  includeStarterProducts: boolean;
}): Promise<PublicStore> {
  const storeId = makeStoreSlug(params.businessName, params.uid);
  const cleanName = params.businessName.trim().slice(0, 80) || 'Mi Comercio';
  const cleanPhone = params.whatsappPhone.trim().slice(0, 25);
  const cleanCurrency = params.currency.trim().toUpperCase().slice(0, 8) || 'USD';

  const storePath = `stores/${storeId}`;
  try {
    await setDoc(doc(db, 'stores', storeId), {
      ownerUid: params.uid,
      businessName: cleanName,
      whatsappPhone: cleanPhone,
      currency: cleanCurrency,
      customOrderTemplate: DEFAULT_ORDER_TEMPLATE,
      isPremium: false,
      isPublished: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, storePath);
  }

  const privatePath = `stores/${storeId}/private/settings`;
  try {
    await setDoc(doc(db, 'stores', storeId, 'private', 'settings'), {
      ownerUid: params.uid,
      adminPin: '1234',
      paypalUrl: DEFAULT_SETTINGS.paypalUrl,
      cubaCardNumber: DEFAULT_SETTINGS.cubaCardNumber,
      cubaPaymentPhone: cleanPhone || DEFAULT_SETTINGS.cubaPaymentPhone,
      cubaInstructions: DEFAULT_SETTINGS.cubaInstructions,
      countryOverride: 'auto',
      activationCode: '',
      premiumPlanLabel: DEFAULT_SETTINGS.premiumPlanLabel,
      unlockedAt: 0,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, privatePath);
  }

  if (params.includeStarterProducts) {
    for (const starter of INITIAL_PRODUCTS) {
      await saveCloudProduct(storeId, params.uid, starter, true);
    }
  }

  return {
    id: storeId,
    ownerUid: params.uid,
    businessName: cleanName,
    whatsappPhone: cleanPhone,
    currency: cleanCurrency,
    customOrderTemplate: DEFAULT_ORDER_TEMPLATE,
    isPremium: false,
    isPublished: true,
  };
}

export async function saveCloudProduct(
  storeId: string,
  ownerUid: string,
  product: Product,
  isNew: boolean
): Promise<void> {
  const safeId = product.id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  const path = `stores/${storeId}/products/${safeId}`;
  const payload = {
    name: product.name.trim().slice(0, 100) || 'Producto',
    price: Math.max(0, Math.min(10000000, Number(product.price) || 0)),
    category: product.category.trim().slice(0, 50) || 'Artesanía',
    description: product.description.trim().slice(0, 200),
    imageDataUrl: (product.imageDataUrl || '').slice(0, 180000),
    imageSizeKb: Math.max(0, Math.min(200, Number(product.imageSizeKb || 0))),
  };

  try {
    if (isNew) {
      await setDoc(doc(db, 'stores', storeId, 'products', safeId), {
        ownerUid,
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'stores', storeId, 'products', safeId), {
        ...payload,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteCloudProduct(storeId: string, productId: string): Promise<void> {
  const path = `stores/${storeId}/products/${productId}`;
  try {
    await deleteDoc(doc(db, 'stores', storeId, 'products', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveCloudSettings(
  storeId: string,
  settings: BusinessSettings,
  isPremium: boolean
): Promise<void> {
  const storePath = `stores/${storeId}`;
  try {
    await updateDoc(doc(db, 'stores', storeId), {
      businessName: settings.businessName.trim().slice(0, 80) || 'Mi Comercio',
      whatsappPhone: settings.whatsappPhone.trim().slice(0, 25),
      currency: settings.currency.trim().toUpperCase().slice(0, 8) || 'USD',
      customOrderTemplate: settings.customOrderTemplate.slice(0, 800),
      isPremium,
      isPublished: settings.isPublished,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, storePath);
  }

  const privatePath = `stores/${storeId}/private/settings`;
  try {
    await updateDoc(doc(db, 'stores', storeId, 'private', 'settings'), {
      adminPin: settings.adminPin.replace(/\D/g, '').slice(0, 4).padEnd(4, '0'),
      paypalUrl: settings.paypalUrl.trim().slice(0, 300),
      cubaCardNumber: settings.cubaCardNumber.trim().slice(0, 40),
      cubaPaymentPhone: settings.cubaPaymentPhone.trim().slice(0, 25),
      cubaInstructions: settings.cubaInstructions.trim().slice(0, 600),
      countryOverride: settings.countryOverride,
      premiumPlanLabel: settings.premiumPlanLabel.slice(0, 80),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, privatePath);
  }
}

export async function unlockCloudPremium(
  storeId: string,
  activationCode: string
): Promise<number> {
  const unlockedAt = Date.now();
  const storePath = `stores/${storeId}`;
  try {
    await updateDoc(doc(db, 'stores', storeId), {
      isPremium: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, storePath);
  }

  const privatePath = `stores/${storeId}/private/settings`;
  try {
    await updateDoc(doc(db, 'stores', storeId, 'private', 'settings'), {
      activationCode: activationCode.slice(0, 20),
      unlockedAt,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, privatePath);
  }

  return unlockedAt;
}
