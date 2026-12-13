import { useNavigate } from 'react-router-dom';
import { cartAPI } from './api.js';
import { useAuthStore, useCartStore } from './store.js';

export default function useShop() {
  const navigate = useNavigate();
  const token = useAuthStore((state) => state.token);
  const setItems = useCartStore((state) => state.setItems);

  const addToCart = async (productId, quantity = 1) => {
    if (!token) {
      navigate('/login');
      return false;
    }
    try {
      const { data } = await cartAPI.addToCart(productId, quantity);
      setItems(data.items, data.total);
      return true;
    } catch (error) {
      alert(error.response?.data?.error || 'Failed to add to cart');
      return false;
    }
  };

  const goToCart = async (productId, quantity) => {
    if (await addToCart(productId, quantity)) navigate('/cart');
  };

  const buyNow = async (productId, quantity) => {
    if (await addToCart(productId, quantity)) navigate('/checkout');
  };

  return { addToCart, goToCart, buyNow };
}
