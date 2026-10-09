import { useEffect, useRef, useState, type ReactNode } from "react";

interface DropdownProps {
  label: ReactNode;
  className?: string;
  menuClassName?: string;
  children: (close: () => void) => ReactNode;
}

/**
 * Button that opens a fixed-position menu of actions. Fixed positioning keeps
 * the menu from being clipped by overflow containers (e.g. the admin tables).
 */
export function Dropdown({
  label,
  className = "btn btn--ghost btn--sm",
  menuClassName = "",
  children
}: DropdownProps) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const close = () => {
    setOpen(false);
    setPos(null);
  };

  const toggle = () => {
    if (open) {
      close();
      return;
    }
    const button = buttonRef.current;
    if (!button) return;
    const rect = button.getBoundingClientRect();
    const width = 220;
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
    setPos({ top: rect.bottom + 6, left });
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    const onScroll = () => close();
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [open]);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className={className}
        onClick={toggle}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        {label}
      </button>

      {open && (
        <>
          <div className="dropdown__backdrop" onClick={close} />
          {pos && (
            <div
              ref={menuRef}
              className={`dropdown__menu ${menuClassName}`}
              style={{ top: pos.top, left: pos.left, width: 220 }}
              role="menu"
            >
              {children(close)}
            </div>
          )}
        </>
      )}
    </>
  );
}