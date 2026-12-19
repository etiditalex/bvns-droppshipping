"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type Feedback = {
  count: number;
  average: number | null;
  matches: number;
  eligible: boolean;
  mine: number | null;
  myMatch: boolean | null;
};

export default function VerifiedFeedback({ id }: { id: number }) {
  const url = "/api/product-reviews?product=" + id;
  const [data, setData] = useState<Feedback | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    let controller: AbortController;
    const load = () => {
      controller?.abort();
      controller = new AbortController();
      const { signal } = controller;
      fetch(url, { signal, cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((result) => {
          if (!signal.aborted) setData(result);
        })
        .catch(() => {
          if (!signal.aborted) setData(null);
        });
    };
    load();
    window.addEventListener("bvns-login", load);
    return () => {
      controller.abort();
      window.removeEventListener("bvns-login", load);
    };
  }, [url]);
  if (!data) return null;
  return (
    <div className="mb-6 border-b pb-5">
      <h2>Verified BVNS purchases</h2>
      {data.count ? (
        <p>
          <strong>{data.average?.toFixed(1)} / 5</strong> · {data.count}{" "}
          verified {data.count === 1 ? "buyer" : "buyers"}
          <br />
          {data.matches} of {data.count} said the item matched its description.
        </p>
      ) : (
        <p>No verified BVNS ratings yet.</p>
      )}
      {data.eligible ? (
        <form
          className="mt-3 flex flex-wrap items-end gap-3 text-sm"
          onSubmit={async (e) => {
            e.preventDefault();
            const fields = new FormData(e.currentTarget);
            setBusy(true);
            setMessage("");
            try {
              const res = await fetch(url, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  stars: Number(fields.get("stars")),
                  matches: fields.get("matches") === "yes",
                }),
              });
              if (!res.ok) throw new Error();
              setData(await res.json());
              setMessage("Thank you. Your rating is included above.");
            } catch {
              setMessage(
                "We couldn’t save your rating. Check your sign-in and try again.",
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          <label>
            Your rating
            <select
              required
              name="stars"
              className="mt-1 block rounded border p-2"
              defaultValue={data.mine ?? ""}
            >
              <option value="">Choose</option>
              {[5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n}>
                  {n} / 5
                </option>
              ))}
            </select>
          </label>
          <label>
            Did it match the description?
            <select
              required
              className="mt-1 block rounded border p-2"
              name="matches"
              defaultValue={
                data.myMatch == null ? "" : data.myMatch ? "yes" : "no"
              }
            >
              <option value="">Choose</option>
              <option value="yes">Yes</option>
              <option value="no">No</option>
            </select>
          </label>
          <button
            disabled={busy}
            className="rounded-full bg-[#097a4c] px-5 py-2 text-white"
          >
            {busy ? "Saving…" : data.mine ? "Update rating" : "Submit rating"}
          </button>
          <span role="status">{message}</span>
        </form>
      ) : (
        <p className="text-sm">
          Only buyers with a paid, delivered order can rate this item.{" "}
          <Link className="underline" href="/account#orders">
            Check your orders
          </Link>
        </p>
      )}
    </div>
  );
}
