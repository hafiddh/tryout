import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { cache } from "react";
import { query } from "./db";

const COOKIE = "sesi";
const UMUR_DETIK = 60 * 60 * 24 * 30;

function kunci() {
  const value = process.env.SESSION_SECRET;
  if (!value || value.length < 32) {
    throw new Error(
      "SESSION_SECRET belum diatur (minimal 32 karakter) di .env.local",
    );
  }
  return new TextEncoder().encode(value);
}

export type Pengguna = {
  id: string;
  email: string;
  name: string;
  active_tryout: number | null;
};

export async function buatSesi(userId: string) {
  const token = await new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(`${UMUR_DETIK}s`)
    .sign(kunci());

  const cookieStore = await cookies();
  cookieStore.set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: UMUR_DETIK,
  });
}

export async function hapusSesi() {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE);
}

export const ambilPengguna = cache(async (): Promise<Pengguna | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, kunci());
    if (!payload.sub) return null;
    const rows = await query<Pengguna>(
      "select id, email, name, active_tryout from users where id = $1",
      [payload.sub],
    );
    return rows[0] ?? null;
  } catch {
    return null;
  }
});
