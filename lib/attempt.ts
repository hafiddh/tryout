import { query } from "./db";
import { DURASI_MENIT } from "./tryout";

// Tandai selesai semua draft yang waktu mulainya (attempts.created_at) sudah lewat durasi.
export async function finalisasiKedaluwarsa(userId?: string) {
  if (userId) {
    await query(
      `update public.attempts
       set selesai = true
       where user_id = $1 and selesai = false
         and created_at + make_interval(mins => $2) <= now()`,
      [userId, DURASI_MENIT],
    );
    return;
  }
  await query(
    `update public.attempts
     set selesai = true
     where selesai = false
       and created_at + make_interval(mins => $1) <= now()`,
    [DURASI_MENIT],
  );
}
