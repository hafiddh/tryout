import { signOut } from "@/app/actions/auth";
import { mulaiTryout, pilihTryout } from "@/app/actions/tryout";
import { GoogleSignIn } from "@/app/google-sign-in";
import { SubmitButton } from "@/app/submit-button";
import { isAdmin } from "@/lib/admin";
import { finalisasiKedaluwarsa } from "@/lib/attempt";
import { hasDatabaseEnv, query } from "@/lib/db";
import { ambilPengguna } from "@/lib/session";
import { TRYOUT_AKTIF, TRYOUT_LIST } from "@/lib/tryout";
import Link from "next/link";
import { Suspense } from "react";

type Attempt = {
  id: string;
  kategori: string | null;
  tryout: number | null;
  benar: number | null;
  total: number | null;
  skor: number | null;
  jawaban: Record<string, string> | null;
  created_at: Date;
};


export default function Page() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-1 flex-col px-4 pb-10 pt-6 sm:max-w-2xl">
      <Suspense
        fallback={
          <p className="py-20 text-center text-sm text-muted">Memuat…</p>
        }
      >
        <HomeContent />
      </Suspense>
    </main>
  );
}

async function HomeContent() {
  if (!hasDatabaseEnv()) return <ConfigMissing />;

  const user = await ambilPengguna();
  if (!user) return <Login />;

  try {
    await finalisasiKedaluwarsa(user.id);
  } catch {
    // abaikan, lanjut muat data
  }

  let attempts: Attempt[] = [];
  try {
    attempts = await query<Attempt>(
      `select id, kategori, tryout, benar, total, skor, jawaban, created_at
       from attempts where user_id = $1 and selesai = true
       order by created_at desc limit 5`,
      [user.id],
    );
  } catch {
    attempts = [];
  }

  let lanjutan: { nomor: number | null } | null = null;
  if (user.active_tryout != null) {
    try {
      const draft = await query<{ nomor_aktif: number | null }>(
        `select nomor_aktif from attempts
         where user_id = $1 and tryout = $2 and selesai = false
         order by created_at desc limit 1`,
        [user.id, user.active_tryout],
      );
      if (draft[0]) lanjutan = { nomor: draft[0].nomor_aktif ?? null };
    } catch {
      lanjutan = null;
    }
  }

  return (
    <Dashboard
      nama={user.name}
      email={user.email}
      attempts={attempts}
      tryout={user.active_tryout}
      lanjutan={lanjutan}
    />
  );
}

function ConfigMissing() {
  return (
    <div className="my-auto rounded-lg border border-line bg-surface p-5 text-sm leading-relaxed text-ink">
      <h1 className="text-base font-semibold">Database belum dikonfigurasi</h1>
      <p className="mt-2">
        Isi <code className="font-mono">DATABASE_URL</code>,{" "}
        <code className="font-mono">NEXT_PUBLIC_GOOGLE_CLIENT_ID</code>, dan{" "}
        <code className="font-mono">SESSION_SECRET</code> di{" "}
        <code className="font-mono">.env.local</code>.
      </p>
      <p className="mt-2 text-muted">Langkah lengkap ada di README.md.</p>
    </div>
  );
}

function Login() {
  return (
    <div className="flex flex-1 flex-col justify-center gap-8 py-10">
      <header>
        <h1 className="text-3xl font-extrabold tracking-tight text-ink">
          Latihan CPNS
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Soal TWK, TIU, dan TKP.
        </p>
      </header>

      <GoogleSignIn />

      <footer className="text-xs text-muted">
        Masuk, pilih Tryout 1–5, lalu kerjakan soalnya.
      </footer>
    </div>
  );
}

function Dashboard({
  nama,
  email,
  attempts,
  tryout,
  lanjutan,
}: {
  nama: string;
  email: string;
  attempts: Attempt[];
  tryout: number | null;
  lanjutan: { nomor: number | null } | null;
}) {
  return (
    <div className="flex flex-1 flex-col gap-7">
      <header className="flex items-center justify-between gap-3">
        <h1 className="min-w-0 truncate text-xl font-bold text-ink">
          Halo, {nama}
        </h1>
        <form action={signOut}>
          <SubmitButton
            pendingText="Keluar…"
            className="min-h-11 shrink-0 rounded-lg border border-line bg-surface px-3 text-xs font-semibold text-ink transition hover:border-cta focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cta"
          >
            Keluar
          </SubmitButton>
        </form>
      </header>

      <section aria-labelledby="pilih-tryout">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 id="pilih-tryout" className="text-sm font-semibold text-ink">
            Pilih tryout
          </h2>
          {/* {tryout != null && (
            <span className="rounded-md bg-aksen-bg px-2 py-1 text-xs font-extrabold text-aksen">
              Sedang aktif: Tryout {tryout}
            </span>
          )} */}
        </div>
        <div className="grid grid-cols-5 gap-2">
          {TRYOUT_LIST.map((n) => {
            const aktif = tryout === n;
            const tersedia = TRYOUT_AKTIF.includes(n);
            return (
              <form key={n} action={pilihTryout.bind(null, n)}>
                <SubmitButton
                  pendingText="…"
                  disabled={!tersedia}
                  aria-pressed={aktif}
                  title={tersedia ? undefined : "Belum tersedia"}
                  className={`flex min-h-12 w-full flex-col items-center justify-center rounded-lg border px-1 text-xs font-semibold transition active:scale-[.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cta ${
                    !tersedia
                      ? "border-line bg-paper text-muted opacity-50"
                      : aktif
                        ? "border-aksen bg-aksen-bg text-aksen"
                        : "border-line bg-surface text-ink hover:border-cta"
                  }`}
                >
                  Tryout {n}
                </SubmitButton>
              </form>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="mulai">
        <h2 id="mulai" className="mb-3 text-sm font-semibold text-ink">
          {tryout != null ? `Latihan Tryout ${tryout}` : "Latihan"}
        </h2>
        {tryout == null ? (
          <p className="rounded-lg border border-dashed border-line px-4 py-6 text-center text-sm text-muted">
            Pilih tryout dulu untuk mulai latihan.
          </p>
        ) : (
          <form action={mulaiTryout}>
            <SubmitButton
              pendingText="Menyiapkan…"
              className="flex min-h-14 w-full items-center justify-between gap-3 rounded-lg bg-cta px-5 py-4 text-left text-sm font-semibold text-cta-ink transition hover:bg-cta-hover active:scale-[.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cta"
            >
              <span>
                {lanjutan
                  ? `Lanjutkan Tryout ${tryout}`
                  : `Mulai Tryout ${tryout}`}
                {lanjutan?.nomor != null && (
                  <span className="mt-0.5 block text-xs font-medium opacity-80">
                    Soal {lanjutan.nomor}
                  </span>
                )}
              </span>
              <span aria-hidden="true">→</span>
            </SubmitButton>
          </form>
        )}
      </section>

      <section aria-labelledby="riwayat">
        <h2 id="riwayat" className="mb-3 text-sm font-semibold text-ink">
          Riwayat
        </h2>
        {attempts.length === 0 ? (
          <p className="rounded-lg border border-dashed border-line px-4 py-6 text-center text-sm text-muted">
            Belum ada riwayat.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {attempts.map((a) => {
              const dijawab = Object.keys(a.jawaban ?? {}).length;
              const ringkasan =
                a.skor != null
                  ? `${a.benar ?? 0}/${a.total ?? 0} benar`
                  : `${dijawab}/${a.total ?? 0} dijawab`;
              return (
                <li key={a.id}>
                  <Link
                    href={`/riwayat/${a.id}`}
                    className="flex items-center justify-between gap-3 rounded-lg border border-line bg-surface px-4 py-3 transition hover:border-cta active:scale-[.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cta"
                  >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink">
                      {a.tryout != null
                        ? `Tryout ${a.tryout}`
                        : a.kategori}{" "}
                      <span className="font-normal text-muted">
                        · {ringkasan}
                      </span>
                    </p>
                    <p className="mt-0.5 text-xs text-muted">
                      {formatTanggal(a.created_at)}
                    </p>
                  </div>
                  <span
                    className={`flex h-10 min-w-10 shrink-0 items-center justify-center rounded-md px-2 text-sm font-bold tabular-nums ${
                      a.skor != null && a.skor >= 75
                        ? "bg-ok-bg text-ok"
                        : "bg-aksen-bg text-aksen"
                    }`}
                  >
                    {a.skor != null ? a.skor : `${dijawab}/${a.total ?? 0}`}
                  </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <footer className="mt-auto pt-4 text-center text-xs text-muted">
        {email}
        {isAdmin(email) && (
          <>
            {" · "}
            <Link href="/admin" className="font-semibold text-aksen underline">
              Admin
            </Link>
          </>
        )}
      </footer>
    </div>
  );
}

function formatTanggal(tanggal: Date) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(tanggal));
}
