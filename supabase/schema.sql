-- Skema database Latihan CPNS untuk Supabase Postgres.
-- Jalankan seluruh file ini di Supabase Dashboard -> SQL Editor -> New query -> Run.
-- Jika pernah menjalankan versi lama skema ini (attempts.user_id uuid), jalankan dulu:
--   drop table if exists public.attempts;

create table if not exists public.users (
  id text primary key,
  email text not null,
  name text not null,
  active_tryout int check (active_tryout between 1 and 5),
  created_at timestamptz not null default now()
);

create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  kategori text check (kategori in ('TWK', 'TIU', 'TKP')),
  tryout int check (tryout between 1 and 5),
  nomor int check (nomor > 0),
  jenis text not null default 'teks',
  soal text not null,
  opsi jsonb not null,
  tabel jsonb,
  gambar_soal_base64 text,
  gambar_pilihan_base64 text,
  jawaban text check (jawaban in ('A', 'B', 'C', 'D', 'E')),
  skor_pilihan jsonb,
  pembahasan text not null default ''
);

create table if not exists public.attempts (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references public.users (id) on delete cascade,
  kategori text check (kategori in ('TWK', 'TIU', 'TKP')),
  tryout int check (tryout between 1 and 5),
  benar int check (benar >= 0),
  total int check (total > 0),
  skor int check (skor between 0 and 100),
  jawaban jsonb,
  dilihat jsonb not null default '{}'::jsonb,
  selesai boolean not null default true,
  nomor_aktif int check (nomor_aktif > 0),
  created_at timestamptz not null default now(),
  check (benar <= total)
);

-- Migrasi untuk database yang sudah ada (aman dijalankan berulang).
alter table public.users
  add column if not exists active_tryout int check (active_tryout between 1 and 5);
alter table public.questions
  add column if not exists tryout int check (tryout between 1 and 5);
alter table public.questions
  add column if not exists nomor int check (nomor > 0);
alter table public.questions
  add column if not exists jenis text not null default 'teks';
alter table public.questions
  add column if not exists tabel jsonb;
alter table public.questions
  add column if not exists gambar_soal_base64 text;
alter table public.questions
  add column if not exists gambar_pilihan_base64 text;
alter table public.questions
  add column if not exists skor_pilihan jsonb;
alter table public.questions alter column kategori drop not null;
alter table public.questions alter column jawaban drop not null;
alter table public.attempts
  add column if not exists tryout int check (tryout between 1 and 5);
alter table public.attempts
  add column if not exists jawaban jsonb;
alter table public.attempts
  add column if not exists dilihat jsonb not null default '{}'::jsonb;
alter table public.attempts
  add column if not exists selesai boolean not null default true;
alter table public.attempts
  add column if not exists nomor_aktif int check (nomor_aktif > 0);
alter table public.attempts alter column kategori drop not null;
alter table public.attempts alter column benar drop not null;
alter table public.attempts alter column total drop not null;
alter table public.attempts alter column skor drop not null;

create index if not exists attempts_user_created_idx
  on public.attempts (user_id, created_at desc);
create index if not exists questions_tryout_idx
  on public.questions (tryout);
create unique index if not exists questions_tryout_nomor_idx
  on public.questions (tryout, nomor);

-- RLS aktif tanpa policy: Data API Supabase (anon/publishable key) tidak bisa
-- membaca atau menulis tabel. Aplikasi mengakses database lewat DATABASE_URL
-- sebagai pemilik tabel (server-side), jadi tetap bisa.
alter table public.users enable row level security;
alter table public.questions enable row level security;
alter table public.attempts enable row level security;

-- Contoh soal (hanya diisi bila tabel questions masih kosong).
insert into public.questions (kategori, soal, opsi, jawaban, pembahasan)
select seed.kategori, seed.soal, seed.opsi, seed.jawaban, seed.pembahasan
from (values
  (
    'TWK',
    'Pancasila sebagai dasar negara Indonesia resmi disahkan oleh PPKI pada tanggal ...',
    '{"A":"1 Juni 1945","B":"17 Agustus 1945","C":"18 Agustus 1945","D":"22 Juni 1945","E":"29 Mei 1945"}'::jsonb,
    'C',
    'PPKI mengesahkan Pancasila sebagai dasar negara dalam sidang pada 18 Agustus 1945, bersamaan dengan pengesahan UUD 1945.'
  ),
  (
    'TWK',
    'Semboyan Bhinneka Tunggal Ika berasal dari kitab ...',
    '{"A":"Negarakertagama","B":"Sutasoma","C":"Pararaton","D":"Arjunawiwaha","E":"Bharatayudha"}'::jsonb,
    'B',
    'Istilah Bhinneka Tunggal Ika terdapat dalam kitab Sutasoma karya Mpu Tantular.'
  ),
  (
    'TWK',
    'Menurut Pasal 1 ayat (1) UUD NRI Tahun 1945, Negara Indonesia adalah negara ...',
    '{"A":"serikat","B":"federasi","C":"kesatuan yang berbentuk republik","D":"persemakmuran","E":"otonom"}'::jsonb,
    'C',
    'Pasal 1 ayat (1) UUD NRI Tahun 1945 menyatakan bahwa Negara Indonesia ialah Negara Kesatuan yang berbentuk Republik.'
  ),
  (
    'TWK',
    'Lembaga negara yang berwenang mengubah dan menetapkan Undang-Undang Dasar menurut UUD NRI Tahun 1945 adalah ...',
    '{"A":"DPR","B":"DPD","C":"MPR","D":"Presiden","E":"Mahkamah Konstitusi"}'::jsonb,
    'C',
    'Pasal 3 ayat (1) UUD NRI Tahun 1945 menyebutkan bahwa Majelis Permusyawaratan Rakyat berwenang mengubah dan menetapkan Undang-Undang Dasar.'
  ),
  (
    'TWK',
    'Sila keempat Pancasila mengutamakan pengambilan keputusan melalui ...',
    '{"A":"voting","B":"musyawarah untuk mufakat","C":"keputusan pemimpin","D":"suara terbanyak mutlak","E":"perwakilan partai"}'::jsonb,
    'B',
    'Sila keempat menekankan kerakyatan yang dipimpin oleh hikmat kebijaksanaan dalam permusyawaratan/perwakilan, sehingga keputusan diambil melalui musyawarah untuk mufakat.'
  ),
  (
    'TWK',
    'Pada 1 Juni 1945, Soekarno menyampaikan pidato dalam sidang BPUPKI yang pertama kali mengusulkan ...',
    '{"A":"nama Pancasila sebagai dasar negara","B":"rancangan UUD","C":"proklamasi kemerdekaan","D":"bentuk negara republik","E":"pembentukan PPKI"}'::jsonb,
    'A',
    'Dalam pidatonya pada 1 Juni 1945, Soekarno pertama kali mengusulkan nama Pancasila sebagai dasar negara. Tanggal ini diperingati sebagai Hari Lahir Pancasila.'
  ),
  (
    'TIU',
    '2, 4, 8, 16, 32, ...',
    '{"A":"48","B":"56","C":"64","D":"72","E":"80"}'::jsonb,
    'C',
    'Setiap suku dikali 2, sehingga suku berikutnya adalah 32 x 2 = 64.'
  ),
  (
    'TIU',
    '3, 6, 11, 18, 27, ...',
    '{"A":"36","B":"37","C":"38","D":"39","E":"40"}'::jsonb,
    'C',
    'Selisih antarsuku bertambah 2: +3, +5, +7, +9, sehingga suku berikutnya adalah 27 + 11 = 38.'
  ),
  (
    'TIU',
    'Jika 5 pekerja dapat menyelesaikan sebuah proyek dalam 12 hari, berapa hari yang diperlukan 8 pekerja dengan kecepatan kerja yang sama?',
    '{"A":"6 hari","B":"7 hari","C":"7,5 hari","D":"8 hari","E":"9 hari"}'::jsonb,
    'C',
    'Total beban kerja = 5 x 12 = 60 hari-orang. Dengan 8 pekerja: 60 / 8 = 7,5 hari.'
  ),
  (
    'TIU',
    'Semua guru adalah pendidik. Sebagian pendidik adalah penulis. Kesimpulan yang paling tepat adalah ...',
    '{"A":"Semua penulis adalah guru","B":"Sebagian guru adalah penulis","C":"Sebagian pendidik adalah guru","D":"Semua pendidik adalah guru","E":"Tidak ada kesimpulan yang tepat"}'::jsonb,
    'C',
    'Karena semua guru adalah pendidik, maka sebagian pendidik pasti adalah guru. Kesimpulan B belum tentu benar.'
  ),
  (
    'TIU',
    'Antonim dari kata SEKULER adalah ...',
    '{"A":"duniawi","B":"spiritual","C":"umum","D":"modern","E":"terbuka"}'::jsonb,
    'B',
    'Sekuler berarti bersifat duniawi atau keduniaan, sehingga antonimnya adalah spiritual.'
  ),
  (
    'TIU',
    'Sinonim dari kata KONKLUSIF adalah ...',
    '{"A":"meyakinkan","B":"sementara","C":"terbuka","D":"ragu-ragu","E":"terperinci"}'::jsonb,
    'A',
    'Konklusif berarti bersifat menyimpulkan atau meyakinkan (definitif), sehingga sinonimnya adalah meyakinkan.'
  ),
  (
    'TKP',
    'Anda sedang sibuk menyelesaikan pekerjaan ketika rekan kerja meminta bantuan untuk tugas baru yang sulit. Sikap Anda sebaiknya ...',
    '{"A":"Menolak karena sedang sibuk","B":"Meminta rekan menunggu lalu membantu setelah pekerjaan Anda selesai","C":"Mengerjakan seluruh tugas rekan agar cepat selesai","D":"Melaporkan rekan kepada atasan","E":"Mengabaikan permintaan rekan"}'::jsonb,
    'B',
    'Pilihan B menunjukkan tanggung jawab terhadap pekerjaan sendiri sekaligus kepedulian membantu rekan. Pada TKP, pilih respons yang paling tepat.'
  ),
  (
    'TKP',
    'Atasan meminta Anda menyelesaikan laporan di luar jam kerja. Sikap Anda ...',
    '{"A":"Menolak karena sudah di luar jam kerja","B":"Bersedia dengan mengatur waktu dan menyampaikan bila ada kendala","C":"Menyelesaikan asal-asalan agar cepat selesai","D":"Meminta tambahan upah terlebih dahulu","E":"Diam saja dan tidak mengerjakan"}'::jsonb,
    'B',
    'Pilihan B menunjukkan profesionalisme dan komunikasi yang baik: bersedia membantu sambil tetap realistis terhadap kendala.'
  ),
  (
    'TKP',
    'Anda menemukan kesalahan data pada laporan tim yang sudah dikirim kepada atasan. Sikap Anda ...',
    '{"A":"Diam karena laporan sudah dikirim","B":"Segera melapor kepada atasan dan mengusulkan perbaikan","C":"Menyalahkan pembuat data di depan tim","D":"Memperbaiki diam-diam tanpa memberi tahu","E":"Menunggu atasan menyadari kesalahan"}'::jsonb,
    'B',
    'Pilihan B menunjukkan integritas dan rasa tanggung jawab: kesalahan segera dilaporkan disertai usulan perbaikan.'
  ),
  (
    'TKP',
    'Dalam rapat tim, dua anggota memiliki pendapat yang sangat berbeda dan suasana mulai memanas. Sikap Anda ...',
    '{"A":"Memihak salah satu pendapat","B":"Mengajak semua anggota berdiskusi mencari solusi terbaik bersama","C":"Membiarkan mereka menyelesaikan sendiri","D":"Mengakhiri rapat segera","E":"Mencatat perbedaan pendapat lalu melapor ke atasan"}'::jsonb,
    'B',
    'Pilihan B menunjukkan kemampuan kerja sama dan penyelesaian konflik secara konstruktif melalui diskusi.'
  ),
  (
    'TKP',
    'Anda diminta memimpin proyek dengan anggota yang sebagian belum berpengalaman. Sikap Anda ...',
    '{"A":"Mengerjakan semua bagian penting sendiri","B":"Membimbing anggota dan membagi tugas sesuai kemampuan serta memberi arahan","C":"Menghindari anggota yang belum berpengalaman","D":"Meminta atasan mengganti anggota","E":"Menyerahkan semua tugas kepada anggota paling senior"}'::jsonb,
    'B',
    'Pilihan B menunjukkan kepemimpinan yang mengembangkan kemampuan tim dan pembagian tugas yang tepat.'
  )
) as seed(kategori, soal, opsi, jawaban, pembahasan)
where not exists (select 1 from public.questions);
