import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, Trash2 } from 'lucide-react';
import { wishlistAPI } from '../api.js';
import { toast, useWishlistStore } from '../store.js';
import useShop from '../useShop.js';
import { img } from '../format.js';
import { Empty, Img, Price, Rating, Spinner, StockNote } from '../components/ui.jsx';

export default function Wishlist() {
  const [items, setItems] = useState(null);
  const { goToCart } = useShop();

  useEffect(() => {
    wishlistAPI.get().then(({ data }) => { setItems(data); useWishlistStore.getState().setIds(data.map((p) => p.id)); }).catch(() => setItems([]));
  }, []);

  const remove = async (id) => {
    await wishlistAPI.remove(id);
    const next = items.filter((p) => p.id !== id);
    setItems(next);
    useWishlistStore.getState().setIds(next.map((p) => p.id));
    toast('Removed from your wishlist');
  };

  if (!items) return <Spinner />;
  return (
    <div className="mx-auto max-w-5xl px-4 py-4">
      {items.length === 0 ? (
        <Empty icon={Heart} title="Your wishlist is empty" text="Tap the heart on any product to save it here." action={<Link to="/products" className="btn-primary">Explore products</Link>} />
      ) : (
        <div className="panel">
          <p className="border-b px-5 py-3 font-semibold">My Wishlist ({items.length})</p>
          {items.map((p) => (
            <div key={p.id} className="flex gap-4 border-b px-5 py-4 last:border-0">
              <Link to={`/product/${p.id}`}><Img src={img(p.image, 140)} alt={p.name} className={`h-20 w-20 rounded object-cover ${p.stock === 0 ? 'grayscale' : ''}`} /></Link>
              <div className="flex-1 space-y-1">
                <Link to={`/product/${p.id}`} className="text-sm font-medium hover:text-brand-700">{p.name}</Link>
                <Rating value={p.rating} count={p.rating_count} small />
                <Price price={p.price} mrp={p.mrp} />
                <StockNote stock={p.stock} />
              </div>
              <div className="flex flex-col items-end justify-between">
                <button onClick={() => remove(p.id)} aria-label="Remove from wishlist" className="text-slate-400 hover:text-red-600"><Trash2 size={18} /></button>
                <button disabled={p.stock === 0} onClick={() => goToCart(p.id)} className="btn-primary px-3 py-1.5 text-xs">Move to cart</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
