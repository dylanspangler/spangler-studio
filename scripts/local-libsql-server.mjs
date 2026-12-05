// Test helper: a minimal libsql HTTP server (Hrana v2 pipeline) backed by Node's built-in SQLite.
// It lets the Cloudflare build (which can only reach a database over HTTP) run locally against a file.
// Usage: node scripts/local-libsql-server.mjs <db file> [port]. Local testing only; it has no auth.
import { createServer } from "node:http";
import { DatabaseSync } from "node:sqlite";

const file = process.argv[2];
const port = Number(process.argv[3] || 8081);
if (!file) { console.error("Pass a database file path."); process.exit(1); }
const db = new DatabaseSync(file);
const storedSql = new Map();

const toJs = (value) => {
  switch (value?.type) {
    case "null": case undefined: return null;
    case "integer": return BigInt(value.value);
    case "float": return Number(value.value);
    case "text": return value.value;
    case "blob": return Buffer.from(value.base64, "base64");
    default: throw new Error(`Unknown value type ${value.type}`);
  }
};
const fromJs = (value) => {
  if (value === null || value === undefined) return { type: "null" };
  if (typeof value === "bigint") return { type: "integer", value: value.toString() };
  if (typeof value === "number") return Number.isInteger(value) ? { type: "integer", value: String(value) } : { type: "float", value };
  if (typeof value === "string") return { type: "text", value };
  if (value instanceof Uint8Array) return { type: "blob", base64: Buffer.from(value).toString("base64") };
  return { type: "text", value: String(value) };
};

function execute(stmt) {
  const statement = db.prepare(stmt.sql ?? storedSql.get(stmt.sql_id));
  statement.setReadBigInts(true);
  const named = Object.fromEntries((stmt.named_args ?? []).map(arg => [arg.name.replace(/^[:@$]/, ""), toJs(arg.value)]));
  const args = (stmt.args ?? []).map(toJs);
  const columns = statement.columns();
  if (columns.length) {
    const rows = Object.keys(named).length ? statement.all(named, ...args) : statement.all(...args);
    return {
      cols: columns.map(col => ({ name: col.name, decltype: col.type ?? null })),
      rows: rows.map(row => columns.map(col => fromJs(row[col.name]))),
      affected_row_count: 0, last_insert_rowid: null,
    };
  }
  const info = Object.keys(named).length ? statement.run(named, ...args) : statement.run(...args);
  return { cols: [], rows: [], affected_row_count: Number(info.changes), last_insert_rowid: info.lastInsertRowid == null ? null : String(info.lastInsertRowid) };
}

const errorOf = (error) => ({ message: error instanceof Error ? error.message : String(error), code: "SQLITE_ERROR" });

function holds(condition, outcomes) {
  if (!condition) return true;
  switch (condition.type) {
    case "ok": return outcomes[condition.step] === "ok";
    case "error": return outcomes[condition.step] === "error";
    case "not": return !holds(condition.cond, outcomes);
    case "and": return condition.conds.every(c => holds(c, outcomes));
    case "or": return condition.conds.some(c => holds(c, outcomes));
    case "is_autocommit": return !db.isTransaction;
    default: return false;
  }
}

function batch(steps) {
  const outcomes = [], step_results = [], step_errors = [];
  for (const step of steps) {
    if (!holds(step.condition, outcomes)) { outcomes.push("skipped"); step_results.push(null); step_errors.push(null); continue; }
    try { step_results.push(execute(step.stmt)); step_errors.push(null); outcomes.push("ok"); }
    catch (error) { step_results.push(null); step_errors.push(errorOf(error)); outcomes.push("error"); }
  }
  return { step_results, step_errors };
}

function handle(request) {
  try {
    switch (request.type) {
      case "execute": return { type: "ok", response: { type: "execute", result: execute(request.stmt) } };
      case "batch": return { type: "ok", response: { type: "batch", result: batch(request.batch.steps) } };
      case "sequence": db.exec(request.sql); return { type: "ok", response: { type: "sequence" } };
      case "get_autocommit": return { type: "ok", response: { type: "get_autocommit", is_autocommit: !db.isTransaction } };
      case "store_sql": storedSql.set(request.sql_id, request.sql); return { type: "ok", response: { type: "store_sql" } };
      case "close_sql": storedSql.delete(request.sql_id); return { type: "ok", response: { type: "close_sql" } };
      case "close": return { type: "ok", response: { type: "close" } };
      default: return { type: "error", error: { message: `Unsupported request ${request.type}` } };
    }
  } catch (error) {
    return { type: "error", error: errorOf(error) };
  }
}

createServer((req, res) => {
  if (req.method === "GET") { res.writeHead(req.url === "/v2" ? 200 : 404).end(); return; }
  if (req.method !== "POST" || req.url !== "/v2/pipeline") { res.writeHead(404).end(); return; }
  let body = "";
  req.on("data", chunk => { body += chunk; });
  req.on("end", () => {
    const pipeline = JSON.parse(body || "{}");
    const results = (pipeline.requests ?? []).map(handle);
    res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ baton: null, base_url: null, results }));
  });
}).listen(port, "127.0.0.1", () => console.log(`local libsql server on http://127.0.0.1:${port} using ${file}`));
