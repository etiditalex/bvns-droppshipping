"use client";
import { useEffect, useState, useRef, useId } from "react";
import { Search } from "lucide-react";
import ShopImage from "@/components/ShopImage";
import ImageSearch from "./ImageSearch";
type Hint = { id: number; name: string; image: string; price: number };
export default function ProductSearch({ query }: { query: string }) {
  const [value, setValue] = useState(query);
  const [open, setOpen] = useState(false);
  const [matches, setItems] = useState<Hint[]>([]);
  const [limit, setLimit] = useState(6);
  const items = matches.slice(0, limit);
  const [active, setActive] = useState(-1);
  const form = useRef<HTMLFormElement>(null);
  const id = useId();
  const term = value.trim();
  const visible = open && items.length > 0;
  useEffect(() => {
    if (!open) return;
    const viewport = window.visualViewport;
    function fit() {
      if (!form.current) return;
      const bottom = viewport ? viewport.offsetTop + viewport.height : window.innerHeight;
      const available = bottom - form.current.getBoundingClientRect().bottom - 28;
      const height = parseFloat(getComputedStyle(form.current).getPropertyValue("--hint-height")) || 62;
      const count = Math.max(1, Math.min(6, Math.floor(available / height)));
      setLimit(count);
      setActive(index => index >= count ? -1 : index);
    }
    fit();
    window.addEventListener("resize", fit);
    viewport?.addEventListener("resize", fit);
    viewport?.addEventListener("scroll", fit);
    return () => {
      window.removeEventListener("resize", fit);
      viewport?.removeEventListener("resize", fit);
      viewport?.removeEventListener("scroll", fit);
    };
  }, [open]);
  function close() {
    setOpen(false);
    setActive(-1);
  }
  useEffect(() => {
    function outside(event: PointerEvent) {
      if (!form.current?.contains(event.target as Node)) close();
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, []);
  useEffect(() => {
    if (!open || term.length < 2 || term.length > 100) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(
          "/api/catalog/suggest?q=" + encodeURIComponent(term),
          { signal: controller.signal },
        );
        if (!response.ok) return;
        const list = await response.json();
        if (!controller.signal.aborted && Array.isArray(list)) setItems(list);
      } catch {
        /* Full search is still available. */
      }
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [term, open]);
  return (
    <form
      ref={form}
      role="search"
      action="/"
      className="product-search"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) close();
      }}
      onSubmit={(e) => {
        if (visible && active >= 0) {
          e.preventDefault();
          window.location.assign("/product/" + items[active].id);
        }
        close();
      }}
    >
      <input
        type="search"
        name="q"
        value={value}
        placeholder="Search products"
        aria-label="Search products"
        required
        autoComplete="off"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={visible}
        aria-controls={visible ? id : undefined}
        aria-activedescendant={
          visible && active >= 0 ? id + "-" + active : undefined
        }
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setValue(e.target.value);
          setActive(-1);
          setItems([]);
          setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === "Escape" && open) {
            e.preventDefault();
            close();
            return;
          }
          if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
          setOpen(true);
          if (!items.length) return;
          e.preventDefault();
          const next =
            e.key === "ArrowDown"
              ? (active + 1) % items.length
              : active <= 0
                ? items.length - 1
                : active - 1;
          setActive(next);
        }}
      />
      <ImageSearch onOpen={close} />
      <button aria-label="Search" onPointerDown={() => setActive(-1)}>
        <Search size={20} />
      </button>
      {visible && (
        <div
          className="product-hints"
          id={id}
          role="listbox"
          aria-label="Suggested products"
        >
          {items.map((item, i) => (
            <a
              href={"/product/" + item.id}
              key={item.id}
              id={id + "-" + i}
              role="option"
              aria-selected={i === active}
              tabIndex={-1}
              onMouseDown={(e) => e.preventDefault()}
            >
              {item.image ? (
                <ShopImage
                  alt=""
                  src={item.image}
                  width={44}
                  height={44}
                  sizes="44px"
                  edge={225}
                />
              ) : (
                <Search size={18} />
              )}
              <span>{item.name}</span>
              <strong>KSh {item.price.toLocaleString("en-KE")}</strong>
            </a>
          ))}
        </div>
      )}
    </form>
  );
}
