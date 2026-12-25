import { existsSync } from "node:fs";
import path from "node:path";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { hasDatabaseEnv, query } from "@/lib/db";
import {
  isKategori,
  KATEGORI_LIST,
  SKOR_KATEGORI,
} from "@/lib/kategori";
import { ambilPengguna } from "@/lib/session";
import { HURUF, type Huruf, type Opsi, type Tabel } from "@/lib/soal";
import { HapusRiwayatButton } from "./hapus-button";

type Props = { params: Promise<{ id: string }> };

type AttemptRow = {
  tryout: number | null;
  kategori: string | null;
  jawaban: Record<string, string> | null;
  benar: number | null;
  total: number | null;
  skor: number | null;
};

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function Page({ params }: Props) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-1 flex-col px-4 pb-10 pt-6 sm:max-w-2xl">
      <Suspense
        fallback={
          <p className="py-20 text-center text-sm text-muted">Memuat…</p>
        }
      >
        <Detail params={params} />
      </Suspense>
    </main>
  );
}

async function Detail({ params }: Props) {
  const { id } = await params;
  if (!UUID_RE.test(id) || !hasDatabaseEnv()) notFound();

  const user = await ambilPengguna();
  if (!user) redirect("/");

  let attempts: AttemptRow[];
  try {
    attempts = await query<AttemptRow>(
      `select tryout, kategori, jawaban, benar, total, skor
       from attempts
       where id = $1 and user_id = $2 and selesai = true`,
      [id, user.id],
    );
  } catch {
    notFound();
  }

  const a = attempts[0];
  if (!a) notFound();

  if (a.tryout == null) {
    return (
      <div className="flex flex-1 flex-col gap-5">
        <header className="flex items-center justify-between gap-2">
          <Link
            href="/"
            className="inline-flex min-h-11 w-fit items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-sm font-semibold text-ink transition hover:border-cta active:scale-[.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cta"
          >
            <span aria-hidden="true">←</span>
            Beranda
          </Link>
          <HapusRiwayatButton id={id} />
        </header>
        <div className="rounded-lg border border-line bg-surface p-6 text-center">
          <h1 className="text-xs font-semibold text-muted">
            Riwayat {a.kategori ?? "Latihan"}
          </h1>
          <p className="mt-2 text-4xl font-extrabold tabular-nums text-aksen">
            {a.skor ?? "-"}
          </p>
          <p className="mt-1 text-sm text-muted">
            {a.benar ?? 0} dari {a.total ?? 0} benar
          </p>
        </div>
      </div>
    );
  }

  let soal: {
    nomor: number;
    opsi: Opsi;
    kategori: string | null;
    jawaban: string | null;
    skor_pilihan: Record<string, number> | null;
    pembahasan: string;
    jenis: string | null;
    tabel: Tabel | null;
    gambar_soal_base64: string | null;
    gambar_pilihan_base64: string | null;
  }[];
  try {
    soal = await query<{
      nomor: number;
      opsi: Opsi;
      kategori: string | null;
      jawaban: string | null;
      skor_pilihan: Record<string, number> | null;
      pembahasan: string;
      jenis: string | null;
      tabel: Tabel | null;
      gambar_soal_base64: string | null;
      gambar_pilihan_base64: string | null;
    }>(
      `select nomor, opsi, kategori, jawaban, skor_pilihan, pembahasan,
              jenis, tabel, gambar_soal_base64, gambar_pilihan_base64
       from questions
       where tryout = $1 and nomor is not null
       order by nomor`,
      [a.tryout],
    );
  } catch {
    notFound();
  }

  const jawaban = a.jawaban ?? {};
  const setHuruf = new Set<string>(HURUF);
  const items = soal.map((s) => {
    const nilai = jawaban[String(s.nomor)];
    const pilihan =
      nilai && setHuruf.has(nilai) ? (nilai as Huruf) : null;
    const kategori = s.kategori && isKategori(s.kategori) ? s.kategori : null;
    const bobot = s.skor_pilihan;
    let skor = 0;
    if (pilihan) {
      if (bobot) {
        skor = bobot[pilihan] ?? 0;
      } else if (s.jawaban === pilihan) {
        skor = 5;
      }
    }
    const kunciList: Huruf[] = bobot
      ? (() => {
          const tertinggi = Math.max(...HURUF.map((h) => bobot[h] ?? 0));
          return HURUF.filter((h) => (bobot[h] ?? 0) === tertinggi);
        })()
      : s.jawaban && setHuruf.has(s.jawaban)
        ? [s.jawaban as Huruf]
        : [];
    return {
      nomor: s.nomor,
      pilihan,
      teks: pilihan ? s.opsi[pilihan] : undefined,
      kategori,
      skor,
      pembahasan: s.pembahasan,
      kunci: kunciList,
      teksKunci: kunciList
        .map((h) => s.opsi[h])
        .filter(Boolean)
        .join("; "),
      tabel: s.tabel,
      gambarSoal:
        s.gambar_soal_base64?.trim() ||
        (s.jenis === "gambar"
          ? gambarFile(`/soal-gambar/tryout-${a.tryout}/${s.nomor}.png`)
          : null),
      gambarPilihan:
        s.gambar_pilihan_base64?.trim() ||
        (s.jenis === "gambar"
          ? gambarFile(
              `/soal-gambar/tryout-${a.tryout}/${s.nomor}-jawaban.png`,
            )
          : null),
    };
  });
  const dijawab = items.filter((i) => i.pilihan).length;

  const ringkasan = KATEGORI_LIST.map((kat) => {
    const list = items.filter((i) => i.kategori === kat);
    const skor = list.reduce((jumlah, i) => jumlah + i.skor, 0);
    const { maks, ambang } = SKOR_KATEGORI[kat];
    return { kat, skor, maks, ambang, lulus: skor >= ambang };
  });
  const totalSkor = ringkasan.reduce((jumlah, r) => jumlah + r.skor, 0);
  const totalMaks = ringkasan.reduce((jumlah, r) => jumlah + r.maks, 0);

  return (
    <div className="flex flex-1 flex-col pb-8">
      <header className="flex items-center justify-between gap-2">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-sm font-semibold text-ink transition hover:border-cta active:scale-[.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cta"
        >
          <span aria-hidden="true">←</span>
          Beranda
        </Link>
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-aksen-bg px-2.5 py-1 text-xs font-extrabold text-aksen">
            Tryout {a.tryout}
          </span>
          <HapusRiwayatButton id={id} />
        </div>
      </header>

      <div className="mt-4 rounded-lg border border-line bg-surface p-6 text-center">
        <h1 className="text-xs font-semibold text-muted">
          Ringkasan Jawaban Tryout {a.tryout}
        </h1>
        <p className="mt-2 text-4xl font-extrabold tabular-nums text-aksen">
          {dijawab}/{items.length}
        </p>
        <p className="mt-1 text-sm text-muted">
          soal dijawab · total skor {totalSkor}/{totalMaks}
        </p>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2">
        {ringkasan.map((r) => (
          <div
            key={r.kat}
            className={`rounded-lg border p-3 text-center ${
              r.lulus
                ? "border-ok-border bg-ok-bg"
                : "border-wrong-border bg-wrong-bg"
            }`}
          >
            <p className="text-xs font-semibold text-muted">{r.kat}</p>
            <p
              className={`mt-1 text-xl font-extrabold tabular-nums ${
                r.lulus ? "text-ok" : "text-wrong"
              }`}
            >
              {r.skor}
              <span className="text-xs font-semibold text-muted">
                /{r.maks}
              </span>
            </p>
            <p
              className={`mt-0.5 text-[11px] font-semibold ${
                r.lulus ? "text-ok" : "text-wrong"
              }`}
            >
              {r.lulus ? "Lulus" : "Tidak lulus"} · min {r.ambang}
            </p>
          </div>
        ))}
      </div>

      <h2 className="mb-3 mt-6 text-sm font-semibold text-ink">
        Jawaban 1–{items.length}
      </h2>
      <ol className="flex flex-col gap-2">
        {items.map((d) => (
          <li
            key={d.nomor}
            className="rounded-lg border border-line bg-surface"
          >
            <details className="group">
              <summary className="flex cursor-pointer list-none items-start gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-paper text-xs font-bold tabular-nums text-muted">
                  {d.nomor}
                </span>
                {d.pilihan && d.teks ? (
                  <p className="flex-1 text-sm leading-relaxed text-ink">
                    <span className="font-semibold text-aksen">
                      {d.pilihan}.
                    </span>{" "}
                    {d.teks}
                  </p>
                ) : (
                  <p className="flex-1 text-sm leading-relaxed text-muted">
                    Tidak dijawab
                  </p>
                )}
                <span
                  className={`shrink-0 rounded-md px-2 py-0.5 text-xs font-bold tabular-nums ${
                    d.skor > 0
                      ? "bg-ok-bg text-ok"
                      : "bg-paper text-muted"
                  }`}
                >
                  +{d.skor}
                </span>
              </summary>
              {(d.kunci.length > 0 || d.pembahasan || d.tabel || d.gambarSoal || d.gambarPilihan) && (
                <div className="border-t border-line px-4 py-3">
                  {d.gambarSoal && (
                    <img
                      src={srcGambar(d.gambarSoal)}
                      alt={`Gambar soal nomor ${d.nomor}`}
                      className="mb-3 h-auto w-full rounded-md border border-line"
                    />
                  )}
                  {d.tabel && <TabelSoal tabel={d.tabel} />}
                  {d.gambarPilihan && (
                    <img
                      src={srcGambar(d.gambarPilihan)}
                      alt={`Gambar pilihan jawaban nomor ${d.nomor}`}
                      className="mb-3 mt-3 h-auto w-full rounded-md border border-line"
                    />
                  )}
                  {d.kunci.length > 0 && (
                    <>
                      <p className="text-xs font-semibold text-muted">
                        Jawaban benar
                      </p>
                      <p className="mt-1 text-sm leading-relaxed font-semibold text-ok">
                        {d.kunci.join(", ")}. {d.teksKunci}
                      </p>
                    </>
                  )}
                  {d.pembahasan && (
                    <>
                      <p className="mt-3 text-xs font-semibold text-muted">
                        Pembahasan
                      </p>
                      <p className="mt-1 text-sm leading-relaxed whitespace-pre-line text-ink">
                        {d.pembahasan}
                      </p>
                    </>
                  )}
                </div>
              )}
            </details>
          </li>
        ))}
      </ol>
    </div>
  );
}

function gambarFile(url: string) {
  return existsSync(path.join(process.cwd(), "public", url)) ? url : null;
}

function srcGambar(nilai: string) {
  if (nilai.startsWith("data:image/") || nilai.startsWith("/")) return nilai;
  return `data:image/png;base64,${nilai}`;
}

function TabelSoal({ tabel }: { tabel: Tabel }) {
  const header = tabel.header ?? [];
  const baris = tabel.baris ?? [];
  return (
    <div className="my-3 overflow-x-auto">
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
