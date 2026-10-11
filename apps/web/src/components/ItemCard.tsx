import type { MenuItem } from "../types";
import { money } from "../format";

interface Props {
  item: MenuItem;
  onAdd: (item: MenuItem) => void;
  onOpen: (item: MenuItem) => void;
}

export function ItemCard({ item, onAdd, onOpen }: Props) {
  return (
    <article className={`item-card${item.isAvailable ? "" : " item-card--disabled"}`}>
      <button
        className="item-card__media"
        type="button"
        onClick={() => onOpen(item)}
        aria-label={`View ${item.name}`}
      >
        {item.imageUrl ? (
          <img className="item-card__img" src={item.imageUrl} alt={item.name} loading="lazy" />
        ) : (
          <span className="item-card__emoji">{item.emoji ?? "🍽️"}</span>
        )}
      </button>

      <div className="item-card__body">
        <h3 className="item-card__name">{item.name}</h3>
        <p className="item-card__desc">{item.description}</p>
        <div className="item-card__foot">
          <span className="price">{money(item.price)}</span>
          <button
            className="btn btn--primary btn--sm"
            type="button"
            disabled={!item.isAvailable}
            onClick={() => onAdd(item)}
          >
            {item.isAvailable ? "Add" : "Unavailable"}
          </button>
        </div>
      </div>
    </article>
  );
}
