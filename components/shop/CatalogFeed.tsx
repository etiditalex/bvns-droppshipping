"use client";
import { useEffect, useRef, useState } from "react";
import type { CatalogPage } from "@/lib/dropship/catalog-page";
import ProductCard from "./ProductCard";
export function useCatalog(params: string, initial?: CatalogPage) {
  const [state, setState] = useState({
    params,
    products: initial?.products ?? [],
    next: initial ? initial.next : 0,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [request, load] = useState({ params, offset: 0 });
  if (request.params !== params) load({ params, offset: 0 });
  const same = state.params === params;
  const next = same ? state.next : 0;
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const ctl = new AbortController();
    async function run() {
      const offset = request?.params === params ? request.offset : 0;
      if (!offset && initial) {
        setState({ params, ...initial });
        setBusy(false);
        setError("");
        return;
      }
      setBusy(true);
      setError("");
      try {
        const res = await fetch(
          "/api/catalog?" + params + "&offset=" + offset,
          { signal: ctl.signal },
        );
        if (!res.ok) throw Error();
        const page: CatalogPage = await res.json();
        if (ctl.signal.aborted) return;
        setState((old) => {
          const existing = old.params === params && offset ? old.products : [];
          return {
            params,
            next: page.next,
            products: [
              ...new Map(
                [...existing, ...page.products].map((p) => [p.id, p]),
              ).values(),
            ],
          };
        });
      } catch {
        if (!ctl.signal.aborted) setError("Products could not be loaded.");
      } finally {
        if (!ctl.signal.aborted) setBusy(false);
      }
    }
    void run();
    return () => ctl.abort();
  }, [params, request, initial]);
  useEffect(() => {
    const button = ref.current;
    if (
      !button ||
      busy ||
      error ||
      next === null ||
      !same ||
      !next ||
      !("IntersectionObserver" in window)
    )
      return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          observer.disconnect();
          load({ params, offset: next });
        }
      },
      { rootMargin: "420px" },
    );
    observer.observe(button);
    return () => observer.disconnect();
  }, [params, busy, error, next, same]);
  const more =
    next !== null ? (
      <div ref={ref} className="my-5 text-center">
        {error && <p role="alert">{error}</p>}
        {initial &&
        new URLSearchParams(params).has("department") &&
        next > 0 ? (
          <a
            href={"?page=" + (1 + next / 24)}
            aria-disabled={busy}
            className="market-more mx-auto rounded-full bg-[#d52031] px-6 py-2 text-white"
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
              e.preventDefault();
              if (!busy) load({ params, offset: next });
            }}
          >
            {busy ? "Loading..." : error ? "Try again" : "View more"}
          </a>
        ) : (
          <button
            type="button"
            disabled={busy}
            className="market-more mx-auto rounded-full bg-[#d52031] px-6 py-2 text-white"
            onClick={() => load({ params, offset: next })}
          >
            {busy ? "Loading..." : error ? "Try again" : "View more"}
          </button>
        )}
      </div>
    ) : null;
  return {
    products: same ? state.products : [],
    more,
    empty: same && !busy && !error && !state.products.length && next === null,
  };
}
export function DepartmentFeed({
  initial,
  department,
}: {
  initial: CatalogPage;
  department: string;
}) {
  const { products, more, empty } = useCatalog(
    new URLSearchParams({ department }).toString(),
    initial,
  );
  return (
    <>
      {empty && (
        <p className="mt-8 text-sm text-ink-muted">
          Products in this department will show here as they are added to the
          shop.
        </p>
      )}
      <ul className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {products.map((p, index) => (
          <li key={p.id}>
            <ProductCard product={p} priority={index < 4} />
          </li>
        ))}
      </ul>
      {more}
    </>
  );
}
