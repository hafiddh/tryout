import Link from "next/link";
import { Suspense } from "react";
import { hasDatabaseEnv } from "@/lib/db";
import { isAdmin } from "@/lib/admin";
import { ambilPengguna } from "@/lib/session";
import { FormKunci } from "./form";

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
