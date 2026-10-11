import { useNavigate } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { money } from "../format";

export function CartDrawer() {
  const { cart, open, closeCart, setQuantity, remove } = useCart();
  const navigate = useNavigate();

  if (!open) return null;

  const items = cart?.items ?? [];
  const subtotal = cart?.subtotal ?? 0;
  const deliveryFee = cart?.restaurant?.deliveryFee ?? 0;
  const total = subtotal + deliveryFee;

  return (
    <>
      <div className="overlay" onClick={closeCart} />

      <aside className="drawer" role="dialog" aria-modal="true" aria-label="Your cart">
        <header className="drawer__head">
          <h2>Your cart</h2>
          <button className="icon-btn" type="button" onClick={closeCart} aria-label="Close cart">
            ×
          </button>
        </header>

        <div className="drawer__body">
          {items.length === 0 && (
            <p className="empty">Your cart is empty. Add some tasty dishes!</p>
          )}

          {items.map((item) => (
            <div className="cart-line" key={item.id}>
              <span className="cart-line__emoji">
                {item.imageUrl ? (
                  <img className="cart-line__img" src={item.imageUrl} alt={item.name} loading="lazy" />
                ) : (
                  item.emoji ?? "🍽️"
                )}
              </span>
              <div className="cart-line__info">
                <span className="cart-line__name">{item.name}</span>
                <span className="cart-line__price">{money(item.unitPrice)}</span>
              </div>
              <div className="qty qty--sm">
                <button
                  className="qty__btn"
                  type="button"
                  onClick={() => setQuantity(item.id, item.quantity - 1)}
                  aria-label="Decrease"
                >
                  −
                </button>
                <span className="qty__value">{item.quantity}</span>
                <button
                  className="qty__btn"
                  type="button"
                  onClick={() => setQuantity(item.id, item.quantity + 1)}
                  aria-label="Increase"
                >
                  +
                </button>
              </div>
              <button
                className="link-danger"
                type="button"
                onClick={() => remove(item.id)}
              >
                Remove
              </button>
            </div>
          ))}
        </div>

        {items.length > 0 && (
          <footer className="drawer__foot">
            <div className="totals">
              <div className="totals__row">
                <span>Subtotal</span>
                <span>{money(subtotal)}</span>
              </div>
              <div className="totals__row">
                <span>Delivery</span>
                <span>{money(deliveryFee)}</span>
              </div>
              <div className="totals__row totals__row--grand">
                <span>Total</span>
                <span>{money(total)}</span>
              </div>
            </div>
            <button
              className="btn btn--primary btn--block"
              type="button"
              onClick={() => {
                closeCart();
                navigate("/checkout");
              }}
            >
              Go to checkout
            </button>
          </footer>
        )}
      </aside>
    </>
  );
}
