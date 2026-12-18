"use server";

import { createRemoteJWKSet, jwtVerify } from "jose";
import { redirect } from "next/navigation";
import { query } from "@/lib/db";
import { buatSesi, hapusSesi } from "@/lib/session";

type SignInResult = { ok: true } | { error: string };

const JWKS = createRemoteJWKSet(
  new URL("https://www.googleapis.com/oauth2/v3/certs"),
);

export async function signInWithGoogle(
  credential: unknown,
): Promise<SignInResult> {
  if (
    typeof credential !== "string" ||
    credential.length < 20 ||
    credential.length > 4096
  ) {
    return { error: "Token Google tidak valid." };
  }

  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
  if (!clientId) {
    return { error: "NEXT_PUBLIC_GOOGLE_CLIENT_ID belum diatur di .env.local." };
  }

  let payload;
  try {
    const hasil = await jwtVerify(credential, JWKS, {
      issuer: ["https://accounts.google.com", "accounts.google.com"],
      audience: clientId,
    });
    payload = hasil.payload;
  } catch {
    return { error: "Gagal memverifikasi akun Google. Coba lagi." };
  }

  const sub = payload.sub;
  const email = typeof payload.email === "string" ? payload.email : null;
  const name = typeof payload.name === "string" ? payload.name : null;

  if (!sub || !email || payload.email_verified !== true) {
    return { error: "Email Google belum terverifikasi." };
  }

  try {
    await query(
      `insert into users (id, email, name) values ($1, $2, $3)
       on conflict (id) do update
       set email = excluded.email, name = excluded.name`,
      [sub, email, name ?? email],
    );
  } catch (err) {
    console.error("signInWithGoogle: gagal upsert users", err);
    return { error: "Gagal menyimpan akun. Coba lagi." };
  }

  await buatSesi(sub);
  return { ok: true };
}

export async function signOut() {
  await hapusSesi();
  redirect("/");
}
