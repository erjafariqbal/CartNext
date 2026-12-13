import axios from 'axios';
import { useAuthStore } from './store.js';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  }
});

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Auth API
export const authAPI = {
  register: (email, password, name) =>
    api.post('/auth/register', { email, password, name }),
  login: (email, password) =>
    api.post('/auth/login', { email, password }),
  getProfile: () => api.get('/auth/profile'),
  updateProfile: (data) => api.put('/auth/profile', data),
};

// Products API
export const productsAPI = {
  getCategories: () => api.get('/products/categories'),
  getProducts: (params) => api.get('/products', { params }),
  getProduct: (id) => api.get(`/products/${id}`),
  addReview: (productId, data) => api.post(`/products/${productId}/review`, data),
};

// Cart API
export const cartAPI = {
  getCart: () => api.get('/cart'),
  addToCart: (productId, quantity) =>
    api.post('/cart/add', { productId, quantity }),
  updateCartItem: (itemId, quantity) =>
    api.put(`/cart/${itemId}`, { quantity }),
  removeFromCart: (itemId) => api.delete(`/cart/${itemId}`),
  clearCart: () => api.delete('/cart'),
};

// Wishlist API
export const wishlistAPI = {
  getWishlist: () => api.get('/wishlist'),
  addToWishlist: (productId) =>
    api.post('/wishlist/add', { productId }),
  removeFromWishlist: (productId) =>
    api.delete(`/wishlist/${productId}`),
  checkWishlist: (productId) =>
    api.get(`/wishlist/check/${productId}`),
};

// Orders API
export const ordersAPI = {
  getOrders: () => api.get('/orders'),
  getOrder: (orderId) => api.get(`/orders/${orderId}`),
  createOrder: (data) => api.post('/orders/create', data),
  updateOrderStatus: (orderId, status) =>
    api.put(`/orders/${orderId}/status`, { status }),
};

// Payment API
export const paymentAPI = {
  createPaymentIntent: (orderId, amount) =>
    api.post('/payment/create-intent', { orderId, amount }),
  confirmPayment: (orderId, paymentIntentId) =>
    api.post('/payment/confirm', { orderId, paymentIntentId }),
  getPaymentStatus: (orderId) =>
    api.get(`/payment/${orderId}`),
};

export default api;
