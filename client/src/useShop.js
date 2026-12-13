import { useLocation, useNavigate } from 'react-router-dom';
import { cartAPI, wishlistAPI } from './api.js';
import { toast, useAuthStore, useCartStore, useWishlistStore } from './store.js';
import { errorText } from './format.js';

// Shared Add to Cart / Buy Now / Wishlist actions for product cards and the product page.
export default function useShop() {
  const navigate = useNavigate();
  const location = useLocation();
  const token = useAuthStore((s) => s.token);

  const requireLogin = () => {
    if (token) return true;
    toast('Please log in to continue');
    navigate('/login', { state: { from: location.pathname + location.search } });
    return false;
  };

  const addToCart = async (productId, quantity = 1, { silent } = {}) => {
    if (!requireLogin()) return false;
    try {
      const { data } = await cartAPI.add(productId, quantity);
      useCartStore.getState().setCart(data);
      if (!silent) toast(data.message, 'success');
      return true;
    } catch (err) {
      toast(errorText(err, 'Could not add to cart'), 'error');
      return false;
    }
  };

  // Add to Cart takes the shopper to the cart so they see the item there.
  const goToCart = async (productId, quantity) => {
    if (await addToCart(productId, quantity)) navigate('/cart');
  };

  // Buy Now also puts the item in the cart, then jumps straight to checkout.
  const buyNow = async (productId, quantity) => {
    if (await addToCart(productId, quantity, { silent: true })) navigate('/checkout');
  };

  const toggleWishlist = async (productId) => {
    if (!requireLogin()) return;
    const store = useWishlistStore.getState();
    const inList = store.has(productId);
    store.setIds(inList ? store.ids.filter((x) => x !== productId) : [...store.ids, productId]);
    try {
      if (inList) await wishlistAPI.remove(productId);
      else await wishlistAPI.add(productId);
      toast(inList ? 'Removed from your wishlist' : 'Added to your wishlist', 'success');
    } catch (err) {
      store.setIds(store.ids);
      toast(errorText(err), 'error');
    }
  };

  return { addToCart, goToCart, buyNow, toggleWishlist };
}
