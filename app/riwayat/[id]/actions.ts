"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { query } from "@/lib/db";
import { ambilPengguna } from "@/lib/session";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function hapusRiwayat(id: string) {
  if (!UUID_RE.test(id)) return;

  const user = await ambilPengguna();
  if (!user) redirect("/");

  await query(
    "delete from attempts where id = $1 and user_id = $2 and selesai = true",
    [id, user.id],
  );
  revalidatePath("/");
  redirect("/");
}
