"use client";
import Script from "next/script";
import { useEffect, useRef, useState } from "react";

type Config = { enabled: boolean; clientId: string; nonce: string };
type GoogleId = {
  initialize(options: {
    client_id: string;
    nonce: string;
    callback: (response: { credential: string }) => void;
  }): void;
  renderButton(target: HTMLElement, options: Record<string, string>): void;
};
const fallback = "Google sign-in is unavailable. Please use an email code.";
export default function GoogleSignIn({
  onSuccess,
  compact = false,
}: {
  onSuccess: (email: string) => void;
  compact?: boolean;
}) {
  const target = useRef<HTMLDivElement>(null);
  const [config, setConfig] = useState<Config>();
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const success = useRef(onSuccess);
  useEffect(() => {
    success.current = onSuccess;
  }, [onSuccess]);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/account/google", {
      cache: "no-store",
      signal: controller.signal,
    })
      .then((r) => r.json())
      .then((c) => {
        if (!controller.signal.aborted) setConfig(c);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(fallback);
      });
    return () => controller.abort();
  }, []);
  useEffect(() => {
    const el = target.current;
    if (!ready || !config?.enabled || !el) return;
    const id = (window as Window & { google?: { accounts: { id: GoogleId } } })
      .google?.accounts.id;
    if (!id) return;
    let active = true;
    let submitted = false;
    id.initialize({
      client_id: config.clientId,
      nonce: config.nonce,
      callback: async ({ credential }) => {
        if (!active || submitted) return;
        submitted = true;
        setPending(true);
        try {
          const res = await fetch("/api/account/google", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ credential }),
          });
          const data = await res.json();
          if (!res.ok || !data.email) {
            setError(data.error || fallback);
            return;
          }
          if (active) success.current(data.email);
          else window.dispatchEvent(new Event("bvns-login"));
        } catch {
          setError(fallback);
        } finally {
          setPending(false);
        }
      },
    });
    id.renderButton(el, {
      type: compact ? "icon" : "standard",
      size: "large",
      text: "continue_with",
      shape: compact ? "circle" : "rectangular",
    });
    return () => {
      active = false;
      el.replaceChildren();
    };
  }, [config, ready, compact]);
  if (error)
    return (
      <p role="alert" className="max-w-56 text-sm">
        {error}
      </p>
    );
  if (!config?.enabled) return null;
  return (
    <div className="grid justify-items-center gap-1 text-sm">
      <Script
        src="https://accounts.google.com/gsi/client"
        onReady={() => setReady(true)}
        onError={() => setError(fallback)}
      />
      <div ref={target} hidden={pending} />
      {pending ? "Signing in..." : compact && ready ? "Google" : null}
    </div>
  );
}
