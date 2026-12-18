export function isAdmin(email: string) {
  const daftar = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return daftar.includes(email.trim().toLowerCase());
}
