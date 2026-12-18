"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { mulaiTryout } from "@/app/actions/tryout";
import {
  HURUF,
  type HasilKuis,
  type Huruf,
  type Soal,
  type Tabel,
} from "@/lib/soal";
import { selesaiTryout, simpanJawaban, simpanPosisi } from "./actions";

type Props = {
  tryout: number;
  soal: Soal[];
  attemptId: string | null;
  nomorAwal: number | null;
  sisaDetik: number;
  tersimpan: Record<string, Huruf>;
  dilihat: string[];
};

const FOKUS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cta";

export function Kuis({
  tryout,
  soal,
  attemptId: attemptAwal,
  nomorAwal,
  sisaDetik,
  tersimpan: tersimpanAwal,
  dilihat: dilihatAwal,
}: Props) {
  const [index, setIndex] = useState(() => {
    if (nomorAwal == null) return 0;
    const i = soal.findIndex((s) => s.nomor === nomorAwal);
    return i >= 0 ? i : 0;
  });
  const [attemptId, setAttemptId] = useState(attemptAwal);
  const [tersimpan, setTersimpan] =
    useState<Record<string, Huruf>>(tersimpanAwal);
  const [pilihan, setPilihan] = useState<Huruf | null>(() => {
    const s =
      (nomorAwal != null
        ? soal.find((x) => x.nomor === nomorAwal)
        : undefined) ?? soal[0];
    return s ? (tersimpanAwal[String(s.nomor)] ?? null) : null;
  });
  const [hasil, setHasil] = useState<HasilKuis | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [menuBuka, setMenuBuka] = useState(false);
  const [terlihat, setTerlihat] = useState<Set<string>>(() => {
    const s = new Set(dilihatAwal);
    const awal =
      (nomorAwal != null
        ? soal.find((x) => x.nomor === nomorAwal)
        : undefined) ?? soal[0];
    if (awal) s.add(String(awal.nomor));
    return s;
  });
  const [sisa, setSisa] = useState(sisaDetik);
  const [pending, startTransition] = useTransition();
  const attemptIdRef = useRef(attemptId);
  const habisRef = useRef(false);

  useEffect(() => {
    attemptIdRef.current = attemptId;
  }, [attemptId]);

  useEffect(() => {
    const target = Date.now() + sisaDetik * 1000;
    const tick = () => {
      const s = Math.max(0, Math.ceil((target - Date.now()) / 1000));
      setSisa(s);
      if (s <= 0 && !habisRef.current) {
        habisRef.current = true;
        const id = attemptIdRef.current;
        startTransition(async () => {
          const res = await selesaiTryout(id);
          if ("error" in res) {
            setError(res.error);
            return;
          }
          setHasil(res.hasil);
          window.scrollTo({ top: 0 });
        });
      }
    };
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const total = soal.length;
  const terjawab = Object.keys(tersimpan).length;
  const jumlahTerlihat = soal.filter((s) => terlihat.has(String(s.nomor))).length;
  const kuning = Math.max(0, jumlahTerlihat - terjawab);

  if (hasil) {
    return (
      <Hasil
        tryout={tryout}
        soal={soal}
        hasil={hasil}
        onUlangi={() => {
          startTransition(async () => {
            await mulaiTryout();
          });
        }}
      />
    );
  }

  const current = soal[index];
  const terakhir = index === total - 1;
  const gambarSoal =
    current.gambar_soal_base64 ||
    (current.jenis === "gambar"
      ? `/soal-gambar/tryout-${tryout}/${current.nomor}.png`
      : null);
  const gambarPilihan =
    current.gambar_pilihan_base64 ||
    (current.jenis === "gambar"
      ? `/soal-gambar/tryout-${tryout}/${current.nomor}-jawaban.png`
      : null);

  function tandaiTerlihat(nomor: number) {
    setTerlihat((prev) => {
      const key = String(nomor);
      if (prev.has(key)) return prev;
      const next = new Set(prev);
      next.add(key);
      return next;
    });
  }

  function keSoal(baru: number) {
    setIndex(baru);
    setPilihan(tersimpan[String(soal[baru].nomor)] ?? null);
    setError(null);
    const nomor = soal[baru].nomor;
    tandaiTerlihat(nomor);
    startTransition(async () => {
      const res = await simpanPosisi(attemptId, nomor);
      if ("error" in res) {
        setError(res.error);
        return;
      }
      setAttemptId(res.attemptId);
    });
  }

  function simpanDanLanjut() {
    if (!pilihan) {
      setError("Pilih jawaban dulu sebelum menyimpan.");
      return;
    }
    setError(null);
    const nomor = current.nomor;
    const jawaban = pilihan;
    const nomorBerikut = terakhir ? null : soal[index + 1].nomor;
    startTransition(async () => {
      const res = await simpanJawaban(
        attemptId,
        nomor,
        jawaban,
        nomorBerikut,
      );
      if ("error" in res) {
        setError(res.error);
        return;
      }
      setAttemptId(res.attemptId);
      const baru = { ...tersimpan, [String(nomor)]: res.pilihan };
      setTersimpan(baru);

      if (terakhir) {
        const akhir = await selesaiTryout(res.attemptId);
        if ("error" in akhir) {
          setError(akhir.error);
          return;
        }
        habisRef.current = true;
        setHasil(akhir.hasil);
        window.scrollTo({ top: 0 });
        return;
      }

      const next = index + 1;
      setIndex(next);
      setPilihan(baru[String(soal[next].nomor)] ?? null);
      tandaiTerlihat(soal[next].nomor);
    });
  }

  function selesai() {
    setError(null);
    startTransition(async () => {
      const res = await selesaiTryout(attemptId);
      if ("error" in res) {
        setError(res.error);
        return;
      }
      habisRef.current = true;
      setHasil(res.hasil);
      window.scrollTo({ top: 0 });
    });
  }

  return (
    <div className="flex flex-1 flex-col">
      <header className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 pt-1">
        <Link
          href="/"
          className={`inline-flex min-h-11 items-center justify-self-start gap-1.5 rounded-lg border border-line bg-surface px-3 text-sm font-semibold text-ink transition hover:border-cta active:scale-[.99] ${FOKUS}`}
        >
          <span aria-hidden="true">←</span>
          Beranda
        </Link>
        <span
          className={`rounded-full px-3 py-1 text-xs font-extrabold tabular-nums ${
            sisa <= 300
              ? "border border-wrong-border bg-wrong-bg text-wrong"
              : "bg-aksen-bg text-aksen"
          }`}
        >
          {formatSisa(sisa)}
        </span>
        <div className="flex items-center gap-1.5 justify-self-end">
          <button
            type="button"
            onClick={() => setMenuBuka(true)}
            aria-label="Daftar soal"
            aria-expanded={menuBuka}
            className={`inline-flex min-h-11 items-center gap-1 rounded-lg border border-line bg-surface px-2.5 text-xs font-semibold text-ink transition hover:border-cta active:scale-[.99] ${FOKUS}`}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M4 6h16M4 12h16M4 18h16" />
            </svg>
            Pilih Nomor
          </button>
        </div>
      </header>

      <div className="mt-3 flex items-center justify-between gap-3 text-xs font-medium text-muted">
        <div className="flex min-w-0 items-center gap-1.5">
          <h1 className="truncate font-medium">Tryout {tryout}</h1>
          {current.kategori && (
            <span className="shrink-0 rounded-full border border-line bg-paper px-2 py-0.5 text-[11px] font-extrabold text-muted">
              {current.kategori}
            </span>
          )}
        </div>
        <span className="shrink-0 tabular-nums">
          Soal {current.nomor} · {index + 1}/{total}
        </span>
      </div>
      <div
        className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-line"
        role="progressbar"
        aria-label="Progres soal"
        aria-valuemin={1}
        aria-valuemax={total}
        aria-valuenow={index + 1}
      >
        <div
          className="h-full rounded-full bg-aksen transition-[width] duration-300"
          style={{ width: `${((index + 1) / total) * 100}%` }}
        />
      </div>

      <section className="mt-5 flex-1 pb-4">
        <div className="rounded-lg border border-line bg-surface p-5">
          {gambarSoal && (
            <img
              key={current.nomor}
              src={srcGambar(gambarSoal)}
              alt={`Gambar soal nomor ${current.nomor}`}
              onError={(e) => {
                e.currentTarget.style.display = "none";
              }}
              className="mb-3 h-auto w-full rounded-md border border-line"
            />
          )}
          {current.tabel && <TabelSoal tabel={current.tabel} />}
          <p
            className={`text-[15px] font-medium leading-relaxed whitespace-pre-line text-ink ${
              current.tabel ? "mt-3" : ""
            }`}
          >
            <span className="mr-1.5 font-bold text-aksen">{current.nomor}.</span>
            {teksSoal(current.soal)}
          </p>
          {gambarPilihan && (
            <img
              key={`p-${current.nomor}`}
              src={srcGambar(gambarPilihan)}
              alt={`Gambar pilihan jawaban nomor ${current.nomor}`}
              onError={(e) => {
                e.currentTarget.style.display = "none";
              }}
              className="mt-3 h-auto w-full rounded-md border border-line"
            />
          )}
        </div>

        <div
          className="mt-4 flex flex-col gap-2.5"
          role="group"
          aria-label="Pilihan jawaban"
        >
          {HURUF.map((huruf) => {
            const teks = current.opsi[huruf];
            if (!teks) return null;
            const aktif = pilihan === huruf;
            return (
              <button
                key={huruf}
                type="button"
                onClick={() => setPilihan(huruf)}
                aria-pressed={aktif}
                className={`flex min-h-12 w-full items-start gap-3 rounded-lg border px-4 py-3 text-left transition active:scale-[.995] ${FOKUS} ${
                  aktif
                    ? "border-aksen bg-aksen-bg"
                    : "border-line bg-surface hover:border-cta"
                }`}
              >
                <span
                  className={`flex size-6 shrink-0 items-center justify-center rounded-md text-xs font-bold ${
                    aktif
                      ? "bg-aksen text-aksen-ink"
                      : "bg-paper text-muted"
                  }`}
                >
                  {huruf}
                </span>
                <span className="flex-1 text-sm leading-relaxed text-ink">
                  {teks}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <div className="sticky bottom-0 -mx-4 mt-auto border-t border-line bg-surface px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
        {error && (
          <p role="alert" className="mb-2 text-center text-xs font-medium text-wrong">
            {error}
          </p>
        )}
        {terakhir && terjawab < total && (
          <p className="mb-2 text-center text-xs text-muted">
            {total - terjawab} soal belum disimpan. Yang belum disimpan tidak
            masuk ringkasan.
          </p>
        )}
        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={simpanDanLanjut}
            disabled={pending || !pilihan || sisa <= 0}
            className={`min-h-12 rounded-lg bg-cta px-4 text-sm font-semibold text-cta-ink transition hover:bg-cta-hover active:scale-[.99] disabled:opacity-60 ${FOKUS}`}
          >
            {pending ? "Menyimpan…" : "Simpan dan Lanjutkan"}
          </button>
          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={() => keSoal(Math.max(0, index - 1))}
              disabled={index === 0 || pending || sisa <= 0}
              className={`min-h-12 flex-1 rounded-lg border border-line bg-surface px-4 text-sm font-semibold text-ink transition hover:border-cta disabled:opacity-40 ${FOKUS}`}
            >
              Sebelumnya
            </button>
            {terakhir ? (
              <button
                type="button"
                onClick={selesai}
                disabled={pending || sisa <= 0}
                className={`min-h-12 flex-[1.4] rounded-lg border border-line bg-surface px-4 text-sm font-semibold text-ink transition hover:border-cta disabled:opacity-60 ${FOKUS}`}
              >
                Selesai & lihat hasil
              </button>
            ) : (
              <button
                type="button"
                onClick={() => keSoal(Math.min(total - 1, index + 1))}
                disabled={pending || sisa <= 0}
                className={`min-h-12 flex-[1.4] rounded-lg border border-line bg-surface px-4 text-sm font-semibold text-ink transition hover:border-cta disabled:opacity-60 ${FOKUS}`}
              >
                Berikutnya
              </button>
            )}
          </div>
        </div>
      </div>

      {menuBuka && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/40"
          role="dialog"
          aria-modal="true"
          aria-label="Daftar soal"
        >
          <button
            type="button"
            aria-label="Tutup daftar soal"
            tabIndex={-1}
            onClick={() => setMenuBuka(false)}
            className="absolute inset-0 cursor-default"
          />
          <div className="relative h-full w-72 max-w-[85vw] overflow-y-auto bg-surface p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-xl">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-ink">Daftar soal</h2>
              <button
                type="button"
                onClick={() => setMenuBuka(false)}
                className={`min-h-9 rounded-lg px-3 text-xs font-semibold text-muted transition hover:text-ink ${FOKUS}`}
              >
                Tutup
              </button>
            </div>
            <p className="mt-2 text-xs font-semibold text-ink">Pilih nomor</p>
            <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2.5 rounded-sm bg-ok" />
                Sudah dijawab ({terjawab})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2.5 rounded-sm bg-amber-400" />
                Sudah dilihat ({kuning})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2.5 rounded-sm bg-wrong" />
                Belum ({Math.max(0, total - jumlahTerlihat)})
              </span>
            </div>
            <div className="mt-3 grid grid-cols-5 gap-2">
              {soal.map((s, i) => {
                const sudah = Boolean(tersimpan[String(s.nomor)]);
                const dilihat = terlihat.has(String(s.nomor));
                const aktif = i === index;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setMenuBuka(false);
                      keSoal(i);
                    }}
                    aria-current={aktif ? "true" : undefined}
                    className={`flex h-10 items-center justify-center rounded-md border text-xs font-bold tabular-nums transition active:scale-[.97] ${FOKUS} ${
                      sudah
                        ? "border-ok-border bg-ok-bg text-ok"
                        : dilihat
                          ? "border-amber-300 bg-amber-100 text-amber-800"
                          : "border-wrong-border bg-wrong-bg text-wrong"
                    } ${aktif ? "ring-2 ring-cta ring-offset-1" : ""}`}
                  >
                    {s.nomor}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function formatSisa(detik: number) {
  const j = Math.floor(detik / 3600);
  const m = Math.floor((detik % 3600) / 60);
  const d = detik % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(d).padStart(2, "0");
  return j > 0 ? `${j}:${mm}:${ss}` : `${mm}:${ss}`;
}

function teksSoal(soal: string) {
  return soal
    .replace(/\[(TABEL|GAMBAR_SOAL|GAMBAR_PILIHAN)\]/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function srcGambar(nilai: string) {
  if (nilai.startsWith("data:image/") || nilai.startsWith("/")) return nilai;
  return `data:image/png;base64,${nilai}`;
}

function TabelSoal({ tabel }: { tabel: Tabel }) {
  const header = tabel.header ?? [];
  const baris = tabel.baris ?? [];
  return (
    <div className="mt-3 overflow-x-auto">
      <table className="mx-auto border-collapse text-center text-sm">
        {header.length > 0 && (
          <thead>
            <tr>
              {header.map((h, i) => (
                <th
                  key={i}
                  className="border border-ink/70 px-3 py-1.5 text-xs font-semibold text-ink"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
        )}
        <tbody>
          {baris.map((row, r) => (
            <tr key={r}>
              {row.map((cell, c) => (
                <td
                  key={c}
                  className="border border-ink/70 px-3 py-1.5 tabular-nums text-ink"
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Hasil({
  tryout,
  soal,
  hasil,
  onUlangi,
}: {
  tryout: number;
  soal: Soal[];
  hasil: HasilKuis;
  onUlangi: () => void;
}) {
  const soalByNomor = new Map(soal.map((s) => [s.nomor, s]));

  return (
    <div className="flex flex-1 flex-col pb-8">
      <header className="flex items-center justify-between gap-3 pt-1">
        <Link
          href="/"
          className={`inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-sm font-semibold text-ink transition hover:border-cta active:scale-[.99] ${FOKUS}`}
        >
          <span aria-hidden="true">←</span>
          Beranda
        </Link>
        <span className="rounded-md bg-aksen-bg px-2 py-1 text-xs font-extrabold text-aksen">
          Tryout {tryout}
        </span>
      </header>

      <div className="mt-4 rounded-lg border border-line bg-surface p-6 text-center">
        <h1 className="text-xs font-semibold text-muted">
          Ringkasan Jawaban Tryout {tryout}
        </h1>
        <p className="mt-2 text-4xl font-extrabold tabular-nums text-aksen">
          {hasil.dijawab}/{hasil.total}
        </p>
        <p className="mt-1 text-sm text-muted">soal dijawab</p>
        <div className="mt-5 flex gap-2.5">
          <button
            type="button"
            onClick={onUlangi}
            className={`min-h-11 flex-1 rounded-lg border border-line bg-surface px-4 text-sm font-semibold text-ink transition hover:border-cta active:scale-[.99] ${FOKUS}`}
          >
            Ulangi
          </button>
          <Link
            href="/"
            className={`inline-flex min-h-11 flex-1 items-center justify-center rounded-lg bg-cta px-4 text-sm font-semibold text-cta-ink transition hover:bg-cta-hover active:scale-[.99] ${FOKUS}`}
          >
            Ke beranda
          </Link>
        </div>
      </div>

      <h2 className="mb-3 mt-6 text-sm font-semibold text-ink">
        Jawaban 1–{hasil.total}
      </h2>
      <ol className="flex flex-col gap-2">
        {hasil.detail.map((d) => {
          const s = soalByNomor.get(d.nomor);
          const teks = d.pilihan ? s?.opsi[d.pilihan] : undefined;
          return (
            <li
              key={d.nomor}
              className="flex items-start gap-3 rounded-lg border border-line bg-surface px-4 py-3"
            >
              <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-paper text-xs font-bold tabular-nums text-muted">
                {d.nomor}
              </span>
              {d.pilihan && teks ? (
                <p className="text-sm leading-relaxed text-ink">
                  <span className="font-semibold text-aksen">
                    {d.pilihan}.
                  </span>{" "}
                  {teks}
                </p>
              ) : (
                <p className="text-sm leading-relaxed text-muted">
                  Tidak dijawab
                </p>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
