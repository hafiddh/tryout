"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { finalisasiKedaluwarsa } from "@/lib/attempt";
import { query } from "@/lib/db";
import { ambilPengguna } from "@/lib/session";
import { TRYOUT_AKTIF } from "@/lib/tryout";

export async function pilihTryout(nomor: number) {
  if (!Number.isInteger(nomor) || !TRYOUT_AKTIF.includes(nomor)) return;

  const user = await ambilPengguna();
  if (!user) return;

  await query("update users set active_tryout = $1 where id = $2", [
    nomor,
    user.id,
  ]);
  revalidatePath("/");
}

export async function mulaiTryout() {
  const user = await ambilPengguna();
  if (!user || user.active_tryout == null) redirect("/");
  const tryout = user.active_tryout;

  await finalisasiKedaluwarsa(user.id);

  const draft = await query<{ id: string }>(
    `select id from attempts
     where user_id = $1 and tryout = $2 and selesai = false
     order by created_at desc limit 1`,
    [user.id, tryout],
  );

  if (draft.length === 0) {
    const total = await query<{ n: number }>(
      "select count(*)::int as n from questions where tryout = $1 and nomor is not null",
      [tryout],
    );
    await query(
      `insert into attempts (user_id, tryout, total, jawaban, dilihat, selesai, nomor_aktif)
       values ($1, $2, $3, '{}'::jsonb, '{"1":true}'::jsonb, false, 1)`,
      [user.id, tryout, total[0]?.n ?? 0],
    );
  }

  redirect("/tryout");
}
