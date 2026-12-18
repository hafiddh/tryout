"use server";

import { revalidatePath } from "next/cache";
import { query } from "@/lib/db";
import { isAdmin } from "@/lib/admin";
import { HURUF } from "@/lib/soal";
import { ambilPengguna } from "@/lib/session";

type SimpanResult =
  | { ok: true; updated: number; tidakAda: number[] }
  | { error: string };

const HURUF_SET = new Set<string>(HURUF);

function parseKunci(teks: string): Record<string, string> | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(teks);
  } catch {
    return null;
  }

  const kunci: Record<string, string> = {};

  if (Array.isArray(parsed)) {
    for (const item of parsed) {
      if (!item || typeof item !== "object") return null;
      const { nomor, jawaban } = item as Record<string, unknown>;
      if (
        typeof nomor !== "number" ||
        !Number.isInteger(nomor) ||
        nomor <= 0 ||
        typeof jawaban !== "string" ||
        !HURUF_SET.has(jawaban)
      ) {
        return null;
      }
      kunci[String(nomor)] = jawaban;
    }
    return Object.keys(kunci).length > 0 ? kunci : null;
  }

  if (parsed && typeof parsed === "object") {
    for (const [nomor, jawaban] of Object.entries(
      parsed as Record<string, unknown>,
    )) {
      if (
        !/^\d+$/.test(nomor) ||
        Number(nomor) <= 0 ||
        typeof jawaban !== "string" ||
        !HURUF_SET.has(jawaban)
      ) {
        return null;
      }
      kunci[nomor] = jawaban;
    }
    return Object.keys(kunci).length > 0 ? kunci : null;
  }

  return null;
}

export async function simpanKunci(
  tryout: number,
  jsonText: string,
): Promise<SimpanResult> {
  const user = await ambilPengguna();
  if (!user) return { error: "Sesi berakhir. Silakan masuk kembali." };
  if (!isAdmin(user.email)) return { error: "Halaman ini khusus admin." };
  if (!Number.isInteger(tryout) || tryout < 1 || tryout > 5) {
    return { error: "Tryout tidak valid." };
  }
  if (typeof jsonText !== "string" || jsonText.length > 100_000) {
    return { error: "Format JSON tidak valid." };
  }

  const kunci = parseKunci(jsonText);
  if (!kunci) return { error: "Format JSON tidak valid." };

  let rows: { nomor: number }[];
  try {
    rows = await query<{ nomor: number }>(
      `update questions q
       set jawaban = k.jawaban
       from jsonb_each_text($2::jsonb) as k(nomor, jawaban)
       where q.tryout = $1 and q.nomor::text = k.nomor
       returning q.nomor`,
      [tryout, JSON.stringify(kunci)],
    );
  } catch {
    return { error: "Gagal menyimpan kunci jawaban. Coba lagi." };
  }

  const updated = new Set(rows.map((r) => r.nomor));
  const tidakAda = Object.keys(kunci)
    .map(Number)
    .filter((n) => !updated.has(n));

  revalidatePath("/admin");
  return { ok: true, updated: rows.length, tidakAda };
}

export async function resetSesi(
  userId: string,
): Promise<{ ok: true } | { error: string }> {
  const user = await ambilPengguna();
  if (!user) return { error: "Sesi berakhir. Silakan masuk kembali." };
  if (!isAdmin(user.email)) return { error: "Halaman ini khusus admin." };
  if (typeof userId !== "string" || userId.length === 0 || userId.length > 255) {
    return { error: "Pengguna tidak valid." };
  }

  try {
    await query("delete from attempts where user_id = $1 and selesai = false", [
      userId,
    ]);
    await query("update users set active_tryout = null where id = $1", [
      userId,
    ]);
  } catch {
    return { error: "Gagal mereset sesi. Coba lagi." };
  }

  revalidatePath("/admin");
  revalidatePath("/");
  return { ok: true };
}
