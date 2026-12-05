import { database } from "@lastro/database";

/** Empties every table of the test database. TRUNCATE skips the append-only row trigger on purpose. */
export async function resetDatabase() {
  // Whatever started the test, only lastro_test is ever emptied: the dev database holds real work.
  const [current] = await database().$queryRawUnsafe<{ name: string }[]>("select current_database() as name");
  if (current?.name !== "lastro_test") throw new Error(`refusing to empty the database "${current?.name ?? "?"}": tests only empty lastro_test (run them with the preload in bunfig.toml)`);
  const rows = await database().$queryRawUnsafe<{ tablename: string }[]>(
    "select tablename from pg_tables where schemaname = 'public' and tablename <> '_prisma_migrations'",
  );
  if (rows.length === 0) return;
  await database().$executeRawUnsafe(`truncate table ${rows.map((r) => `"${r.tablename}"`).join(", ")} cascade`);
}
