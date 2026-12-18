"use server";

import { revalidatePath } from "next/cache";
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
