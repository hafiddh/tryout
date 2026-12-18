import Link from "next/link";
import { Suspense } from "react";
import { SubmitButton } from "@/app/submit-button";
import { finalisasiKedaluwarsa } from "@/lib/attempt";
import { hasDatabaseEnv, query } from "@/lib/db";
import { isAdmin } from "@/lib/admin";
import { ambilPengguna } from "@/lib/session";
import { resetSesi } from "./actions";
import { FormKunci } from "./form";

type SesiUser = {
  id: string;
  name: string;
  email: string;
  active_tryout: number | null;
  draft_tryout: number | null;
  nomor_aktif: number | null;
  jawaban: Record<string, string> | null;
  total: number | null;
};

export default function Page() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-1 flex-col px-4 pb-10 pt-6 sm:max-w-2xl">
      <Suspense
        fallback={
          <p className="py-20 text-center text-sm text-muted">Memuat…</p>
        }
      >
        <AdminContent />
      </Suspense>
    </main>
  );
}

async function AdminContent() {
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
      <Pesan
        judul="Masuk dulu"
        teks="Halaman admin hanya untuk pengguna yang masuk dengan email admin."
      />
    );
  }

  if (!isAdmin(user.email)) {
    return (
      <Pesan
        judul="Khusus admin"
        teks="Email akun ini tidak terdaftar di ADMIN_EMAILS."
      />
    );
  }

  try {
    await finalisasiKedaluwarsa();
  } catch {
    // abaikan, lanjut muat data
  }

  let sesi: SesiUser[] = [];
  try {
    sesi = await query<SesiUser>(
      `select u.id, u.name, u.email, u.active_tryout,
              d.tryout as draft_tryout, d.nomor_aktif, d.jawaban, d.total
       from public.users u
       left join lateral (
         select tryout, nomor_aktif, jawaban, total
         from public.attempts
         where user_id = u.id and selesai = false
         order by created_at desc
         limit 1
       ) d on true
       order by u.created_at desc`,
    );
  } catch {
    sesi = [];
  }

  return (
    <div className="flex flex-1 flex-col gap-6">
      <header className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-ink">Admin Kunci Jawaban</h1>
        <Link
          href="/"
          className="inline-flex min-h-11 items-center rounded-lg border border-line bg-surface px-3 text-xs font-semibold text-ink transition hover:border-cta focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cta"
        >
          ← Beranda
        </Link>
      </header>
      <FormKunci />

      <section aria-labelledby="sesi-aktif">
        <h2 id="sesi-aktif" className="mb-3 text-sm font-semibold text-ink">
          Sesi Aktif Pengguna
        </h2>
        {sesi.length === 0 ? (
          <p className="rounded-lg border border-dashed border-line px-4 py-6 text-center text-sm text-muted">
            Belum ada pengguna.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {sesi.map((u) => {
              const dijawab = Object.keys(u.jawaban ?? {}).length;
              const adaSesi = u.draft_tryout != null || u.active_tryout != null;
              return (
                <li
                  key={u.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-line bg-surface px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink">
                      {u.name}
                    </p>
                    <p className="truncate text-xs text-muted">{u.email}</p>
                    <p className="mt-1.5 text-xs leading-relaxed text-ink">
                      {u.draft_tryout != null ? (
                        <>
                          Sedang mengerjakan Tryout {u.draft_tryout}
                          <span className="block text-muted">
                            Soal aktif {u.nomor_aktif ?? 1} · {dijawab}/
                            {u.total ?? 0} dijawab
                          </span>
                        </>
                      ) : u.active_tryout != null ? (
                        `Tryout aktif ${u.active_tryout} · belum mulai`
                      ) : (
                        <span className="text-muted">
                          Tidak ada sesi aktif.
                        </span>
                      )}
                    </p>
                  </div>
                  {adaSesi && (
                    <form action={resetSesi.bind(null, u.id)} className="shrink-0">
                      <SubmitButton
                        pendingText="Reset…"
                        className="min-h-11 rounded-lg border border-wrong-border bg-wrong-bg px-3 text-xs font-semibold text-wrong transition hover:border-wrong active:scale-[.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cta"
                      >
                        Reset sesi
                      </SubmitButton>
                    </form>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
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
