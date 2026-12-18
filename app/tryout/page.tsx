import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { finalisasiKedaluwarsa } from "@/lib/attempt";
import { hasDatabaseEnv, query } from "@/lib/db";
import { ambilPengguna } from "@/lib/session";
import { HURUF, type Huruf, type Soal } from "@/lib/soal";
import { DURASI_MENIT } from "@/lib/tryout";
import { Kuis } from "./kuis";

export default function Page() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-1 flex-col px-4 pt-4 sm:max-w-2xl">
      <Suspense
        fallback={
          <p className="py-20 text-center text-sm text-muted">Memuat soal…</p>
        }
      >
        <Tryout />
      </Suspense>
    </main>
  );
}

async function Tryout() {
  if (!hasDatabaseEnv()) {
    return (
      <Pesan
        judul="Database belum dikonfigurasi"
        teks="Atur DATABASE_URL di .env.local lalu muat ulang halaman."
      />
    );
  }

  const user = await ambilPengguna();
  if (!user) {
    return (
      <div className="my-auto flex flex-col items-center gap-4 py-16 text-center">
        <h1 className="text-lg font-semibold text-ink">
          Masuk untuk mulai tryout
        </h1>
        <Link
          href="/"
          className="inline-flex min-h-11 items-center rounded-lg bg-cta px-5 text-sm font-semibold text-cta-ink transition hover:bg-cta-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cta"
        >
          Ke halaman masuk
        </Link>
      </div>
    );
  }

  const tryout = user.active_tryout;
  if (tryout == null) redirect("/");

  let soal: Soal[];
  try {
    soal = await query<Soal>(
      `select id, kategori, nomor, jenis, soal, opsi, tabel,
              gambar_soal_base64, gambar_pilihan_base64
       from questions
       where tryout = $1 and nomor is not null
       order by nomor`,
      [tryout],
    );
  } catch {
    return (
      <Pesan
        judul="Gagal memuat soal"
        teks="Periksa koneksi database dan DATABASE_URL, lalu muat ulang halaman."
      />
    );
  }

  if (soal.length === 0) {
    return (
      <Pesan
        judul={`Belum ada soal Tryout ${tryout}`}
        teks="Isi dulu soal untuk tryout ini di tabel questions."
      />
    );
  }

  try {
    await finalisasiKedaluwarsa(user.id);
  } catch {
    // lanjut cek draft di bawah
  }

  let attemptId: string | null = null;
  let nomorAwal: number | null = null;
  let sisaDetik = 0;
  const tersimpan: Record<string, Huruf> = {};
  let dilihat: string[] = [];
  try {
    const drafts = await query<{
      id: string;
      jawaban: Record<string, string> | null;
      nomor_aktif: number | null;
      created_at: Date;
      dilihat: Record<string, boolean> | null;
    }>(
      `select id, jawaban, nomor_aktif, created_at, dilihat from attempts
       where user_id = $1 and tryout = $2 and selesai = false
       order by created_at desc limit 1`,
      [user.id, tryout],
    );
    if (drafts[0]) {
      attemptId = drafts[0].id;
      nomorAwal = drafts[0].nomor_aktif ?? null;
      const batas =
        new Date(drafts[0].created_at).getTime() + DURASI_MENIT * 60_000;
      sisaDetik = Math.max(0, Math.floor((batas - Date.now()) / 1000));
      const setHuruf = new Set<string>(HURUF);
      for (const [nomor, huruf] of Object.entries(drafts[0].jawaban ?? {})) {
        if (/^\d+$/.test(nomor) && setHuruf.has(huruf)) {
          tersimpan[nomor] = huruf as Huruf;
        }
      }
      dilihat = Object.keys(drafts[0].dilihat ?? {}).filter((k) =>
        /^\d+$/.test(k),
      );
    }
  } catch {
    // Gagal baca draft, perlakukan seperti tidak ada sesi.
  }

  if (attemptId == null || sisaDetik <= 0) redirect("/");

  return (
    <Kuis
      tryout={tryout}
      soal={soal}
      attemptId={attemptId}
      nomorAwal={nomorAwal}
      sisaDetik={sisaDetik}
      tersimpan={tersimpan}
      dilihat={dilihat}
    />
  );
}

function Pesan({ judul, teks }: { judul: string; teks: string }) {
  return (
    <div className="my-auto flex flex-col items-center gap-3 py-16 text-center">
      <h1 className="text-lg font-semibold text-ink">{judul}</h1>
      <p className="max-w-xs text-sm leading-relaxed text-muted">{teks}</p>
      <Link
        href="/"
        className="mt-1 inline-flex min-h-11 items-center rounded-lg border border-line bg-surface px-5 text-sm font-semibold text-ink transition hover:border-cta focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cta"
      >
        Kembali ke beranda
      </Link>
    </div>
  );
}
