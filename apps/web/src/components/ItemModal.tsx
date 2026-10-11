import { useState } from "react";
import type { MenuItem } from "../types";
import { money } from "../format";

interface Props {
  item: MenuItem;
  onClose: () => void;
  onAdd: (item: MenuItem, quantity: number) => void;
}

export function ItemModal({ item, onClose, onAdd }: Props) {
  const [quantity, setQuantity] = useState(1);

  return (
    <>
      <div className="overlay" onClick={onClose} />
      <div className="modal" role="dialog" aria-modal="true">
        <button className="icon-btn modal__close" type="button" onClick={onClose} aria-label="Close">
          ×
        </button>

        <div className="modal__media">
          {item.imageUrl ? (
            <img className="modal__img" src={item.imageUrl} alt={item.name} />
          ) : (
            item.emoji ?? "🍽️"
          )}
        </div>

        <div className="modal__content">
          <h2>{item.name}</h2>
          <p className="modal__desc">{item.description}</p>
          <p className="modal__price">{money(item.price)}</p>

          <div className="qty">
            <button
              className="qty__btn"
              type="button"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              aria-label="Decrease quantity"
            >
              −
            </button>
            <span className="qty__value">{quantity}</span>
            <button
              className="qty__btn"
              type="button"
              onClick={() => setQuantity((q) => q + 1)}
              aria-label="Increase quantity"
            >
              +
            </button>
          </div>

          <button
            className="btn btn--primary btn--block"
            type="button"
            onClick={() => onAdd(item, quantity)}
          >
            Add {quantity} · {money(item.price * quantity)}
          </button>
        </div>
      </div>
    </>
  );
}
