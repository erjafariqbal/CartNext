import axios from 'axios';
import { useAuthStore } from './store.js';

// Requests go through the Vite proxy (/api -> http://localhost:5001), so the browser never needs CORS.
const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || '/api', timeout: 20000 });

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    // Expired or revoked session: sign out locally so the UI does not get stuck.
    if (err.response?.status === 401 && useAuthStore.getState().token && !err.config.url.startsWith('/auth/login')) {
      useAuthStore.getState().logout();
    }
    return Promise.reject(err);
  }
);

export const authAPI = {
  register: (data) => api.post('/auth/register', data),
  login: (email, password) => api.post('/auth/login', { email, password }),
  profile: () => api.get('/auth/profile'),
  updateProfile: (data) => api.put('/auth/profile', data),
  changePassword: (data) => api.put('/auth/password', data),
  logoutAll: () => api.post('/auth/logout-all'),
};

export const productsAPI = {
  categories: () => api.get('/products/categories'),
  list: (params) => api.get('/products', { params }),
  home: () => api.get('/products/home'),
  suggest: (q) => api.get('/products/suggest', { params: { q } }),
  get: (id) => api.get(`/products/${id}`),
  delivery: (id, pincode) => api.get(`/products/${id}/delivery`, { params: { pincode } }),
  review: (id, data) => api.post(`/products/${id}/reviews`, data),
};

export const cartAPI = {
  get: (coupon) => api.get('/cart', { params: coupon ? { coupon } : {} }),
  add: (productId, quantity = 1) => api.post('/cart', { productId, quantity }),
  update: (productId, data) => api.patch(`/cart/${productId}`, data),
  remove: (productId) => api.delete(`/cart/${productId}`),
};

export const wishlistAPI = {
  get: () => api.get('/wishlist'),
  add: (productId) => api.post('/wishlist', { productId }),
  remove: (productId) => api.delete(`/wishlist/${productId}`),
};

export const addressAPI = {
  list: () => api.get('/addresses'),
  create: (data) => api.post('/addresses', data),
  update: (id, data) => api.put(`/addresses/${id}`, data),
  remove: (id) => api.delete(`/addresses/${id}`),
  makeDefault: (id) => api.post(`/addresses/${id}/default`),
};

export const couponAPI = { list: () => api.get('/coupons') };

export const ordersAPI = {
  list: () => api.get('/orders'),
  get: (id) => api.get(`/orders/${id}`),
  place: (data) => api.post('/orders', data),
  cancel: (id) => api.post(`/orders/${id}/cancel`),
};

export const paymentAPI = {
  config: () => api.get('/payments/config'),
  verify: (orderId) => api.post('/payments/verify', { orderId }),
};

export default api;
