import { Plus, X, ShoppingCart } from 'lucide-react';
import type { Cart } from '@/lib/backup/types';

interface Props {
  carts: Cart[];
  activeCartId: string;
  onSwitchCart: (id:string) => void;
  onCreateCart: () => void;
  onDeleteCart: (id:string) => void;
}

export default function CartSelector({ carts, activeCartId, onSwitchCart, onCreateCart, onDeleteCart }: Props) {
  return <div className="cart-tabs" aria-label="Open carts">
    {carts.map(cart => <div key={cart.id} data-active={cart.id===activeCartId}>
      <button aria-pressed={cart.id===activeCartId} onClick={() => onSwitchCart(cart.id)}>
        <ShoppingCart size={18}/>{cart.name} · {cart.items.length}
        {cart.customerPhone && <small>…{cart.customerPhone.slice(-4)}</small>}
      </button>
      {carts.length > 1 && <button aria-label={'Close '+cart.name} onClick={() => {
        if (!cart.items.length || confirm('Remove ' + cart.name + ' and its items?')) onDeleteCart(cart.id);
      }}><X size={16}/></button>}
    </div>)}
    <button className="work-secondary" onClick={onCreateCart}><Plus size={18}/>New cart</button>
  </div>;
}
