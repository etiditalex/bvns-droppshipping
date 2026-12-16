"use client";
import { useRef, useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { UserRound, X } from "lucide-react";
import Account from "./CustomerAccount";

export function AccountTrigger() {
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!open) return;
    const el = dialog.current!;
    el.showModal();
    const previous = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => {
      el.close();
      document.documentElement.style.overflow = previous;
    };
  }, [open]);
  return (
    <>
      <button
        type="button"
        className="inline-flex items-center gap-1.5"
        aria-label="My account"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <UserRound size={22} />
        <span className="hidden xl:inline">Account</span>
      </button>
      {open &&
        createPortal(
          <dialog
            ref={dialog}
            aria-label="BVNS account"
            className="account-dialog"
            onCancel={(e) => {
              e.preventDefault();
              setOpen(false);
            }}
            onClick={(e) => {
              if (
                e.target === e.currentTarget ||
                (e.target instanceof Element && e.target.closest("a"))
              )
                setOpen(false);
            }}
          >
            <div className="account-panel">
              <button
                type="button"
                className="account-close"
                aria-label="Close account"
                onClick={() => setOpen(false)}
              >
                <X size={24} />
              </button>
              <Account popup />
            </div>
          </dialog>,
          document.body,
        )}
    </>
  );
}
