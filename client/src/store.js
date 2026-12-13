import { create } from 'zustand';
import { wishlistAPI } from './api.js';

export const useAuthStore = create((set) => ({
  user: null,
  token: localStorage.getItem('token'),
  login: (token, user) => {
    localStorage.setItem('token', token);
    set({ token, user });
  },
  logout: () => {
    localStorage.removeItem('token');
    useCartStore.getState().clearCart();
    useWishlistStore.getState().setItems([]);
    set({ token: null, user: null });
  },
  setUser: (user) => set({ user }),
}));

export const useCartStore = create((set, get) => ({
  items: [],
  total: 0,
  setItems: (items, total) => set({ items, total }),
  addItem: (product, quantity) => {
    const { items } = get();
    const existing = items.find(item => item.product_id === product.id);

    if (existing) {
      const updated = items.map(item =>
        item.product_id === product.id
          ? { ...item, quantity: item.quantity + quantity }
          : item
      );
      set({ items: updated });
    } else {
      set({ items: [...items, { ...product, product_id: product.id, quantity }] });
    }
  },
  removeItem: (productId) => {
    const { items } = get();
    set({ items: items.filter(item => item.product_id !== productId) });
  },
  updateQuantity: (productId, quantity) => {
    const { items } = get();
    if (quantity <= 0) {
      set({ items: items.filter(item => item.product_id !== productId) });
    } else {
      set({
        items: items.map(item =>
          item.product_id === productId ? { ...item, quantity } : item
        )
      });
    }
  },
  clearCart: () => set({ items: [], total: 0 }),
}));

export const useWishlistStore = create((set, get) => ({
  items: [],
  isInWishlist: (productId) => {
    const { items } = get();
    return items.some(item => item.id === productId);
  },
  setItems: (items) => set({ items }),
  addItem: (product) => {
    const { items } = get();
    if (!items.find(item => item.id === product.id)) {
      set({ items: [...items, product] });
      wishlistAPI.addToWishlist(product.id).catch(() => set({ items }));
    }
  },
  removeItem: (productId) => {
    const { items } = get();
    set({ items: items.filter(item => item.id !== productId) });
    wishlistAPI.removeFromWishlist(productId).catch(() => set({ items }));
  },
}));

export const useProductStore = create((set) => ({
  products: [],
  loading: false,
  filters: {
    category: null,
    search: '',
    minPrice: 0,
    maxPrice: 100000,
    sort: 'rating',
  },
  setProducts: (products) => set({ products }),
  setLoading: (loading) => set({ loading }),
  setFilters: (filters) => set((state) => ({
    filters: { ...state.filters, ...filters }
  })),
}));
