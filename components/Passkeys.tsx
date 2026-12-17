"use client";
import { useState } from "react";
import { KeyRound } from "lucide-react";
import {
  browserSupportsWebAuthn,
  startRegistration,
  startAuthentication,
} from "@simplewebauthn/browser";

type Saved = { id: string; created_at: string; last_used: string | null };
async function request(body: object) {
  const res = await fetch("/api/account/passkey", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw Error(data.error || "Please try again.");
  return data;
}
export default function Passkeys({
  onSuccess,
  compact = false,
}: {
  onSuccess?: (email: string) => void;
  compact?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [keys, setKeys] = useState<Saved[] | null>(null);
  async function run(
    purpose: "login" | "register" | "list" | "remove",
    id?: string,
  ) {
    if (busy) return;
    if (
      purpose === "remove" &&
      !window.confirm(
        "Remove this passkey from BVNS? You can still sign in with email or Google.",
      )
    )
      return;
    setBusy(true);
    setMessage("");
    try {
      if (purpose === "login" || purpose === "register") {
        if (!browserSupportsWebAuthn())
          throw Error(
            "Use a passkey-compatible browser or sign in with email.",
          );
        const { options } = await request({ purpose });
        const response =
          purpose === "login"
            ? await startAuthentication({ optionsJSON: options })
            : await startRegistration({ optionsJSON: options });
        const data = await request({ purpose, response });
        if (purpose === "login") {
          onSuccess?.(data.email);
          return;
        }
        setMessage("Passkey saved. Use it next time you sign in.");
      } else if (purpose === "remove") {
        await request({ purpose, id });
        setMessage("Passkey removed from BVNS.");
      }
      setKeys((await request({ purpose: "list" })).keys);
    } catch (e) {
      setMessage(
        e instanceof Error && e.name === "Error"
          ? e.message
          : "Passkey request cancelled or unavailable. Try again or use email.",
      );
    } finally {
      setBusy(false);
    }
  }
  const status = message && (
    <p role="status" className="mt-2 text-sm text-gray-700">
      {message}
    </p>
  );
  if (onSuccess)
    return (
      <div className="grid justify-items-center text-center">
        <button
          type="button"
          disabled={busy}
          style={{ cursor: busy ? "wait" : "pointer" }}
          className="flex items-center gap-2 text-sm"
          onClick={() => run("login")}
        >
          <KeyRound size={compact ? 40 : 20} color="#1976ee" aria-hidden />
          {busy
            ? "Please wait..."
            : compact
              ? "Passkey"
              : "Sign in with a passkey"}
        </button>
        {status}
      </div>
    );
  return (
    <div className="mt-6 border-t pt-4 text-sm">
      <h2 className="text-lg font-semibold">Passkeys</h2>
      <p className="my-2 text-gray-600">
        Sign in with your fingerprint, face or device PIN. BVNS never receives
        your biometric data.
      </p>
      <div className="flex flex-wrap gap-4 text-[#097a4c]">
        <button
          type="button"
          disabled={busy}
          onClick={() => run("register")}
          className="flex items-center gap-2 font-medium"
        >
          <KeyRound size={18} />
          Add passkey
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => run("list")}
          className="underline"
        >
          Manage passkeys
        </button>
      </div>
      {status}
      {keys?.length === 0 && <p className="mt-3">No passkeys saved.</p>}
      {keys?.map((k, i) => (
        <div
          key={k.id}
          className="mt-3 flex items-center justify-between gap-2 border-t pt-2"
        >
          <div>
            Passkey {i + 1} · Added{" "}
            {new Date(k.created_at).toLocaleString("en-KE")}
            <br />
            {k.last_used
              ? "Last used " + new Date(k.last_used).toLocaleString("en-KE")
              : "Not yet used"}
          </div>
          <button
            type="button"
            disabled={busy}
            className="text-red-700 underline"
            onClick={() => run("remove", k.id)}
          >
            Remove
          </button>
        </div>
      ))}
    </div>
  );
}
