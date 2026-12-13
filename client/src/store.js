import { create } from 'zustand';

export const useAuthStore = create((set) => ({
  user: null,
  token: localStorage.getItem('token'),
  login: (token, user) => {
    localStorage.setItem('token', token);
    set({ token, user });
  },
  logout: () => {
    localStorage.removeItem('token');
    useCartStore.getState().reset();
    useWishlistStore.getState().setIds([]);
    set({ token: null, user: null });
  },
  setUser: (user) => set({ user }),
}));

// Holds the server's cart summary (lines, totals). The server is the source of truth.
export const useCartStore = create((set) => ({
  cart: null,
  setCart: (cart) => set({ cart }),
  reset: () => set({ cart: null }),
}));

export const useWishlistStore = create((set, get) => ({
  ids: [],
  setIds: (ids) => set({ ids }),
  has: (id) => get().ids.includes(id),
}));

let toastId = 0;
export const useToastStore = create((set, get) => ({
  toasts: [],
  push: (text, tone = 'info') => {
    const id = ++toastId;
    set({ toasts: [...get().toasts, { id, text, tone }] });
    setTimeout(() => set({ toasts: get().toasts.filter((t) => t.id !== id) }), 3500);
  },
}));
export const toast = (text, tone) => useToastStore.getState().push(text, tone);
