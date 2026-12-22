"use client";

import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { MAX_LINE_QUANTITY } from "@/lib/dropship/limits";

export interface CartItem {
  /** Unique line identifier: `${productId}::${size||''}::${color||''}` */
  key: string;
  id: number;
  name: string;
  price: number;
  image: string;
  category: string;
  size?: string | null;
  color?: string | null;
  quantity: number;
}

interface CartContextType {
  cart: CartItem[];
  addToCart: (item: Omit<CartItem, "quantity"> & { quantity?: number }) => void;
  removeFromCart: (key: string) => void;
  updateQuantity: (key: string, quantity: number) => void;
  clearCart: () => void;
  refreshPrices: (prices: Record<string, number>) => void;
  getTotalPrice: () => number;
  getTotalItems: () => number;
}

const STORAGE_KEY = "bvns-cart";

const CartContext = createContext<CartContextType | undefined>(undefined);

export function CartProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      const parsed = saved ? (JSON.parse(saved) as unknown) : [];
      if (Array.isArray(parsed)) {
        // localStorage is only readable after hydration, so the saved cart has to load in an effect.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setCart(
          parsed
            .filter((it): it is Record<string, unknown> => Boolean(it) && typeof it === "object")
            .map((it) => {
              const id = Number(it.id ?? 0);
              const size = typeof it.size === "string" ? it.size : null;
              const color = typeof it.color === "string" ? it.color : null;
              const key = typeof it.key === "string" && it.key.trim() ? it.key : `${id}::${size ?? ""}::${color ?? ""}`;
              return {
                key,
                id,
                name: String(it.name ?? ""),
                price: Number(it.price ?? 0),
                image: String(it.image ?? ""),
                category: String(it.category ?? ""),
                size,
                color,
                quantity: Math.max(1, Math.min(MAX_LINE_QUANTITY, Math.trunc(Number(it.quantity ?? 1)) || 1)),
              };
            })
            .filter((it) => it.id > 0)
        );
      }
    } catch {
      localStorage.removeItem(STORAGE_KEY);
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
    } catch {
      /* storage can be full or blocked */
    }
  }, [cart, loaded]);

  const addToCart = (item: Omit<CartItem, "quantity"> & { quantity?: number }) => {
    window.dispatchEvent(new CustomEvent("bvns-cart-add",{detail:item.id}));
    const { quantity, ...line } = item;
    const addQty = Math.max(1, Math.min(MAX_LINE_QUANTITY, Math.trunc(Number(quantity ?? 1)) || 1));
    setCart((prev) => {
      const existing = prev.find((cartItem) => cartItem.key === line.key);
      if (existing) {
        return prev.map((cartItem) =>
          cartItem.key === line.key
            ? { ...cartItem, quantity: Math.min(MAX_LINE_QUANTITY, cartItem.quantity + addQty) }
            : cartItem
        );
      }
      return [...prev, { ...line, quantity: addQty }];
    });
  };

  const removeFromCart = (key: string) => {
    setCart((prev) => prev.filter((item) => item.key !== key));
  };

  const updateQuantity = (key: string, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(key);
      return;
    }
    setCart((prev) =>
      prev.map((item) => (item.key === key ? { ...item, quantity: Math.min(MAX_LINE_QUANTITY, quantity) } : item))
    );
  };

  const refreshPrices = (prices: Record<string, number>) =>
    setCart(items => items.map(item => ({ ...item, price: prices[item.id] ?? item.price })));

  const clearCart = () => setCart([]);

  const getTotalPrice = () => cart.reduce((total, item) => total + item.price * item.quantity, 0);

  const getTotalItems = () => cart.reduce((total, item) => total + item.quantity, 0);

  return (
    <CartContext.Provider
      value={{ cart, addToCart, removeFromCart, updateQuantity, refreshPrices, clearCart, getTotalPrice, getTotalItems }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (context === undefined) {
    throw new Error("useCart must be used within a CartProvider");
  }
  return context;
}
