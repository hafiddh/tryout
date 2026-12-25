"use client";

import { useTransition } from "react";
import { hapusRiwayat } from "./actions";

export function HapusRiwayatButton({ id }: { id: string }) {
  const [pending, startTransition] = useTransition();

  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        if (!window.confirm("Hapus riwayat ini?")) return;
        startTransition(() => hapusRiwayat(id));
      }}
      className="inline-flex min-h-11 items-center rounded-lg border border-wrong-border bg-wrong-bg px-3 text-xs font-semibold text-wrong transition hover:opacity-90 active:scale-[.99] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-wrong"
    >
      {pending ? "Menghapus…" : "Hapus"}
    </button>
  );
}
