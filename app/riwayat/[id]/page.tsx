import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { hasDatabaseEnv, query } from "@/lib/db";
import { ambilPengguna } from "@/lib/session";
import { HURUF, type Huruf, type Opsi } from "@/lib/soal";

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
        <Link
          href="/"
          className="inline-flex min-h-11 w-fit items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-sm font-semibold text-ink transition hover:border-cta active:scale-[.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cta"
        >
          <span aria-hidden="true">←</span>
          Beranda
        </Link>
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

  let soal: { nomor: number; opsi: Opsi }[];
  try {
    soal = await query<{ nomor: number; opsi: Opsi }>(
      `select nomor, opsi from questions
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
    return {
      nomor: s.nomor,
      pilihan,
      teks: pilihan ? s.opsi[pilihan] : undefined,
    };
  });
  const dijawab = items.filter((i) => i.pilihan).length;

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
        <span className="rounded-full bg-aksen-bg px-2.5 py-1 text-xs font-extrabold text-aksen">
          Tryout {a.tryout}
        </span>
      </header>

      <div className="mt-4 rounded-lg border border-line bg-surface p-6 text-center">
        <h1 className="text-xs font-semibold text-muted">
          Ringkasan Jawaban Tryout {a.tryout}
        </h1>
        <p className="mt-2 text-4xl font-extrabold tabular-nums text-aksen">
          {dijawab}/{items.length}
        </p>
        <p className="mt-1 text-sm text-muted">soal dijawab</p>
      </div>

      <h2 className="mb-3 mt-6 text-sm font-semibold text-ink">
        Jawaban 1–{items.length}
      </h2>
      <ol className="flex flex-col gap-2">
        {items.map((d) => (
          <li
            key={d.nomor}
            className="flex items-start gap-3 rounded-lg border border-line bg-surface px-4 py-3"
          >
            <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-paper text-xs font-bold tabular-nums text-muted">
              {d.nomor}
            </span>
            {d.pilihan && d.teks ? (
              <p className="text-sm leading-relaxed text-ink">
                <span className="font-semibold text-aksen">
                  {d.pilihan}.
                </span>{" "}
                {d.teks}
              </p>
            ) : (
              <p className="text-sm leading-relaxed text-muted">
                Tidak dijawab
              </p>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
