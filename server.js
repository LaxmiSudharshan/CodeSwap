import { gzip } from "node:zlib";
import { social } from "./social.js";
import { createServer } from "node:http";
import { DatabaseSync } from "node:sqlite";
import {
  randomBytes,
  randomUUID,
  createHash,
  scrypt,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";
import { mkdirSync, readFileSync } from "node:fs";
import { extname } from "node:path";
const dir = process.env.DATA_DIR || "data";
mkdirSync(dir, { recursive: true });
const db = new DatabaseSync(dir + "/codeswap.db");
db.exec(`
PRAGMA journal_mode=WAL;
PRAGMA foreign_keys=ON;
PRAGMA busy_timeout=5000;
CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,email TEXT UNIQUE,pass TEXT,name TEXT,college TEXT,about TEXT,availability TEXT,avatar TEXT,ref TEXT,admin INTEGER DEFAULT 0,banned INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS recovery(uid TEXT PRIMARY KEY,code TEXT);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,uid TEXT,expires INTEGER);
CREATE TABLE IF NOT EXISTS posts(id TEXT PRIMARY KEY,uid TEXT,teach TEXT,learn TEXT,category TEXT,level TEXT,bio TEXT);
CREATE TABLE IF NOT EXISTS swaps(id TEXT PRIMARY KEY,sender TEXT,recipient TEXT,listing TEXT,topic TEXT,state TEXT,sd INTEGER DEFAULT 0,rd INTEGER DEFAULT 0,updated INTEGER);
CREATE TABLE IF NOT EXISTS messages(tid TEXT,uid TEXT,body TEXT,time INTEGER);
CREATE INDEX IF NOT EXISTS chats ON messages(tid);
CREATE TABLE IF NOT EXISTS ratings(tid TEXT,uid TEXT,target TEXT,stars INTEGER,PRIMARY KEY(tid,uid));
CREATE TABLE IF NOT EXISTS blocks(uid TEXT,target TEXT,PRIMARY KEY(uid,target));
CREATE TABLE IF NOT EXISTS saved(uid TEXT,pid TEXT,PRIMARY KEY(uid,pid));
CREATE TABLE IF NOT EXISTS reports(id TEXT PRIMARY KEY,uid TEXT,target TEXT,reason TEXT,resolved INTEGER DEFAULT 0);
`);
const get = (q, ...v) => db.prepare(q).get(...v),
  all = (q, ...v) => db.prepare(q).all(...v),
  run = (q, ...v) => db.prepare(q).run(...v);
if (process.argv[2] === "admin") {
  const r = run(
    "UPDATE users SET admin=1 WHERE email=?",
    process.argv[3]?.toLowerCase() || "",
  );
  console.log(
    r.changes ? "Administrator granted" : "Register that account first",
  );
  process.exit(r.changes ? 0 : 1);
}
const digest = (s) => createHash("sha256").update(s).digest("hex");
const derive = async (p, s) =>
  await promisify(scrypt)(p, s, 64, { N: 32768, r: 8, p: 3, maxmem: 67108864 });
const fail = (message = "Invalid request", status = 400) => {
  throw Object.assign(Error(message), { status });
};
const limits = new Map();
function limit(k, max) {
  let r = limits.get(k);
  if (!r || r.end < Date.now())
    limits.set(k, (r = { n: 0, end: Date.now() + 60000 }));
  if (++r.n > max) fail("Please wait a minute and try again.", 429);
}
setInterval(() => {
  for (let [k, v] of limits) if (v.end < Date.now()) limits.delete(k);
  run("DELETE FROM sessions WHERE expires<?", Date.now());
}, 60000).unref();
const community = social({ db, run, get, all, fail, limit });
function snapshot(user) {
  const me = user?.id || "";
  const people = all(
    `WITH done AS (SELECT sender AS uid,finished FROM swaps WHERE state='Completed' UNION ALL SELECT recipient,finished FROM swaps WHERE state='Completed'),
 counts AS (SELECT uid,COUNT(*) AS n,sum(finished>=?) week,sum(finished>=?) month FROM done GROUP BY uid),
 referrals AS (SELECT ref,COUNT(*) n FROM users JOIN counts ON users.id=counts.uid WHERE banned=0 GROUP BY ref),
 scores AS (SELECT target,ROUND(AVG(stars),1) rating,COUNT(*) reviews FROM ratings GROUP BY target)
 SELECT id,name,demo,role,hiring,coalesce(week,0) week,coalesce(month,0) month,(SELECT count(*) FROM follows WHERE target=users.id) followers,college,about,availability,avatar,coalesce(counts.n,0) swaps,coalesce(referrals.n,0) invites,rating,reviews FROM users
 LEFT JOIN counts ON uid=id LEFT JOIN referrals ON referrals.ref=id LEFT JOIN scores ON target=id
 WHERE banned=0 AND (demo=0 OR ?=1) AND name IS NOT NULL AND id NOT IN (SELECT target FROM blocks WHERE uid=? UNION SELECT uid FROM blocks WHERE target=?)
 ORDER BY swaps DESC,name`,
    Date.now() - 7 * 86400000,
    Date.now() - 30 * 86400000,
    Number(community.demos),
    me,
    me,
  ).map((p) => ({ ...p, points: p.swaps * 50 + p.invites * 25 }));
  for (const p of people)
    if (p.demo) {
      const n = Number(p.id.slice(5));
      p.swaps = 1 + ((n * 17 + 11) % 63);
      p.week = Math.min(p.swaps, (n * 7) % 12);
      p.month = Math.min(p.swaps, p.week + (n % 19));
      p.points = p.swaps * 50;
      p.rating = (40 + (n % 11)) / 10;
      p.reviews = p.swaps;
    }
  const by = new Map(people.map((p) => [p.id, p]));
  const posts = all(
    "SELECT * FROM posts ORDER BY uid LIKE 'demo-%', rowid DESC",
  )
    .filter((p) => by.has(p.uid))
    .map((p) => ({ ...by.get(p.uid), ...p, mine: p.uid === me }));
  const threads = me
    ? all(
        "SELECT * FROM swaps WHERE sender=? OR recipient=? ORDER BY updated DESC",
        me,
        me,
      ).flatMap((t) => {
        const out = t.sender === me,
          other = by.get(out ? t.recipient : t.sender);
        if (!other) return [];
        if (
          t.state === "Direct" &&
          !out &&
          !get("SELECT 1 FROM messages WHERE tid=? LIMIT 1", t.id) && !get("SELECT 1 FROM receipts WHERE tid=? AND uid=?",t.id,me)
        )
          return [];
        return [
          {
            ...t,
            out,
            other,
            seenByPartner:
              get(
                "SELECT mid FROM receipts WHERE tid=? AND uid=?",
                t.id,
                other.id,
              )?.mid || 0,
            readThrough:
              get("SELECT mid FROM receipts WHERE tid=? AND uid=?", t.id, me)
                ?.mid || 0,
            confirmed: out ? t.sd : t.rd,
            partnerDone: out ? t.rd : t.sd,
            rated: get(
              "SELECT stars FROM ratings WHERE tid=? AND uid=?",
              t.id,
              me,
            )?.stars,
            chat: all(
              "SELECT m.rowid AS mid,m.body,m.time,m.uid=? AS mine,f.id AS file,f.name,length(f.bytes) size FROM messages m LEFT JOIN files f ON f.mid=m.rowid WHERE m.tid=? ORDER BY m.rowid DESC LIMIT 100",
              me,
              t.id,
            ).reverse(),
          },
        ];
      })
    : [];
  return {
    ...community.feed(me, by),
    signed: !!me,
    me: by.get(me),
    people,
    posts,
    threads,
    saved: all("SELECT pid FROM saved WHERE uid=?", me).map((x) => x.pid),
    blocked: all(
      "SELECT id,name FROM users JOIN blocks ON target=id WHERE uid=?",
      me,
    ),
    admin: !!user?.admin,
    reports: user?.admin
      ? all(
          "SELECT reports.*,name,banned FROM reports JOIN users ON target=users.id WHERE resolved=0",
        )
      : [],
  };
}
async function api(req, res) {
  const token = digest(
    req.headers.cookie?.match(/(?:^|; *)cs=([a-f0-9]+)/)?.[1] || "",
  );
  const u = get(
      "SELECT users.* FROM users JOIN sessions ON users.id=sessions.uid WHERE token=? AND expires>? AND banned=0",
      token,
      Date.now(),
    ),
    me = u?.id;
  if (req.url.startsWith("/files/")) return community.download(req, res, me);
  if (req.method === "GET") return snapshot(u);
  if (
    req.method !== "POST" ||
    req.headers["content-type"] !== "application/json" ||
    req.headers["sec-fetch-site"] === "cross-site" ||
    (process.env.ORIGIN && req.headers.origin !== process.env.ORIGIN)
  )
    fail("Invalid origin", 403);
  let raw = "";
  req.setEncoding("utf8");
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > (me ? 7050000 : 10000)) fail();
  }
  let a;
  try {
    a = JSON.parse(raw);
  } catch {
    fail();
  }
  if (!a || typeof a !== "object") fail();
  const { action, id } = a,
    field = (k, max = 60) => {
      let s = a[k];
      if (typeof s !== "string" || !s.trim() || s.length > max)
        fail("Check " + k);
      return s.trim();
    };
  const cookie = (s, age) =>
    res.setHeader(
      "Set-Cookie",
      "cs=" +
        s +
        "; HttpOnly; SameSite=Lax; Path=/; Max-Age=" +
        age +
        (process.env.ORIGIN?.startsWith("https://") ? "; Secure" : ""),
    );
  const ip =
    process.env.TRUST_PROXY === "1"
      ? req.headers["x-real-ip"] || req.socket.remoteAddress
      : req.socket.remoteAddress;
  if (["login", "register", "recover"].includes(action)) {
    limit("auth:" + ip, 20);
    const email = field("email", 254).toLowerCase(),
      password = a.password;
    if (
      !/^\S+@[^@\s]+\.[^@\s]+$/.test(email) ||
      typeof password !== "string" ||
      password.length < 10 ||
      password.length > 128
    )
      fail("Enter an email and a password of 10–128 characters.");
    const old = get("SELECT * FROM users WHERE email=?", email);
    let uid = old?.id;
    if (action === "recover") {
      const code = digest(field("code"));
      if (
        !old ||
        old.banned ||
        !get("SELECT 1 FROM recovery WHERE uid=? AND code=?", uid, code)
      )
        fail("Invalid recovery code or email.", 401);
      const salt = randomBytes(16).toString("hex"),
        pass = salt + ":" + (await derive(password, salt)).toString("hex");
      if (
        !run("DELETE FROM recovery WHERE uid=? AND code=?", uid, code).changes
      )
        fail("Code already used.");
      run("UPDATE users SET pass=? WHERE id=?", pass, uid);
      run("DELETE FROM sessions WHERE uid=?", uid);
    } else if (action === "register") {
      if (old) fail("Email already registered. Sign in instead.");
      const salt = randomBytes(16).toString("hex"),
        pass = salt + ":" + (await derive(password, salt)).toString("hex");
      uid = randomUUID();
      const ref =
        typeof a.ref === "string"
          ? get(
              "SELECT id FROM users WHERE id=? AND banned=0 AND name IS NOT NULL",
              a.ref,
            )?.id
          : null;
      if (
        !run(
          "INSERT OR IGNORE INTO users(id,email,pass,ref) VALUES(?,?,?,?)",
          uid,
          email,
          pass,
          ref || null,
        ).changes
      )
        fail("Email already registered.");
    } else {
      const [salt, hash] = (old?.pass || "missing:").split(":");
      const key = await derive(password, salt);
      if (!old || old.banned || !timingSafeEqual(key, Buffer.from(hash, "hex")))
        fail("Sign-in failed. Check your details.", 401);
    }
    const s = randomBytes(32).toString("hex");
    run(
      "INSERT INTO sessions VALUES(?,?,?)",
      digest(s),
      uid,
      Date.now() + 604800000,
    );
    cookie(s, 604800);
    return {};
  }
  if (!u) fail("Please sign in again.", 401);
  limit("user:" + me, 80);
  if (action === "logout") {
    run("DELETE FROM sessions WHERE token=?", token);
    cookie("", 0);
    return {};
  }
  if (action === "recoveryCode") {
    const code = randomBytes(20).toString("hex");
    run("INSERT OR REPLACE INTO recovery VALUES(?,?)", me, digest(code));
    return { code };
  }
  if (action === "profile") {
    const role = u.name ? u.role : a.role === "Company" ? "Company" : "Student";
    const hiring = role === "Student" && a.hiring === "yes" ? 1 : 0;
    run(
      "UPDATE users SET name=?,college=?,about=?,availability=?,avatar=?,role=?,hiring=? WHERE id=?",
      field("name"),
      field("college"),
      field("about", 280),
      field("availability"),
      field("avatar", 10),
      role,
      hiring,
      me,
    );
    return {};
  }
  if (!u.name) fail("Create your profile first.");
  const result = community.action(u, a, field);
  if (result) return result;
  if (action === "post") {
    if (get("SELECT count(*) n FROM posts WHERE uid=?", me).n >= 12)
      fail("Remove a listing before adding another.");
    run(
      "INSERT INTO posts VALUES(?,?,?,?,?,?,?)",
      randomUUID(),
      me,
      field("teach"),
      field("learn"),
      field("category"),
      field("level"),
      field("bio", 280),
    );
    return {};
  }
  field("id");
  const blocked = (o) =>
    get(
      "SELECT 1 FROM blocks WHERE (uid=? AND target=?) OR (uid=? AND target=?)",
      me,
      o,
      o,
      me,
    );
  if (action === "remove") {
    if (!run("DELETE FROM posts WHERE id=? AND uid=?", id, me).changes) fail();
    return {};
  }
  if (action === "unsave") {
    run("DELETE FROM saved WHERE uid=? AND pid=?", me, id);
    return {};
  }
  if (["resolve", "suspend"].includes(action) && u.admin) {
    const r = get("SELECT * FROM reports WHERE id=?", id);
    if (!r) fail();
    if (action === "suspend") {
      run("UPDATE users SET banned=1 WHERE id=? AND admin=0", r.target);
      run("DELETE FROM sessions WHERE uid=?", r.target);
    }
    run("UPDATE reports SET resolved=1 WHERE id=?", id);
    return {};
  }
  if (["block", "unblock", "report"].includes(action)) {
    if (id === me || !get("SELECT 1 FROM users WHERE id=?", id)) fail();
    if (action === "block") {
      run("INSERT OR IGNORE INTO blocks VALUES(?,?)", me, id);
      run(
        "DELETE FROM follows WHERE (uid=? AND target=?) OR (uid=? AND target=?)",
        me,
        id,
        id,
        me,
      );
    }
    if (action === "unblock")
      run("DELETE FROM blocks WHERE uid=? AND target=?", me, id);
    if (action === "report") {
      limit("reports:" + me, 5);
      run(
        "INSERT INTO reports(id,uid,target,reason) VALUES(?,?,?,?)",
        randomUUID(),
        me,
        id,
        field("reason", 500),
      );
    }
    return {};
  }
  if (["request", "save"].includes(action)) {
    const p = get(
      "SELECT posts.*,users.demo FROM posts JOIN users ON uid=users.id WHERE posts.id=? AND banned=0",
      id,
    );
    if (!p || blocked(p.uid)) fail("This listing is unavailable.");
    if (action === "save") {
      run("INSERT OR IGNORE INTO saved VALUES(?,?)", me, id);
      return {};
    }
    limit("request:" + me, 10);
    if (
      p.uid === me ||
      get(
        "SELECT 1 FROM swaps WHERE listing=? AND sender=? AND state IN ('Pending','Accepted')",
        id,
        me,
      )
    )
      fail("Already requested or your own listing.");
    if (p.demo && !community.demos) fail();
    return community.start(
      me,
      p.uid,
      p.demo ? "Practice" : "Pending",
      p.teach + " ↔ " + p.learn,
      field("body", 500),
      id,
    );
  }
  const t = get(
    "SELECT * FROM swaps WHERE id=? AND (sender=? OR recipient=?)",
    id,
    me,
    me,
  );
  if (!t) fail("Private conversation", 403);
  const out = t.sender === me,
    other = out ? t.recipient : t.sender;
  if (
    blocked(other) ||
    get("SELECT banned FROM users WHERE id=?", other).banned
  )
    fail("Conversation unavailable.", 403);
  if (
    t.state === "Pending" &&
    (out ? action === "Cancelled" : ["Accepted", "Declined"].includes(action))
  )
    run(
      "UPDATE swaps SET state=?,updated=? WHERE id=?",
      action,
      Date.now(),
      id,
    );
  else if (
    action === "message" &&
    !["Cancelled", "Declined", "Passed"].includes(t.state)
  ) {
    run(
      "INSERT INTO messages VALUES(?,?,?,?)",
      id,
      me,
      field("body", 2000),
      Date.now(),
    );
    run("UPDATE swaps SET updated=? WHERE id=?", Date.now(), id);
  } else if (action === "complete" && t.state === "Accepted") {
    const sd = out ? 1 : t.sd,
      rd = out ? t.rd : 1;
    run(
      "UPDATE swaps SET sd=?,rd=?,state=?,finished=?,updated=? WHERE id=?",
      sd,
      rd,
      sd && rd ? "Completed" : "Accepted",
      sd && rd ? Date.now() : null,
      Date.now(),
      id,
    );
  } else if (
    action === "rate" &&
    t.state === "Completed" &&
    [1, 2, 3, 4, 5].includes(+a.stars)
  )
    run(
      "INSERT OR IGNORE INTO ratings VALUES(?,?,?,?)",
      id,
      me,
      other,
      +a.stars,
    );
  else fail("Action unavailable.");
  return {};
}
const mime = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".woff2": "font/woff2",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".txt": "text/plain",
};
const server = createServer(async (req, res) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
  );
  const path = req.url.split("?")[0];
  if (path === "/api" || path.startsWith("/files/")) {
    res.setHeader("Content-Type", "application/json");
    res.setHeader("Cache-Control", "no-store");
    try {
      const result = await api(req, res);
      if (!res.writableEnded) {
        const payload = JSON.stringify(result);
        if (
          req.method === "GET" &&
          req.headers["accept-encoding"]?.includes("gzip")
        ) {
          res.setHeader("Content-Encoding", "gzip");
          gzip(payload, (e, b) => (e ? res.destroy() : res.end(b)));
        } else res.end(payload);
      }
    } catch (e) {
      if (!e.status) console.error(e.message);
      res.statusCode = e.status || 500;
      res.end(JSON.stringify({ error: e.status ? e.message : "Server error" }));
    }
    return;
  }
  const file = path === "/" ? "/index.html" : path;
  try {
    if (!/^\/(assets\/)?[\w.-]+$/.test(file) || !mime[extname(file)])
      throw Error();
    const bytes = readFileSync("dist" + file);
    res.setHeader("Content-Type", mime[extname(file)]);
    res.end(bytes);
  } catch {
    res.writeHead(404).end("Not found");
  }
});
server.listen(
  Number(process.env.PORT || 3000),
  process.env.HOST || "0.0.0.0",
  () => console.log("CodeSwap listening on " + server.address().port),
);
