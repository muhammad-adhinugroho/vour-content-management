import { createClient, type Client } from "@libsql/client";
import path from "node:path";
import { mkdirSync } from "node:fs";

const ROOT = process.env.VCM_ROOT || path.resolve(process.cwd(), "../..");
export function getDbPath(): string {
  return process.env.VCM_DB_PATH || path.join(ROOT, "workspace", "data", "vcm.db");
}

let cachedClient: Client | null = null;
let cachedPath: string | null = null;

export function getDb(): Client {
  const dbPath = getDbPath();
  if (!cachedClient || cachedPath !== dbPath) {
    mkdirSync(path.dirname(dbPath), { recursive: true });
    cachedClient = createClient({ url: `file:${dbPath}` });
    cachedPath = dbPath;
  }
  return cachedClient;
}

export async function initSchema(db: Client = getDb()): Promise<void> {
  await db.executeMultiple(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      price TEXT NOT NULL DEFAULT '',
      key_benefit TEXT NOT NULL DEFAULT '',
      cta_text TEXT NOT NULL DEFAULT '',
      active INTEGER NOT NULL DEFAULT 1,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS topics (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'evergreen',
      format_target TEXT NOT NULL DEFAULT 'both',
      status TEXT NOT NULL DEFAULT 'idea',
      description TEXT NOT NULL DEFAULT '',
      keywords_json TEXT NOT NULL DEFAULT '[]',
      angle TEXT NOT NULL DEFAULT '',
      target_audience_fit TEXT NOT NULL DEFAULT '',
      related_product_id TEXT REFERENCES products(id) ON DELETE SET NULL,
      source TEXT NOT NULL DEFAULT 'manual',
      priority INTEGER NOT NULL DEFAULT 5,
      carousel_id TEXT,
      edit_id TEXT,
      due_at TEXT,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS edits (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      mode TEXT NOT NULL DEFAULT 'faceless',
      style_slug TEXT NOT NULL DEFAULT 'faceless-reel',
      project_dir TEXT NOT NULL UNIQUE,
      status TEXT NOT NULL DEFAULT 'draft',
      duration_sec REAL NOT NULL DEFAULT 0,
      active_version TEXT NOT NULL DEFAULT 'V1',
      topic_id TEXT REFERENCES topics(id) ON DELETE SET NULL,
      due_at TEXT,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS carousels (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      model TEXT NOT NULL DEFAULT 'local-claude',
      brief_md TEXT NOT NULL DEFAULT '',
      slide_plan_json TEXT,
      slide_paths_json TEXT NOT NULL DEFAULT '[]',
      evidence_json TEXT NOT NULL DEFAULT '[]',
      caption TEXT NOT NULL DEFAULT '',
      hashtags_json TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'draft',
      topic_id TEXT REFERENCES topics(id) ON DELETE SET NULL,
      due_at TEXT,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS revision_memory (
      id TEXT PRIMARY KEY,
      carousel_id TEXT NOT NULL REFERENCES carousels(id) ON DELETE CASCADE,
      instruction TEXT NOT NULL,
      scope_json TEXT NOT NULL DEFAULT '{}',
      summary TEXT NOT NULL DEFAULT '',
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS custom_styles (
      slug TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      base_engine TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      study_path TEXT NOT NULL DEFAULT '',
      skill_dir TEXT NOT NULL DEFAULT '',
      score_json TEXT NOT NULL DEFAULT '{}',
      source_refs_json TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'ready',
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS reverse_jobs (
      id TEXT PRIMARY KEY,
      style_slug TEXT NOT NULL,
      style_name TEXT NOT NULL,
      base_engine TEXT NOT NULL DEFAULT 'auto',
      agent TEXT NOT NULL DEFAULT 'claude',
      show_plan_first INTEGER NOT NULL DEFAULT 1,
      stage INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'running',
      refs_json TEXT NOT NULL DEFAULT '[]',
      test_take_path TEXT,
      study_summary TEXT NOT NULL DEFAULT '',
      signature_moves_json TEXT NOT NULL DEFAULT '[]',
      scorecard_json TEXT NOT NULL DEFAULT '{}',
      logs_json TEXT NOT NULL DEFAULT '[]',
      work_dir TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
  `);

  for (const table of ["carousels", "reverse_jobs", "edits"]) {
    const columns = await db.execute(`PRAGMA table_info(${table})`);
    if (table === "edits" && !columns.rows.some(column => column.name === "agent")) {
      await db.execute("ALTER TABLE edits ADD COLUMN agent TEXT NOT NULL DEFAULT 'claude'");
    }
    if (table === "edits" && !columns.rows.some(column => column.name === "last_session_id")) {
      // Lets Continue resume the agent's last session even after the app restarts.
      await db.execute("ALTER TABLE edits ADD COLUMN last_session_id TEXT NOT NULL DEFAULT ''");
    }
    if (!columns.rows.some(column => column.name === "model_id")) {
      await db.execute(`ALTER TABLE ${table} ADD COLUMN model_id TEXT NOT NULL DEFAULT ''`);
    }
  }

  // Seed default active product if empty so Research Agent product classification works out of the box
  const existingProducts = await db.execute("SELECT COUNT(*) as c FROM products");
  const count = Number(existingProducts.rows[0]?.c ?? 0);
  if (count === 0) {
    await db.execute({
      sql: `INSERT INTO products (id, name, price, key_benefit, cta_text, active, created_at)
            VALUES (?, ?, ?, ?, ?, 1, ?)`,
      args: [
        "prod-vour-portfolio-3d",
        "Vour 3D Developer Portfolio Template",
        "Rp 149.000",
        "Template portfolio Three.js + Next.js siap deploy untuk developer supaya proyek mereka tampil standout di recruiter",
        "Cek link template di bio @vourdev",
        Date.now(),
      ],
    });
  }
}
