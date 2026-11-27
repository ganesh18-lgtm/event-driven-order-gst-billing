import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Product } from '../types';

export interface CartLine {
  product: Product;
  quantity: number;
}

interface CartContextValue {
  items: CartLine[];
  isDrawerOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
  addItem: (product: Product, qty?: number, openOnAdd?: boolean) => void;
  updateQty: (sku: string, delta: number) => void;
  removeItem: (sku: string) => void;
  clearCart: () => void;
  totalCount: number;
}

const CartContext = createContext<CartContextValue | null>(null);

const STORAGE_KEY = 'bharatcore_cart_v1';

function loadCart(): CartLine[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as CartLine[]) : [];
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartLine[]>(loadCart);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  }, [items]);

  function addItem(product: Product, qty = 1, openOnAdd = true) {
    setItems((prev) => {
      const idx = prev.findIndex((c) => c.product.sku === product.sku);
      if (idx >= 0) {
        return prev.map((c, i) =>
          i === idx ? { product, quantity: c.quantity + qty } : c
        );
      }
      return [...prev, { product, quantity: qty }];
    });
    if (openOnAdd) setIsDrawerOpen(true);
  }

  function updateQty(sku: string, delta: number) {
    setItems((prev) =>
      prev
        .map((c) => (c.product.sku === sku ? { ...c, quantity: c.quantity + delta } : c))
        .filter((c) => c.quantity > 0)
    );
  }

  function removeItem(sku: string) {
    setItems((prev) => prev.filter((c) => c.product.sku !== sku));
  }

  function clearCart() {
    setItems([]);
  }

  const totalCount = items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <CartContext.Provider
      value={{
        items,
        isDrawerOpen,
        openDrawer: () => setIsDrawerOpen(true),
        closeDrawer: () => setIsDrawerOpen(false),
        addItem,
        updateQty,
        removeItem,
        clearCart,
        totalCount,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
