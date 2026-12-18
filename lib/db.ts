import { Pool, type QueryResultRow } from "pg";

const globalForPg = globalThis as unknown as { pgPool?: Pool };

export function hasDatabaseEnv() {
  return Boolean(process.env.DATABASE_URL);
}

function getPool() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL belum diatur di .env.local");
  }
  globalForPg.pgPool ??= new Pool({
    connectionString: url,
    ssl: { rejectUnauthorized: false },
    max: 5,
  });
  return globalForPg.pgPool;
}

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = [],
) {
  const result = await getPool().query<T>(text, params);
  return result.rows;
}
