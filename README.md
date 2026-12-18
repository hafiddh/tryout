# Latihan CPNS

Aplikasi latihan soal CPNS (TWK, TIU, TKP) berbasis Next.js. Login Google langsung lewat Google Identity Services (cukup Client ID, tanpa Client Secret), database Postgres Supabase lewat `DATABASE_URL`. Tampilan diutamakan untuk ponsel (mobile-first).

## Fitur

- Login dengan Google tanpa Supabase Auth (verifikasi ID token di server)
- Setelah masuk, pengguna memilih Tryout 1–5; tryout aktif tersimpan di kolom `users.active_tryout`
- Soal per tryout diambil dari `questions.tryout` urut `questions.nomor` (tanpa pilih kategori)
- Hasil akhir berupa ringkasan jawaban nomor 1–N (bukan skor); jawaban tersimpan di `attempts.jawaban`
- Admin (`ADMIN_EMAILS`) mengisi kunci jawaban via JSON di `/admin`
- Riwayat latihan tersimpan per pengguna beserta nomor tryout

## 1. Siapkan database Supabase

1. Buat project baru di [supabase.com](https://supabase.com).
2. Buka **SQL Editor → New query**, tempel seluruh isi [`supabase/schema.sql`](supabase/schema.sql), lalu **Run**. File ini membuat tabel `users`, `questions`, `attempts` dan contoh soal.
3. Buka **Connect** (tombol di atas dashboard) → pilih **Session pooler** atau **Transaction pooler** → salin connection string Postgres. Ganti `<password>` dengan password database project.
   - Format: `postgresql://postgres.<project-ref>:<password>@<host>:6543/postgres`

## 2. Buat Google Client ID

1. Buka [Google Cloud Console](https://console.cloud.google.com/) → **APIs & Services → OAuth consent screen**, pilih External, isi nama app dan email. Tambahkan email Anda di **Test users** (atau klik Publish app).
2. **APIs & Services → Credentials → Create Credentials → OAuth client ID → Web application**.
   - Authorized JavaScript origins: `http://localhost:3000` (tambah domain produksi saat deploy).
   - Authorized redirect URIs tidak diperlukan.
3. Salin **Client ID** (akhiran `.apps.googleusercontent.com`). Client Secret tidak dipakai.

## 3. Konfigurasi environment

Salin `.env.example` menjadi `.env.local`, lalu isi:

```env
DATABASE_URL=postgresql://postgres.<project-ref>:<password>@<host>:6543/postgres
NEXT_PUBLIC_GOOGLE_CLIENT_ID=<client-id>.apps.googleusercontent.com
SESSION_SECRET=<string-acak-min-32-karakter>
```

Buat `SESSION_SECRET` dengan:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

`DATABASE_URL` hanya dipakai di server. Jangan beri prefix `NEXT_PUBLIC_`.

## 4. Jalankan

```bash
npm install
npm run dev
```

Buka http://localhost:3000, klik tombol Google, pilih akun.

## Menambah soal

Insert ke tabel `public.questions` lewat Table Editor atau SQL Editor. Format kolom `opsi`:

```json
{ "A": "pilihan A", "B": "pilihan B", "C": "pilihan C", "D": "pilihan D", "E": "pilihan E" }
```

`kategori` salah satu dari `TWK`, `TIU`, `TKP`; `jawaban` salah satu dari `A`-`E`. Latihan mengambil maksimal 10 soal acak per kategori.

## Struktur singkat

- `app/page.tsx`: halaman masuk / beranda (kategori + riwayat)
- `app/google-sign-in.tsx`: tombol Google Identity Services (client)
- `app/actions/auth.ts`: verifikasi ID token Google, upsert user, sesi cookie
- `app/actions/tryout.ts`: server action pilih tryout aktif (1–5)
- `app/tryout/page.tsx`: ambil soal tryout aktif dari Postgres
- `app/tryout/kuis.tsx`: tampilan kuis & hasil (client)
- `app/tryout/actions.ts`: server action penilaian & simpan attempt
- `lib/db.ts`: koneksi `pg` lewat `DATABASE_URL`
- `lib/session.ts`: JWT cookie `sesi` (HS256, `SESSION_SECRET`)
- `supabase/schema.sql`: tabel, RLS, contoh soal
