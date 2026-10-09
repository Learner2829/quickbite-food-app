import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode
} from "react";
import { api } from "../api";
import { useAuth } from "./AuthContext";
import type { Cart } from "../types";

interface CartContextValue {
  cart: Cart | null;
  open: boolean;
  openCart: () => void;
  closeCart: () => void;
  refresh: () => Promise<void>;
  add: (menuItemId: string, quantity?: number) => Promise<void>;
  setQuantity: (itemId: string, quantity: number) => Promise<void>;
  remove: (itemId: string) => Promise<void>;
  clear: () => Promise<void>;
}

const CartContext = createContext<CartContextValue | undefined>(undefined);

export function CartProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [cart, setCart] = useState<Cart | null>(null);
  const [open, setOpen] = useState(false);

  const refresh = useCallback(async () => {
    const { cart: current } = await api.cart();
    setCart(current);
  }, []);

  useEffect(() => {
    if (user) {
      refresh().catch(() => setCart(null));
    } else {
      setCart(null);
      setOpen(false);
    }
  }, [user, refresh]);

  const add = useCallback(
    async (menuItemId: string, quantity = 1) => {
      const { cart: updated } = await api.addToCart(menuItemId, quantity);
      setCart(updated);
      setOpen(true);
    },
    []
  );

  const setQuantity = useCallback(async (itemId: string, quantity: number) => {
    const { cart: updated } = await api.updateCartItem(itemId, quantity);
    setCart(updated);
  }, []);

  const remove = useCallback(async (itemId: string) => {
    const { cart: updated } = await api.removeCartItem(itemId);
    setCart(updated);
  }, []);

  const clear = useCallback(async () => {
    const { cart: updated } = await api.clearCart();
    setCart(updated);
  }, []);

  return (
    <CartContext.Provider
      value={{
        cart,
        open,
        openCart: () => setOpen(true),
        closeCart: () => setOpen(false),
        refresh,
        add,
        setQuantity,
        remove,
        clear
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}
