"use client";
import { ClipboardList } from "lucide-react";
export default function CheckoutProblem() {
  return (
    <div
      role="alert"
      className="flex min-h-[227px] flex-col items-center justify-center gap-4 px-5 text-center text-[17px] text-[#666]"
    >
      <ClipboardList className="text-[#999]" size={52} strokeWidth={1.65} />
      <p>
        Oops! Something went wrong. Please{" "}
        <button className="underline" onClick={() => window.location.reload()}>
          refresh the page
        </button>{" "}
        and try again.
      </p>
    </div>
  );
}
