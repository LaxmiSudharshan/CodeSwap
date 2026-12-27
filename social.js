import { randomUUID } from "node:crypto";
import { seed } from "./seed.js";
export function social({ db, run, get, all, fail, limit }) {
  db.exec(`
 CREATE TABLE IF NOT EXISTS receipts(tid TEXT,uid TEXT,mid INTEGER,PRIMARY KEY(tid,uid));
 CREATE TABLE IF NOT EXISTS follows(uid TEXT,target TEXT,PRIMARY KEY(uid,target));
 CREATE TABLE IF NOT EXISTS shortlist(uid TEXT,target TEXT,PRIMARY KEY(uid,target));
 CREATE TABLE IF NOT EXISTS thoughts(id TEXT PRIMARY KEY,uid TEXT,body TEXT,time INTEGER,parent TEXT);
 CREATE TABLE IF NOT EXISTS hearts(uid TEXT,pid TEXT,PRIMARY KEY(uid,pid));
 CREATE TABLE IF NOT EXISTS files(id TEXT PRIMARY KEY,tid TEXT,mid INTEGER UNIQUE,uid TEXT,name TEXT,bytes BLOB);
 CREATE INDEX IF NOT EXISTS uploads ON files(uid);
 CREATE INDEX IF NOT EXISTS comments ON thoughts(parent);
 `);
  // Upgrade the previous self-hosted database without discarding accounts.
  for (const [table, column, type] of [
    ["users", "demo", "INTEGER DEFAULT 0"],
    ["users", "role", "TEXT DEFAULT 'Student'"],
    ["users", "hiring", "INTEGER DEFAULT 0"],
    ["swaps", "finished", "INTEGER"],
  ]) {
    if (!all("PRAGMA table_info(" + table + ")").some((x) => x.name === column))
      db.exec("ALTER TABLE " + table + " ADD COLUMN " + column + " " + type);
  }
  run(
    "UPDATE swaps SET finished=updated WHERE state='Completed' AND finished IS NULL",
  );
  const demos = process.env.DEMO_USERS !== "0";
  if (demos) {
    db.exec("BEGIN");
    seed(run);
    db.exec("COMMIT");
  }
  function blocked(me, o) {
    return get(
      "SELECT 1 FROM blocks WHERE (uid=? AND target=?) OR (uid=? AND target=?)",
      me,
      o,
      o,
      me,
    );
  }
  function member(me, id) {
    const other = get(
      "SELECT id,demo,role,hiring,name FROM users WHERE id=? AND banned=0 AND name IS NOT NULL",
      id,
    );
    if (!other || (!demos && other.demo) || blocked(me, id))
      fail("Account unavailable.", 403);
    return other;
  }
  function conversation(me, id) {
    const t = get(
      "SELECT * FROM swaps WHERE id=? AND (sender=? OR recipient=?)",
      id,
      me,
      me,
    );
    if (!t) fail("Private conversation", 403);
    member(me, t.sender === me ? t.recipient : t.sender);
    return t;
  }
  function append(tid, uid, body) {
    const now = Date.now();
    const m = run("INSERT INTO messages VALUES(?,?,?,?)", tid, uid, body, now);
    run("UPDATE swaps SET updated=? WHERE id=?", now, tid);
    return m.lastInsertRowid;
  }
  function start(me, target, state, topic, body, listing = null) {
    const tid = randomUUID();
    run(
      "INSERT INTO swaps(id,sender,recipient,state,topic,listing,updated) VALUES(?,?,?,?,?,?,?)",
      tid,
      me,
      target,
      state,
      topic,
      listing,
      Date.now(),
    );
    if (body) append(tid, me, body);
    if (target.startsWith("demo-")) {
      const skill = get("SELECT bio FROM posts WHERE uid=?", target);
      append(
        tid,
        target,
        "Automated practice prompt · " +
          skill.bio +
          " This demo account cannot read or reply to messages.",
      );
    }
    return { tid };
  }
  function action(u, a, field) {
    const me = u.id,
      id = a.id,
      op = a.action;
    if (op === "thought") {
      limit("thought:" + me, 10);
      if (a.parent) {
        const p = get(
          "SELECT uid FROM thoughts WHERE id=? AND parent IS NULL",
          field("parent"),
        );
        if (!p) fail("Post unavailable.");
        member(me, p.uid);
      }
      run(
        "INSERT INTO thoughts VALUES(?,?,?,?,?)",
        randomUUID(),
        me,
        field("body", 1200),
        Date.now(),
        a.parent || null,
      );
      return {};
    }
    if (op === "seen") {
      const t = conversation(me, field("id"));
      const msg = get(
        "SELECT rowid FROM messages WHERE tid=? AND rowid=?",
        id,
        Number(a.mid),
      );
      if (!msg) fail();
      run(
        "INSERT INTO receipts VALUES(?,?,?) ON CONFLICT(tid,uid) DO UPDATE SET mid=max(mid,excluded.mid)",
        id,
        me,
        msg.rowid,
      );
      return {};
    }
    if (
      ![
        "deleteThought",
        "like",
        "follow",
        "shortlist",
        "direct",
        "invite",
        "upload",
        "Interested",
        "Passed",
        "Offered",
        "Hired",
      ].includes(op)
    )
      return;
    field("id");
    if (op === "like" || op === "deleteThought") {
      const p = get("SELECT * FROM thoughts WHERE id=?", id);
      if (!p) fail("Post unavailable.");
      if (op === "deleteThought") {
        if (!u.admin && p.uid !== me)
          fail("Only the author can delete this.", 403);
        run(
          "DELETE FROM hearts WHERE pid IN (SELECT id FROM thoughts WHERE id=? OR parent=?)",
          id,
          id,
        );
        run("DELETE FROM thoughts WHERE id=? OR parent=?", id, id);
      } else {
        member(me, p.uid);
        if (!run("DELETE FROM hearts WHERE uid=? AND pid=?", me, id).changes)
          run("INSERT INTO hearts VALUES(?,?)", me, id);
      }
      return {};
    }
    if (["direct", "invite", "follow", "shortlist"].includes(op)) {
      const o = member(me, id);
      if (id === me) fail();
      if (op === "follow" || op === "shortlist") {
        if (
          op === "shortlist" &&
          (u.role !== "Company" || o.role !== "Student" || !o.hiring || o.demo)
        )
          fail("Candidate unavailable.");
        const table = op === "follow" ? "follows" : "shortlist";
        if (
          !run("DELETE FROM " + table + " WHERE uid=? AND target=?", me, id)
            .changes
        )
          run("INSERT INTO " + table + " VALUES(?,?)", me, id);
        return {};
      }
      if (op === "direct") {
        const existing = get(
          "SELECT id FROM swaps WHERE state='Direct' AND ((sender=? AND recipient=?) OR (sender=? AND recipient=?))",
          me,
          id,
          id,
          me,
        );
        if (existing) {
          run("INSERT OR IGNORE INTO receipts VALUES(?,?,0)",existing.id,me)
          return { tid: existing.id }
        }
        limit("direct:" + me, 12);
        return start(me, id, "Direct", "Private chat", "");
      }
      if (u.role !== "Company" || o.role !== "Student" || !o.hiring || o.demo)
        fail(
          "Hiring invitations require an available student and a company account.",
          403,
        );
      limit("invite:" + me, 10);
      return start(me, id, "Invited", field("title"), field("body", 1000));
    }
    const t = conversation(me, id);
    if (op === "upload") {
      if (["Declined", "Cancelled", "Passed"].includes(t.state))
        fail("Closed chat");
      limit("files:" + me, 10);
      const name = field("name", 120);
      if (
        !/^[\p{L}\p{N} _().-]+\.(pdf|txt|csv|png|jpe?g|webp|docx|pptx|xlsx)$/iu.test(
          name,
        )
      )
        fail("Use a supported file type and simple filename.");
      const bytes = Buffer.from(field("file", 7000000), "base64");
      if (!bytes.length || bytes.length > 5242880)
        fail("Choose a file up to 5 MB.");
      if (
        get(
          "SELECT coalesce(sum(length(bytes)),0) n FROM files WHERE uid=?",
          me,
        ).n +
          bytes.length >
        104857600
      )
        fail("100 MB account upload limit reached.");
      const mid = append(id, me, "");
      run(
        "INSERT INTO files VALUES(?,?,?,?,?,?)",
        randomUUID(),
        id,
        mid,
        me,
        name,
        bytes,
      );
      return {};
    }
    const allowed =
      t.sender === me
        ? t.state === "Interested"
          ? ["Offered"]
          : []
        : t.state === "Invited"
          ? ["Interested", "Passed"]
          : t.state === "Offered"
            ? ["Hired", "Passed"]
            : [];
    if (!allowed.includes(op)) fail("This hiring action is unavailable.", 403);
    const msg =
      op === "Offered"
        ? "Offer: " + field("body", 1000)
        : {
            Interested: "Interested in the role",
            Passed: "Opportunity declined",
            Hired: "Offer accepted",
          }[op];
    run("UPDATE swaps SET state=? WHERE id=?", op, id);
    append(id, me, msg);
    return {};
  }
  function download(req, res, me) {
    if (!me) fail("Sign in first.", 401);
    const id = req.url.split("/").at(-1);
    const f = get("SELECT tid,name FROM files WHERE id=?", id);
    if (!f) fail("Missing file", 404);
    conversation(me, f.tid);
    res.setHeader("Content-Type", "application/octet-stream");
    res.setHeader(
      "Content-Disposition",
      "attachment; filename*=UTF-8''" + encodeURIComponent(f.name),
    );
    res.end(get("SELECT bytes FROM files WHERE id=?", id).bytes);
  }
  function feed(me, by) {
    const thoughts = all(
      "SELECT t.*,count(h.uid) likes,coalesce(max(h.uid=?),0) liked FROM thoughts t LEFT JOIN hearts h ON h.pid=t.id GROUP BY t.id ORDER BY t.time DESC",
      me,
    ).filter((x) => by.has(x.uid));
    return {
      thoughts,
      following: all("SELECT target FROM follows WHERE uid=?", me)
        .map((x) => x.target)
        .filter((x) => by.has(x)),
      shortlist: all("SELECT target FROM shortlist WHERE uid=?", me)
        .map((x) => x.target)
        .filter((x) => by.has(x)),
    };
  }
  return { action, download, start, feed, demos };
}
