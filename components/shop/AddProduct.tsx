"use client";
import { useRef, useState, useEffect } from "react";
import { AccountDialog } from "@/components/AccountTrigger";
import { useCustomer } from "@/components/CustomerAccount";
import { createPortal } from "react-dom";
import { CheckCircle2, ShoppingCart, X } from "lucide-react";
import ShopImage from "@/components/ShopImage";
import Link from "next/link";
import { useCart } from "@/contexts/CartContext";
import { formatKes, type Product } from "@/lib/dropship/catalog";
import { MAX_LINE_QUANTITY } from "@/lib/dropship/limits";

function CartSignIn({
  onClose,
  onReady,
}: {
  onClose: () => void;
  onReady: () => void;
}) {
  const { email, error } = useCustomer();
  useEffect(() => {
    if (email) onReady();
  }, [email, onReady]);
  if (email === null && !error)
    return (
      <span className="sr-only" role="status">
        Checking account
      </span>
    );
  if (email) return null;
  return <AccountDialog onClose={onClose} onVerified={onReady} />;
}

export default function AddProduct({
  product,
  selection,
  quantity = 1,
}: {
  product: Product;
  selection?: { color: string; size: string };
  quantity?: number;
}) {
  const { addToCart, cart } = useCart();
  const dialog = useRef<HTMLDialogElement | null>(null);
  const [stage, setStage] = useState<"options" | "account" | "added" | null>(
    null,
  );
  const [size, setSize] = useState("");
  const [color, setColor] = useState("");
  const [notice, setNotice] = useState("");
  const { id, image, name, category, price, sizes, colors } = product;
  const chosen = selection ?? { size, color };
  const key = [id, chosen.size, chosen.color].join("::");
  const existing = cart.find((line) => line.key === key)?.quantity ?? 0;
  const ready =
    (!sizes.length || chosen.size) && (!colors.length || chosen.color);
  function add() {
    if (!ready) {
      setStage("options");
      return;
    }
    const amount = Math.min(quantity, MAX_LINE_QUANTITY - existing);
    if (amount > 0)
      addToCart({
        key,
        id,
        image,
        name,
        category,
        price,
        size: chosen.size || null,
        color: chosen.color || null,
        quantity: amount,
      });
    setNotice(
      amount < quantity
        ? "Your cart now holds the maximum of " +
            MAX_LINE_QUANTITY +
            " for this item."
        : "",
    );
    dialog.current?.close();
    setStage("account");
  }
  function close() {
    dialog.current?.close();
    setStage(null);
    setColor("");
    setSize("");
  }
  if (!product.inStock)
    return selection ? (
      <button disabled className="purchase-cta">
        Out of stock
      </button>
    ) : null;
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={"Add " + name + " to cart"}
        className={selection ? "purchase-cta" : "quick-cart"}
        disabled={stage === "account"}
        onClick={add}
      >
        <ShoppingCart size={selection ? 21 : 17} />
        {selection ? "Add to cart" : null}
      </button>
      {stage === "account" && (
        <CartSignIn onClose={close} onReady={() => setStage("added")} />
      )}
      {stage &&
        stage !== "account" &&
        createPortal(
          <dialog
            ref={(node) => {
              dialog.current = node;
              if (node && !node.open) node.showModal();
            }}
            aria-labelledby={"cart-title-" + id}
            className="purchase-dialog"
            onCancel={close}
            onClick={(e) => {
              if (e.target === e.currentTarget) close();
            }}
          >
            <div className="p-5 sm:p-6">
              <div className="flex items-center justify-between gap-3 border-b pb-4">
                <h2
                  id={"cart-title-" + id}
                  aria-live="polite"
                  className="flex items-center gap-2 text-lg font-semibold"
                >
                  {stage === "options" ? (
                    "Choose options"
                  ) : (
                    <>
                      <CheckCircle2 color="#097a4c" />
                      {notice ? "Cart limit reached" : "Added to cart"}
                    </>
                  )}
                </h2>
                <button
                  type="button"
                  onClick={close}
                  aria-label="Close"
                  className="p-2"
                >
                  <X size={21} />
                </button>
              </div>
              <div className="flex items-center gap-4 py-5">
                {image && (
                  <ShopImage
                    src={image}
                    alt=""
                    width={90}
                    height={90}
                    sizes="80px"
                    edge={256}
                    className="h-20 w-20 object-scale-down"
                  />
                )}
                <div className="min-w-0">
                  <p className="line-clamp-2 break-words">{name}</p>
                  {stage === "added" && (
                    <p className="my-1 text-sm text-gray-600">
                      {[chosen.size, chosen.color, "Qty in cart " + existing]
                        .filter(Boolean)
                        .join(" / ")}
                    </p>
                  )}
                  <strong>
                    {formatKes(price * (stage === "added" ? existing : 1))}
                  </strong>
                </div>
              </div>
              {stage === "options" ? (
                <>
                  {sizes.length > 0 && (
                    <label>
                      Size
                      <select
                        className="field mb-4"
                        value={size}
                        onChange={(e) => setSize(e.target.value)}
                      >
                        <option value="">Select size</option>
                        {sizes.map((s) => (
                          <option key={s}>{s}</option>
                        ))}
                      </select>
                    </label>
                  )}
                  {colors.length > 0 && (
                    <label>
                      Colour
                      <select
                        className="field mb-4"
                        value={color}
                        onChange={(e) => setColor(e.target.value)}
                      >
                        <option value="">Select colour</option>
                        {colors.map((c) => (
                          <option key={c}>{c}</option>
                        ))}
                      </select>
                    </label>
                  )}
                  <button
                    className="purchase-cta"
                    disabled={!ready}
                    onClick={add}
                  >
                    Add to cart
                  </button>
                </>
              ) : (
                <>
                  {notice && <p className="mb-3 text-sm">{notice}</p>}
                  <Link className="purchase-cta" onClick={close} href="/cart">
                    View cart &amp; checkout
                  </Link>
                  <button
                    type="button"
                    className="mt-3 w-full py-2 font-medium text-forest"
                    onClick={close}
                  >
                    Continue shopping
                  </button>
                </>
              )}
            </div>
          </dialog>,
          document.body,
        )}
    </>
  );
}
