// Checks the SQL migrations for common Row Level Security mistakes, without a database.
//
// We can't run Postgres here, but we can READ the migration files in order and
// "replay" them: every `create policy` adds a rule, every `drop policy` removes
// one. What is left at the end is the set of rules a real database would have.
// Then we check that set for three classic mistakes:
// 1) a table without RLS turned on (everyone could read and write every row);
// 2) an UPDATE rule without "with check" (you could move your row to someone
//    else's user_id);
// 3) a private-data table readable by everyone with "using (true)", which would
//    skip the private-profile rule (see 20261219000000_security_review.sql).

import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const DIR = new URL("../../supabase/migrations/", import.meta.url);
// File names start with a date, so sorting them = the order they run in.
const files = readdirSync(DIR)
  .filter((name) => name.endsWith(".sql"))
  .sort();
// "--" starts a comment in SQL: drop comments so words in them don't count.
const sqlOf = (name: string) =>
  readFileSync(new URL(name, DIR), "utf8")
    // \r? because Windows checkouts can end lines with \r\n, which would keep the
    // comments below and let a commented-out rule pass.
    .split(/\r?\n/)
    .map((line) => line.replace(/--.*$/, ""))
    .join("\n");

type Policy = { table: string; command: string; body: string };

function replayPolicies(): Map<string, Policy> {
  const policies = new Map<string, Policy>(); // key: "table|policy name"
  for (const name of files) {
    // Each statement ends with ";". Policies here never contain one inside.
    for (const statement of sqlOf(name).split(";")) {
      const drop = /drop policy if exists "([^"]+)" on public\.(\w+)/i.exec(statement);
      if (drop) policies.delete(`${drop[2]}|${drop[1]}`);
      const create = /create policy "([^"]+)"\s+on public\.(\w+)\s+for (\w+)/i.exec(statement);
      if (create) {
        policies.set(`${create[2]}|${create[1]}`, {
          table: create[2],
          command: create[3].toLowerCase(),
          body: statement.replace(/\s+/g, " ").toLowerCase(),
        });
      }
    }
  }
  return policies;
}

const allSql = files.map(sqlOf).join("\n");
const tables = [...allSql.matchAll(/create table if not exists public\.(\w+)/gi)].map((m) => m[1]);
const policies = [...replayPolicies().values()];

describe("migrations: Row Level Security", () => {
  it("finds the tables (so the checks below really ran)", () => {
    expect(tables).toEqual(expect.arrayContaining(["profiles", "logs", "lists", "list_items", "follows", "review_likes", "media_items"]));
  });

  it("turns RLS on for every table it creates", () => {
    for (const table of tables) {
      expect(allSql, `RLS is off on ${table}`).toMatch(new RegExp(`alter table public\\.${table} enable row level security`, "i"));
    }
  });

  it("gives every UPDATE rule a 'with check' (no handing your row to someone else)", () => {
    for (const policy of policies.filter((p) => p.command === "update")) {
      expect(policy.body, `UPDATE rule on ${policy.table} has no with check`).toContain("with check");
    }
  });

  it("never lets everyone read private data with using (true)", () => {
    // profiles, media_items and follows are public on purpose (see their migrations).
    const privateTables = ["logs", "lists", "list_items", "review_likes"];
    for (const policy of policies.filter((p) => privateTables.includes(p.table))) {
      expect(policy.body, `${policy.table} is readable by everyone`).not.toMatch(/using \(\s*true\s*\)/);
    }
  });

  it("hides likes on reviews you can't see (the 2026-12-19 fix)", () => {
    const likeReads = policies.filter((p) => p.table === "review_likes" && p.command === "select");
    expect(likeReads).toHaveLength(1);
    // The likes rule must go through the logs table, whose own rule hides private people.
    expect(likeReads[0].body).toContain("from public.logs");
  });

  it("lets nobody but the server add shared titles", () => {
    const inserts = policies.filter((p) => p.table === "media_items" && p.command === "insert");
    expect(inserts).toEqual([]);
  });
});
