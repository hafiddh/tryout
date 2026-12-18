"use client";

import { useState, useTransition } from "react";
import { simpanKunci } from "./actions";

const TRYOUT_LIST = [1, 2, 3, 4, 5] as const;
const FOKUS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cta";

export function FormKunci() {
  const [tryout, setTryout] = useState(1);
  const [teks, setTeks] = useState("");
  const [pesan, setPesan] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function submit() {
    setError(null);
    setPesan(null);
    startTransition(async () => {
      const res = await simpanKunci(tryout, teks);
      if ("error" in res) {
        setError(res.error);
        return;
      }
      setPesan(
        `${res.updated} kunci jawaban tersimpan untuk Tryout ${tryout}.` +
          (res.tidakAda.length > 0
            ? ` Nomor tidak ditemukan: ${res.tidakAda.join(", ")}.`
            : ""),
      );
    });
  }

  return (
    <div className="flex flex-1 flex-col gap-4">
      <div>
        <label
          htmlFor="tryout"
          className="mb-1.5 block text-sm font-semibold text-ink"
        >
          Tryout
        </label>
        <select
          id="tryout"
          value={tryout}
          onChange={(e) => setTryout(Number(e.target.value))}
          className={`min-h-12 w-full rounded-lg border border-line bg-surface px-3 text-sm text-ink ${FOKUS}`}
        >
          {TRYOUT_LIST.map((n) => (
            <option key={n} value={n}>
              Tryout {n}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label
          htmlFor="kunci"
          className="mb-1.5 block text-sm font-semibold text-ink"
        >
          Kunci jawaban (JSON)
        </label>
        <textarea
          id="kunci"
          value={teks}
          onChange={(e) => setTeks(e.target.value)}
          rows={10}
          spellCheck={false}
          placeholder={'{"1":"A","2":"B","3":"C"}'}
          className={`w-full rounded-lg border border-line bg-surface px-3 py-2 font-mono text-sm text-ink ${FOKUS}`}
        />
        <p className="mt-1.5 text-xs leading-relaxed text-muted">
          Format: <code className="font-mono">{'{"1":"A","2":"B"}'}</code> atau{" "}
          <code className="font-mono">
            {'[{"nomor":1,"jawaban":"A"}]'}
          </code>{" "}
          — nomor = nomor soal, nilai A–E.
        </p>
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-lg border border-wrong-border bg-wrong-bg px-4 py-3 text-sm text-wrong"
        >
          {error}
        </p>
      )}
      {pesan && (
        <p
          role="status"
          className="rounded-lg border border-ok-border bg-ok-bg px-4 py-3 text-sm text-ok"
        >
          {pesan}
        </p>
      )}

      <button
        type="button"
        onClick={submit}
        disabled={pending || teks.trim() === ""}
        className={`min-h-12 rounded-lg bg-cta px-4 text-sm font-semibold text-cta-ink transition hover:bg-cta-hover active:scale-[.99] disabled:opacity-60 ${FOKUS}`}
      >
        {pending ? "Menyimpan…" : "Simpan kunci jawaban"}
      </button>
    </div>
  );
}
