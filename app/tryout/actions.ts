"use server";

import { revalidatePath } from "next/cache";
import { finalisasiKedaluwarsa } from "@/lib/attempt";
import { query } from "@/lib/db";
import { ambilPengguna, type Pengguna } from "@/lib/session";
import { HURUF, type HasilItem, type HasilKuis, type Huruf } from "@/lib/soal";

type SimpanResult =
  | { ok: true; attemptId: string; nomor: number; pilihan: Huruf }
  | { error: string };

type SelesaiResult = { error: string } | { hasil: HasilKuis };

type SoalRow = {
  id: string;
  nomor: number;
};

const HURUF_SET = new Set<string>(HURUF);
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Siap = { user: Pengguna; tryout: number } | { error: string };

async function siapkanPengguna(): Promise<Siap> {
  const user = await ambilPengguna();
  if (!user) return { error: "Sesi berakhir. Silakan masuk kembali." };
  const tryout = user.active_tryout;
  if (tryout == null) return { error: "Pilih tryout dulu di beranda." };
  return { user, tryout };
}

type PosisiResult = { ok: true; attemptId: string } | { error: string };

async function buatDraft(
  userId: string,
  tryout: number,
  nomorAktif: number | null,
  jawaban: Record<string, string> = {},
  dilihat: Record<string, boolean> = {},
) {
  const total = await query<{ n: number }>(
    "select count(*)::int as n from questions where tryout = $1 and nomor is not null",
    [tryout],
  );
  const dibuat = await query<{ id: string }>(
    `insert into attempts (user_id, tryout, total, jawaban, dilihat, selesai, nomor_aktif)
     values ($1, $2, $3, $4::jsonb, $5::jsonb, false, $6)
     returning id`,
    [
      userId,
      tryout,
      total[0]?.n ?? 0,
      JSON.stringify(jawaban),
      JSON.stringify(dilihat),
      nomorAktif,
    ],
  );
  return dibuat[0].id;
}

export async function simpanJawaban(
  attemptIdInput: string | null,
  nomorInput: number,
  hurufInput: string,
  nomorBerikutInput: number | null,
): Promise<SimpanResult> {
  if (
    !Number.isInteger(nomorInput) ||
    nomorInput <= 0 ||
    !HURUF_SET.has(hurufInput)
  ) {
    return { error: "Jawaban tidak valid." };
  }
  if (
    nomorBerikutInput !== null &&
    (!Number.isInteger(nomorBerikutInput) || nomorBerikutInput <= 0)
  ) {
    return { error: "Jawaban tidak valid." };
  }
  if (attemptIdInput !== null && !UUID_RE.test(attemptIdInput)) {
    return { error: "Sesi jawaban tidak valid." };
  }

  const siap = await siapkanPengguna();
  if ("error" in siap) return siap;
  const { user, tryout } = siap;

  let ada: { id: string }[];
  try {
    ada = await query<{ id: string }>(
      "select id from questions where tryout = $1 and nomor = $2",
      [tryout, nomorInput],
    );
  } catch {
    return { error: "Gagal menyimpan jawaban. Coba lagi." };
  }
  if (ada.length === 0) return { error: "Soal tidak ditemukan." };

  const nomorAktif = nomorBerikutInput ?? nomorInput;

  try {
    await finalisasiKedaluwarsa(user.id);

    if (attemptIdInput) {
      const rows = await query<{ id: string }>(
        `update attempts
         set jawaban = coalesce(jawaban, '{}'::jsonb) || jsonb_build_object($3::text, $4::text),
             dilihat = coalesce(dilihat, '{}'::jsonb) || jsonb_build_object($3::text, true) || jsonb_build_object($7::text, true),
             nomor_aktif = $6
         where id = $1 and user_id = $2 and tryout = $5 and selesai = false
         returning id`,
        [
          attemptIdInput,
          user.id,
          String(nomorInput),
          hurufInput,
          tryout,
          nomorAktif,
          String(nomorAktif),
        ],
      );
      if (rows.length > 0) {
        return {
          ok: true,
          attemptId: rows[0].id,
          nomor: nomorInput,
          pilihan: hurufInput as Huruf,
        };
      }
      return { error: "Waktu tryout sudah habis atau sesi berakhir." };
    }

    const dibuat = await buatDraft(
      user.id,
      tryout,
      nomorAktif,
      { [String(nomorInput)]: hurufInput },
      { [String(nomorInput)]: true, [String(nomorAktif)]: true },
    );
    return {
      ok: true,
      attemptId: dibuat,
      nomor: nomorInput,
      pilihan: hurufInput as Huruf,
    };
  } catch {
    return { error: "Gagal menyimpan jawaban. Coba lagi." };
  }
}

export async function simpanPosisi(
  attemptIdInput: string | null,
  nomorInput: number,
): Promise<PosisiResult> {
  if (!Number.isInteger(nomorInput) || nomorInput <= 0) {
    return { error: "Soal tidak valid." };
  }
  if (attemptIdInput !== null && !UUID_RE.test(attemptIdInput)) {
    return { error: "Sesi jawaban tidak valid." };
  }

  const siap = await siapkanPengguna();
  if ("error" in siap) return siap;
  const { user, tryout } = siap;

  try {
    const ada = await query<{ id: string }>(
      "select id from questions where tryout = $1 and nomor = $2",
      [tryout, nomorInput],
    );
    if (ada.length === 0) return { error: "Soal tidak ditemukan." };

    await finalisasiKedaluwarsa(user.id);

    if (attemptIdInput) {
      const rows = await query<{ id: string }>(
        `update attempts
         set nomor_aktif = $3,
             dilihat = coalesce(dilihat, '{}'::jsonb) || jsonb_build_object($5::text, true)
         where id = $1 and user_id = $2 and tryout = $4 and selesai = false
         returning id`,
        [attemptIdInput, user.id, nomorInput, tryout, String(nomorInput)],
      );
      if (rows.length > 0) return { ok: true, attemptId: rows[0].id };
      return { error: "Waktu tryout sudah habis atau sesi berakhir." };
    }

    const id = await buatDraft(user.id, tryout, nomorInput, {}, {
      [String(nomorInput)]: true,
    });
    return { ok: true, attemptId: id };
  } catch {
    return { error: "Gagal menyimpan posisi soal. Coba lagi." };
  }
}

export async function selesaiTryout(
  attemptIdInput: string | null,
): Promise<SelesaiResult> {
  if (attemptIdInput !== null && !UUID_RE.test(attemptIdInput)) {
    return { error: "Sesi jawaban tidak valid." };
  }

  const siap = await siapkanPengguna();
  if ("error" in siap) return siap;
  const { user, tryout } = siap;

  let rows: SoalRow[];
  try {
    rows = await query<SoalRow>(
      `select id, nomor from questions
       where tryout = $1 and nomor is not null
       order by nomor`,
      [tryout],
    );
  } catch {
    return { error: "Gagal memeriksa jawaban. Coba lagi." };
  }
  if (rows.length === 0) return { error: "Soal tidak ditemukan." };

  let jawaban: Record<string, string> = {};
  try {
    await finalisasiKedaluwarsa(user.id);

    if (attemptIdInput) {
      const selesai = await query<{ jawaban: Record<string, string> | null }>(
        `update attempts
         set selesai = true
         where id = $1 and user_id = $2 and tryout = $3 and selesai = false
         returning jawaban`,
        [attemptIdInput, user.id, tryout],
      );
      if (selesai.length > 0) {
        jawaban = selesai[0].jawaban ?? {};
      } else {
        const sudah = await query<{ jawaban: Record<string, string> | null }>(
          `select jawaban from attempts
           where id = $1 and user_id = $2 and tryout = $3 and selesai = true`,
          [attemptIdInput, user.id, tryout],
        );
        if (sudah.length === 0) {
          return { error: "Sesi jawaban tidak ditemukan. Muat ulang beranda." };
        }
        jawaban = sudah[0].jawaban ?? {};
      }
    } else {
      await query(
        `insert into attempts (user_id, tryout, total, jawaban, selesai)
         values ($1, $2, $3, '{}'::jsonb, true)`,
        [user.id, tryout, rows.length],
      );
    }
  } catch {
    return { error: "Gagal menyimpan hasil latihan. Coba lagi." };
  }

  const detail: HasilItem[] = rows.map((row) => {
    const pilihan = jawaban[String(row.nomor)];
    return {
      nomor: row.nomor,
      pilihan: pilihan && HURUF_SET.has(pilihan) ? (pilihan as Huruf) : null,
    };
  });

  const dijawab = detail.filter((d) => d.pilihan).length;

  revalidatePath("/");
  return {
    hasil: {
      total: rows.length,
      dijawab,
      detail,
    },
  };
}
