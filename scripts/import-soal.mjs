// Import soal tryout dari JSON ke tabel questions.
// Pemakaian: node --env-file=.env.local scripts/import-soal.mjs data/soal_tryout_1.json 1
import fs from "node:fs";
import pg from "pg";

const [file, tryoutArg] = process.argv.slice(2);
const tryout = Number(tryoutArg);
if (!file || !Number.isInteger(tryout) || tryout < 1 || tryout > 5) {
  console.error("Pemakaian: node scripts/import-soal.mjs <file.json> <tryout 1-5>");
  process.exit(1);
}

const daftar = JSON.parse(fs.readFileSync(file, "utf8"));
if (!Array.isArray(daftar) || daftar.length === 0) {
  console.error("JSON harus berupa array soal yang tidak kosong.");
  process.exit(1);
}

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

let ok = 0;
try {
  for (const q of daftar) {
    const nomor = q.nomor;
    const opsi = q.pilihan ?? q.opsi;
    if (!Number.isInteger(nomor) || nomor <= 0) throw new Error(`nomor tidak valid: ${nomor}`);
    if (typeof q.soal !== "string" || !q.soal.trim()) throw new Error(`soal kosong di nomor ${nomor}`);
    if (!opsi || typeof opsi !== "object") throw new Error(`pilihan tidak valid di nomor ${nomor}`);

    const kategori = ["TWK", "TIU", "TKP"].includes(q.kategori) ? q.kategori : null;
    const jenis = ["teks", "tabel", "gambar"].includes(q.jenis) ? q.jenis : "teks";

    await pool.query(
      `insert into public.questions
         (tryout, nomor, kategori, jenis, soal, opsi, tabel,
          gambar_soal_base64, gambar_pilihan_base64, skor_pilihan)
       values ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb, $8, $9, $10::jsonb)
       on conflict (tryout, nomor) do update set
         kategori = excluded.kategori,
         jenis = excluded.jenis,
         soal = excluded.soal,
         opsi = excluded.opsi,
         tabel = excluded.tabel,
         gambar_soal_base64 = coalesce(nullif(excluded.gambar_soal_base64, ''), public.questions.gambar_soal_base64),
         gambar_pilihan_base64 = coalesce(nullif(excluded.gambar_pilihan_base64, ''), public.questions.gambar_pilihan_base64),
         skor_pilihan = excluded.skor_pilihan`,
      [
        tryout,
        nomor,
        kategori,
        jenis,
        q.soal,
        JSON.stringify(opsi),
        q.tabel ? JSON.stringify(q.tabel) : null,
        q.gambar_soal_base64 ?? null,
        q.gambar_pilihan_base64 ?? null,
        q.skor_pilihan ? JSON.stringify(q.skor_pilihan) : null,
      ],
    );
    ok++;
  }
  const total = await pool.query(
    "select count(*)::int as n from public.questions where tryout = $1",
    [tryout],
  );
  console.log(`Import selesai: ${ok} soal diproses, total tryout ${tryout} = ${total.rows[0].n}.`);
} catch (err) {
  console.error("Import gagal:", err.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
