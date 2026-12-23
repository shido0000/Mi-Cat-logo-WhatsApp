import {
  BusinessSettings,
  CartItem,
  DEFAULT_ORDER_TEMPLATE,
  PremiumState,
  Product,
} from '../types';

const DB_NAME = 'mi_catalogo_whatsapp_db';
const DB_VERSION = 1;
const STORE_PRODUCTS = 'products';

const KEYS = {
  settings: 'mcw_settings_v1',
  cart: 'mcw_cart_v1',
  premium: 'mcw_premium_v1',
  productsFallback: 'mcw_products_fallback_v1',
  seeded: 'mcw_seeded_v1',
};

export const DEFAULT_SETTINGS: BusinessSettings = {
  businessName: 'Taller Luz & Aroma',
  whatsappPhone: '5350000000',
  currency: 'USD',
  adminPin: '1234',
  paypalUrl: 'https://paypal.me/tu-negocio',
  cubaCardNumber: '9225 9598 1234 5678',
  cubaPaymentPhone: '5350000000',
  cubaInstructions:
    'Realiza la transferencia por Transfermóvil o Enzona al número de tarjeta indicado. Guarda la captura de pantalla del comprobante y envíala por WhatsApp para recibir tu código.',
  countryOverride: 'auto',
  customOrderTemplate: DEFAULT_ORDER_TEMPLATE,
  premiumPlanLabel: 'Pago único · Activación permanente',
  isPublished: true,
};

export const INITIAL_PRODUCTS: Product[] = [
  {
    id: 'prod-vela-lavanda',
    name: 'Vela de soja lavanda y roble',
    price: 12,
    category: 'Artesanía',
    description: 'Frasco ámbar 180 g · 40 horas de aroma',
    imageDataUrl: '/src/assets/images/product_vela_lavanda_1798038548796.jpg',
    createdAt: 1700000001000,
  },
  {
    id: 'prod-jabon-avena',
    name: 'Jabón artesanal avena y miel',
    price: 6.5,
    category: 'Artesanía',
    description: 'Pastilla 110 g · Proceso en frío',
    imageDataUrl: '/src/assets/images/product_jabon_avena_1798038549591.jpg',
    createdAt: 1700000002000,
  },
  {
    id: 'prod-torta-limon',
    name: 'Bizcocho glaseado de limón',
    price: 9,
    category: 'Artesanía',
    description: 'Porción grande casera · Ralladura fresca',
    imageDataUrl: '/src/assets/images/product_torta_limon_1798038549444.jpg',
    createdAt: 1700000003000,
  },
  {
    id: 'prod-taza-ceramica',
    name: 'Taza de cerámica moteada',
    price: 15,
    category: 'Artesanía',
    description: 'Gres esmaltado a mano · 320 ml',
    imageDataUrl: '/src/assets/images/product_taza_ceramica_1798038550664.jpg',
    createdAt: 1700000004000,
  },
  {
    id: 'prod-vela-cera',
    name: 'Par de velas de cera de abeja',
    price: 14,
    category: 'Artesanía',
    description: 'Panal natural · Atadas con yute',
    imageDataUrl: '/src/assets/images/product_vela_vainilla_1798038550151.jpg',
    createdAt: 1700000005000,
  },
  {
    id: 'prod-galletas-cacao',
    name: 'Galletas de cacao y sal marina',
    price: 7.5,
    category: 'Artesanía',
    description: 'Pack de 6 unidades · Chocolate oscuro',
    imageDataUrl: '/src/assets/images/product_galletas_cacao_1798038550526.jpg',
    createdAt: 1700000006000,
  },
];

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB no disponible'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_PRODUCTS)) {
        db.createObjectStore(STORE_PRODUCTS, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function loadProducts(): Promise<Product[]> {
  const alreadySeeded = localStorage.getItem(KEYS.seeded) === '1';

  try {
    const db = await openDb();
    const items = await new Promise<Product[]>((resolve, reject) => {
      const tx = db.transaction(STORE_PRODUCTS, 'readonly');
      const store = tx.objectStore(STORE_PRODUCTS);
      const req = store.getAll();
      req.onsuccess = () => resolve(req.result as Product[]);
      req.onerror = () => reject(req.error);
    });

    if (items.length === 0 && !alreadySeeded) {
      await saveAllProducts(INITIAL_PRODUCTS);
      localStorage.setItem(KEYS.seeded, '1');
      return [...INITIAL_PRODUCTS];
    }

    return items.sort((a, b) => a.createdAt - b.createdAt);
  } catch {
    try {
      const raw = localStorage.getItem(KEYS.productsFallback);
      if (raw) {
        return JSON.parse(raw) as Product[];
      }
    } catch {
      // ignore corrupted fallback
    }
    if (!alreadySeeded) {
      localStorage.setItem(KEYS.seeded, '1');
      try {
        localStorage.setItem(KEYS.productsFallback, JSON.stringify(INITIAL_PRODUCTS));
      } catch {
        // ignore quota
      }
      return [...INITIAL_PRODUCTS];
    }
    return [];
  }
}

export async function saveAllProducts(products: Product[]): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_PRODUCTS, 'readwrite');
      const store = tx.objectStore(STORE_PRODUCTS);
      store.clear();
      for (const product of products) {
        store.put(product);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    try {
      localStorage.setItem(KEYS.productsFallback, JSON.stringify(products));
    } catch {
      // ignore quota error
    }
  }
}

export async function upsertProduct(product: Product): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_PRODUCTS, 'readwrite');
      tx.objectStore(STORE_PRODUCTS).put(product);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    const existing = await loadProducts();
    const idx = existing.findIndex((p) => p.id === product.id);
    if (idx >= 0) existing[idx] = product;
    else existing.push(product);
    try {
      localStorage.setItem(KEYS.productsFallback, JSON.stringify(existing));
    } catch {
      // ignore
    }
  }
}

export async function removeProduct(productId: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_PRODUCTS, 'readwrite');
      tx.objectStore(STORE_PRODUCTS).delete(productId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    const existing = await loadProducts();
    const next = existing.filter((p) => p.id !== productId);
    try {
      localStorage.setItem(KEYS.productsFallback, JSON.stringify(next));
    } catch {
      // ignore
    }
  }
}

export function loadSettings(): BusinessSettings {
  try {
    const raw = localStorage.getItem(KEYS.settings);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: BusinessSettings): void {
  localStorage.setItem(KEYS.settings, JSON.stringify(settings));
}

export function loadCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(KEYS.cart);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCart(cart: CartItem[]): void {
  localStorage.setItem(KEYS.cart, JSON.stringify(cart));
}

export function loadPremium(): PremiumState {
  try {
    const raw = localStorage.getItem(KEYS.premium);
    if (!raw) return { isUnlocked: false };
    const parsed = JSON.parse(raw) as PremiumState;
    return {
      isUnlocked: Boolean(parsed.isUnlocked),
      activationCode: parsed.activationCode,
      unlockedAt: parsed.unlockedAt,
    };
  } catch {
    return { isUnlocked: false };
  }
}

export function savePremium(state: PremiumState): void {
  localStorage.setItem(KEYS.premium, JSON.stringify(state));
}
