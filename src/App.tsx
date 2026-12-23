import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { Award, Settings2, ShoppingBag, Store } from 'lucide-react';
import {
  BusinessSettings,
  CartItem,
  PremiumState,
  Product,
  PublicStore,
  ScreenId,
} from './types';
import { auth, googleProvider } from './lib/firebase';
import { DEFAULT_SETTINGS, INITIAL_PRODUCTS } from './lib/storage';
import {
  createCloudStore,
  deleteCloudProduct,
  fetchOwnedStore,
  fetchPrivateSettings,
  fetchPublishedStores,
  fetchStoreById,
  fetchStoreProducts,
  loadStoreCart,
  saveCloudProduct,
  saveCloudSettings,
  saveStoreCart,
  unlockCloudPremium,
} from './lib/storeService';
import { CatalogScreen } from './components/CatalogScreen';
import { CartScreen } from './components/CartScreen';
import { AdminScreen } from './components/AdminScreen';
import { PinGate } from './components/PinGate';
import { PremiumScreen } from './components/PremiumScreen';
import { MerchantAuthCard } from './components/MerchantAuthCard';

function getUrlStoreParam(): string | null {
  if (typeof window === 'undefined') return null;
  const val = new URLSearchParams(window.location.search).get('tienda');
  return val ? val.trim() : null;
}

function setUrlStoreParam(storeId: string | null): void {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  if (storeId) {
    url.searchParams.set('tienda', storeId);
  } else {
    url.searchParams.delete('tienda');
  }
  window.history.replaceState({}, '', url.toString());
}

export default function App() {
  const [screen, setScreen] = useState<ScreenId>('catalog');
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authError, setAuthError] = useState('');

  const [selectedStoreId, setSelectedStoreId] = useState<string | null>(() => getUrlStoreParam());
  const [activeStore, setActiveStore] = useState<PublicStore | null>(null);
  const [ownedStore, setOwnedStore] = useState<PublicStore | null>(null);
  const [publishedStores, setPublishedStores] = useState<PublicStore[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [settings, setSettings] = useState<BusinessSettings>({ ...DEFAULT_SETTINGS });
  const [premium, setPremium] = useState<PremiumState>({ isUnlocked: false });
  const [loading, setLoading] = useState(true);

  const [cart, setCart] = useState<CartItem[]>(() =>
    loadStoreCart(getUrlStoreParam() || 'demo')
  );
  const [adminUnlocked, setAdminUnlocked] = useState(false);
  const [adminInitialTab, setAdminInitialTab] = useState<'products' | 'settings'>('products');

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setOwnedStore(null);
        setAdminUnlocked(false);
      }
    });
    return unsubscribe;
  }, []);

  const loadWorkspace = useCallback(
    async (requestedStoreId: string | null, currentUser: User | null) => {
      setLoading(true);
      try {
        const [pubList, userStore] = await Promise.all([
          fetchPublishedStores(),
          currentUser ? fetchOwnedStore(currentUser.uid) : Promise.resolve(null),
        ]);

        setPublishedStores(pubList);
        setOwnedStore(userStore);

        let targetStore: PublicStore | null = null;
        if (requestedStoreId) {
          targetStore = await fetchStoreById(requestedStoreId);
        }
        if (!targetStore && userStore) {
          targetStore = userStore;
        }
        if (!targetStore && pubList.length > 0) {
          targetStore = pubList[0];
        }

        if (!targetStore) {
          setActiveStore(null);
          setProducts(INITIAL_PRODUCTS);
          setSettings({ ...DEFAULT_SETTINGS });
          setPremium({ isUnlocked: false });
          setCart(loadStoreCart('demo'));
          return;
        }

        setActiveStore(targetStore);
        setCart(loadStoreCart(targetStore.id));

        const isStoreOwner = Boolean(currentUser && targetStore.ownerUid === currentUser.uid);
        const [storeProducts, priv] = await Promise.all([
          fetchStoreProducts(targetStore.id),
          isStoreOwner ? fetchPrivateSettings(targetStore.id) : Promise.resolve(null),
        ]);

        setProducts(storeProducts);
        setSettings({
          ...DEFAULT_SETTINGS,
          businessName: targetStore.businessName,
          whatsappPhone: targetStore.whatsappPhone,
          currency: targetStore.currency,
          customOrderTemplate: targetStore.customOrderTemplate,
          isPublished: targetStore.isPublished,
          ...(priv?.settings || {}),
        });
        setPremium({
          isUnlocked: targetStore.isPremium || Boolean(priv?.premium.isUnlocked),
          activationCode: priv?.premium.activationCode,
          unlockedAt: priv?.premium.unlockedAt,
        });
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (!authReady) return;
    void loadWorkspace(selectedStoreId, user);
  }, [authReady, selectedStoreId, user, loadWorkspace]);

  // If the signed-in user enters Admin or Premium while viewing another store, switch to their own store if they have one
  useEffect(() => {
    if (
      (screen === 'admin' || screen === 'premium') &&
      user &&
      ownedStore &&
      activeStore?.id !== ownedStore.id
    ) {
      setSelectedStoreId(ownedStore.id);
      setUrlStoreParam(ownedStore.id);
    }
  }, [screen, user, ownedStore, activeStore]);

  const cartStorageKey = activeStore?.id || 'demo';
  useEffect(() => {
    saveStoreCart(cartStorageKey, cart);
  }, [cartStorageKey, cart]);

  useEffect(() => {
    document.title = settings.businessName
      ? `${settings.businessName} · Mi Catálogo WhatsApp`
      : 'Mi Catálogo WhatsApp';
  }, [settings.businessName]);

  const totalCartItems = useMemo(() => {
    const validIds = new Set(products.map((p) => p.id));
    return cart.reduce(
      (sum, item) => (validIds.has(item.productId) ? sum + item.quantity : sum),
      0
    );
  }, [cart, products]);

  const isOwnerOfActiveStore = Boolean(user && activeStore && activeStore.ownerUid === user.uid);

  const handleSelectStore = (storeId: string) => {
    setSelectedStoreId(storeId);
    setUrlStoreParam(storeId);
    setAdminUnlocked(false);
  };

  const handleSignIn = async () => {
    setAuthError('');
    setAuthSubmitting(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch {
      setAuthError('No se pudo iniciar sesión con Google. Inténtalo de nuevo.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setAdminUnlocked(false);
  };

  const handleCreateStore = async (params: {
    businessName: string;
    whatsappPhone: string;
    currency: string;
    includeStarterProducts: boolean;
  }) => {
    if (!user) return;
    setAuthError('');
    setAuthSubmitting(true);
    try {
      const created = await createCloudStore({
        uid: user.uid,
        ...params,
      });
      setSelectedStoreId(created.id);
      setUrlStoreParam(created.id);
      setAdminUnlocked(true);
      await loadWorkspace(created.id, user);
    } catch {
      setAuthError('No se pudo crear la tienda en la nube. Inténtalo de nuevo.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleAddToCart = (productId: string) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.productId === productId);
      if (existing) {
        return prev.map((item) =>
          item.productId === productId ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [...prev, { productId, quantity: 1 }];
    });
  };

  const handleUpdateQty = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.productId === productId
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveCartItem = (productId: string) => {
    setCart((prev) => prev.filter((item) => item.productId !== productId));
  };

  const handleClearCart = () => {
    setCart([]);
  };

  const handleSaveProduct = async (product: Product, isNew: boolean) => {
    if (!activeStore || !user) return;
    await saveCloudProduct(activeStore.id, user.uid, product, isNew);
    setProducts((prev) => {
      if (!isNew) {
        return prev.map((p) => (p.id === product.id ? product : p));
      }
      return [...prev, product];
    });
  };

  const handleDeleteProduct = async (productId: string) => {
    if (!activeStore) return;
    await deleteCloudProduct(activeStore.id, productId);
    setProducts((prev) => prev.filter((p) => p.id !== productId));
    setCart((prev) => prev.filter((item) => item.productId !== productId));
  };

  const handleUpdateSettings = async (next: BusinessSettings) => {
    if (!activeStore) return;
    await saveCloudSettings(activeStore.id, next, premium.isUnlocked);
    setSettings(next);
    setActiveStore((prev) =>
      prev
        ? {
            ...prev,
            businessName: next.businessName,
            whatsappPhone: next.whatsappPhone,
            currency: next.currency,
            customOrderTemplate: next.customOrderTemplate,
            isPublished: next.isPublished,
          }
        : prev
    );
    const updatedList = await fetchPublishedStores();
    setPublishedStores(updatedList);
  };

  const handleUnlockPremium = async (activationCode: string) => {
    if (!activeStore) return;
    const unlockedAt = await unlockCloudPremium(activeStore.id, activationCode);
    setPremium({
      isUnlocked: true,
      activationCode,
      unlockedAt,
    });
    setActiveStore((prev) => (prev ? { ...prev, isPremium: true } : prev));
  };

  const navigate = (nextScreen: ScreenId, options?: { adminTab?: 'products' | 'settings' }) => {
    if (nextScreen === 'admin') {
      setAdminInitialTab(options?.adminTab ?? 'products');
    }
    setScreen(nextScreen);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navItems: { id: ScreenId; label: string; Icon: typeof Store }[] = [
    { id: 'catalog', label: 'Catálogo', Icon: Store },
    { id: 'cart', label: 'Pedido', Icon: ShoppingBag },
    { id: 'admin', label: 'Admin', Icon: Settings2 },
    { id: 'premium', label: 'Premium', Icon: Award },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] text-stone-900">
      <header className="sticky top-0 z-30 h-14 bg-[#FAF9F6]/92 backdrop-blur-md border-b border-stone-200/80">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => navigate('catalog')}
            className="font-display text-lg font-semibold tracking-tight text-stone-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Mi Catálogo WhatsApp
          </button>

          <nav
            className="hidden md:flex items-center gap-7 text-sm font-medium"
            aria-label="Navegación principal"
          >
            {navItems.map(({ id, label }) => {
              const active = screen === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => navigate(id)}
                  className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
                    active
                      ? 'text-[#1B5E42] border-[#1B5E42]'
                      : 'text-stone-600 border-transparent hover:text-stone-900'
                  }`}
                >
                  {label}
                  {id === 'cart' && totalCartItems > 0 ? ` (${totalCartItems})` : ''}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => navigate('cart')}
              className="min-h-[38px] px-4 rounded-xl bg-[#1B5E42] text-white text-xs sm:text-sm font-semibold hover:bg-[#144832] transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4 shrink-0" />
              <span className="tabular-nums">
                Pedido{totalCartItems > 0 ? ` (${totalCartItems})` : ''}
              </span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {loading || !authReady ? (
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-10">
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <div
                  key={i}
                  className="rounded-2xl bg-white border border-stone-200/80 overflow-hidden"
                >
                  <div className="aspect-[4/3] bg-[#F3F1EC] animate-pulse" />
                  <div className="p-4 space-y-2.5">
                    <div className="h-3 w-20 bg-[#F3F1EC] rounded" />
                    <div className="h-4 w-3/4 bg-[#F3F1EC] rounded" />
                    <div className="h-10 w-full bg-[#F3F1EC] rounded-xl mt-3" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : screen === 'catalog' ? (
          <CatalogScreen
            products={products}
            cart={cart}
            settings={settings}
            activeStoreId={activeStore?.id ?? null}
            publishedStores={publishedStores}
            isPreviewDemo={!activeStore}
            onSelectStore={handleSelectStore}
            onAddToCart={handleAddToCart}
            onUpdateQty={handleUpdateQty}
            onGoToCart={() => navigate('cart')}
            onGoToAdmin={() => navigate('admin')}
          />
        ) : screen === 'cart' ? (
          <CartScreen
            products={products}
            cart={cart}
            settings={settings}
            isPremium={premium.isUnlocked}
            onUpdateQty={handleUpdateQty}
            onRemoveItem={handleRemoveCartItem}
            onClearCart={handleClearCart}
            onBackToCatalog={() => navigate('catalog')}
          />
        ) : screen === 'admin' ? (
          !user ? (
            <MerchantAuthCard
              mode="signin"
              authError={authError}
              submitting={authSubmitting}
              onSignIn={handleSignIn}
              onCreateStore={handleCreateStore}
            />
          ) : !ownedStore ? (
            <MerchantAuthCard
              mode="create"
              userEmail={user.email}
              authError={authError}
              submitting={authSubmitting}
              onSignIn={handleSignIn}
              onCreateStore={handleCreateStore}
              onSignOut={handleSignOut}
            />
          ) : !isOwnerOfActiveStore || !activeStore ? (
            <div className="max-w-md mx-auto px-4 pt-12 text-center">
              <p className="text-sm text-stone-600">Cargando tu tienda...</p>
            </div>
          ) : adminUnlocked ? (
            <AdminScreen
              key={`${activeStore.id}-${adminInitialTab}`}
              user={user}
              storeId={activeStore.id}
              products={products}
              settings={settings}
              premium={premium}
              initialTab={adminInitialTab}
              onSaveProduct={handleSaveProduct}
              onDeleteProduct={handleDeleteProduct}
              onUpdateSettings={handleUpdateSettings}
              onLockAdmin={() => setAdminUnlocked(false)}
              onSignOut={handleSignOut}
              onGoToPremium={() => navigate('premium')}
            />
          ) : (
            <PinGate
              expectedPin={settings.adminPin}
              onUnlock={() => setAdminUnlocked(true)}
            />
          )
        ) : (
          <PremiumScreen
            settings={settings}
            premium={premium}
            productCount={products.length}
            isOwner={isOwnerOfActiveStore}
            onUnlockPremium={handleUnlockPremium}
            onGoToSettings={() => navigate('admin', { adminTab: 'settings' })}
          />
        )}
      </main>

      <footer className="hidden md:block border-t border-stone-200/80 bg-[#FAF9F6] py-6">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 text-xs text-stone-500">
          <span>{settings.businessName} · Pedidos directos por WhatsApp</span>
          <span>
            {activeStore
              ? 'Catálogo sincronizado en la nube para clientes'
              : 'Vista previa · Publica tu catálogo en Admin'}
          </span>
        </div>
      </footer>

      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-stone-200/80 pb-safe"
        aria-label="Navegación inferior"
      >
        <div className="grid grid-cols-4 h-15">
          {navItems.map(({ id, label, Icon }) => {
            const active = screen === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => navigate(id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                  active ? 'text-[#1B5E42]' : 'text-stone-500'
                }`}
              >
                <div className="relative">
                  <Icon className="w-5 h-5" strokeWidth={active ? 2.2 : 1.8} />
                  {id === 'cart' && totalCartItems > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#1B5E42] text-white text-[10px] font-semibold leading-4 text-center tabular-nums">
                      {totalCartItems}
                    </span>
                  )}
                </div>
                <span className="text-[11px] font-medium leading-none">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
