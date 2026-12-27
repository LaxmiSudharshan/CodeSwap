import React, { useState } from "react";
import {
  Heart,
  Paperclip,
  Send,
  ArrowLeft,
  MessageCircle,
  Download,
  Trophy,
  Search,
} from "lucide-react";

export function Avatar({ user }) {
  const i = Number(user.id.split("-")[1]);
  if (user.demo && i < 9)
    return (
      <div
        className="avatar"
        style={{
          backgroundImage: "url(/people.webp)",
          backgroundPosition:
            (i % 3) * 50 + "% " + Math.floor(i / 3) * 50 + "%",
        }}
      />
    );
  return <div className="avatar">{user.avatar}</div>;
}
function Name({ user, open }) {
  return (
    <button
      className="identity"
      onClick={() => open("Student profile", user.id)}
    >
      <Avatar user={user} />
      <span>
        {user.name}
        <small>
          {user.demo ? "Demo · " : user.role === "Company" ? "Company · " : ""}
          {user.college}
        </small>
      </span>
    </button>
  );
}
function Find({ value, onChange, label }) {
  return (
    <label className="find">
      <Search />
      <input
        type="search"
        aria-label={label}
        placeholder={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}
function Tabs({ items, value, change }) {
  return (
    <div className="filters">
      {items.map((x) => (
        <button
          key={x}
          className={value === x ? "active" : ""}
          onClick={() => change(x)}
        >
          {x}
        </button>
      ))}
    </div>
  );
}
export function SocialActions({ user, data, send, gate, open }) {
  const { me, following, shortlist } = data;
  if (user.id === me?.id) return null;
  const act = (op) => (me ? send(op, { id: user.id }) : gate("Create profile"));
  return (
    <div className="actions social">
      <button className="primary" onClick={() => act("direct")}>
        <MessageCircle />
        Message
      </button>
      <button onClick={() => act("follow")}>
        {following.includes(user.id) ? "Unfollow" : "+ Follow"}
      </button>
      {me?.role === "Company" &&
        user.hiring === 1 &&
        user.role === "Student" &&
        !user.demo && (
          <>
            <button onClick={() => act("shortlist")}>
              {shortlist.includes(user.id)
                ? "Remove from shortlist"
                : "Shortlist"}
            </button>
            <button onClick={() => open("Invite to interview", user.id)}>
              Invite
            </button>
          </>
        )}
    </div>
  );
}
export function Community({ data, send, open, gate, submit, busy }) {
  const { me, people, following, thoughts, admin } = data;
  const [mode, change] = useState("Latest"),
    [query, search] = useState(""),
    [reply, show] = useState(""),
    [count, more] = useState(15);
  const by = new Map(people.map((x) => [x.id, x]));
  const feed = thoughts.filter(
    (x) =>
      !x.parent &&
      (mode !== "Following" || following.includes(x.uid)) &&
      (by.get(x.uid).name + " " + x.body)
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  if (mode === "Popular") feed.sort((a, b) => b.likes - a.likes);
  function post(x) {
    const a = by.get(x.uid);
    return (
      <div key={x.id} className={x.parent ? "reply" : "panel thought"}>
        <Name user={a} open={open} />
        <small>{new Date(x.time).toLocaleString()}</small>
        <p>{x.body}</p>
        <div className="actions">
          <button
            aria-label={"Like post by " + a.name}
            onClick={() =>
              me ? send("like", { id: x.id }) : gate("Create profile")
            }
          >
            <Heart fill={x.liked ? "#fa7a80" : "none"} />
            {x.likes}
          </button>
          {!x.parent && (
            <button onClick={() => show(reply === x.id ? "" : x.id)}>
              <MessageCircle />
              Replies ({thoughts.filter((c) => c.parent === x.id).length})
            </button>
          )}
          {a.id !== me?.id && (
            <button
              onClick={() =>
                me ? send("follow", { id: a.id }) : gate("Create profile")
              }
            >
              {following.includes(a.id) ? "Unfollow" : "Follow"}
            </button>
          )}
          {(a.id === me?.id || admin) && (
            <button
              onClick={() =>
                confirm("Delete this contribution and its replies?") &&
                send("deleteThought", { id: x.id })
              }
            >
              Delete
            </button>
          )}
          {me && a.id !== me.id && (
            <button onClick={() => open("Report student", a.id)}>Report</button>
          )}
        </div>
        {reply === x.id && (
          <>
            {thoughts
              .filter((c) => c.parent === x.id)
              .reverse()
              .map(post)}
            {me ? (
              <form onSubmit={submit("thought", { parent: x.id })}>
                <textarea
                  required
                  name="body"
                  maxLength={1200}
                  placeholder="Write a public reply"
                />
                <button disabled={busy} className="primary">
                  Reply
                </button>
              </form>
            ) : (
              <button onClick={() => gate("Create profile")}>
                Join to reply
              </button>
            )}
          </>
        )}
      </div>
    );
  }
  return (
    <div className="narrow">
      <h2>Community</h2>
      {me ? (
        <form className="panel" onSubmit={submit("thought")}>
          <strong>Share what you’re learning</strong>
          <textarea
            name="body"
            maxLength={1200}
            required
            placeholder="Ask a question, share a tip or describe your latest project…"
          />
          <div className="bar">
            <small>Public on your profile</small>
            <button className="primary" disabled={busy}>
              Publish
            </button>
          </div>
        </form>
      ) : (
        <button className="primary" onClick={() => gate("Create profile")}>
          Join the conversation
        </button>
      )}
      <Find value={query} onChange={search} label="Search posts or authors" />
      <Tabs
        items={["Latest", "Popular", "Following"]}
        value={mode}
        change={change}
      />
      {feed.slice(0, count).map(post)}
      {!feed.length && (
        <p>No posts here yet. Follow students to see their updates.</p>
      )}
      {feed.length > count && (
        <button onClick={() => more(count + 15)}>Load more posts</button>
      )}
    </div>
  );
}
export function Board({ data, open }) {
  const { people, posts, me, following } = data;
  const [period, setPeriod] = useState("All time"),
    [mode, change] = useState(
      people.some((a) => !a.demo && a.swaps) ? "Live" : "Demo",
    ),
    [metric, sort] = useState("Swaps"),
    [q, search] = useState(""),
    [skill, filter] = useState("All categories");
  const periodKey = {
    "7 days": "week",
    "30 days": "month",
    "All time": "swaps",
  }[period];
  const value = (a) =>
    metric === "Swaps"
      ? a[periodKey]
      : metric === "Points"
        ? a.points
        : a.followers;
  const ranked = people
    .filter(
      (a) =>
        a.role === "Student" &&
        !!a.demo === (mode === "Demo") &&
        (mode !== "Following" || following.includes(a.id) || me?.id === a.id) &&
        (skill === "All categories" ||
          posts.some((p) => p.uid === a.id && p.category === skill)),
    )
    .sort(
      (a, b) =>
        value(b) - value(a) ||
        b.swaps - a.swaps ||
        a.name.localeCompare(b.name),
    );
  const top = ranked.slice(0, 3),
    index = ranked.findIndex((a) => a.id === me?.id);
  const results = ranked.filter((a) =>
    [
      a.name,
      a.college,
      ...posts.filter((p) => p.uid === a.id).map((p) => p.teach),
    ]
      .join(" ")
      .toLowerCase()
      .includes(q.toLowerCase()),
  );
  return (
    <>
      <div className="bar resultbar">
        <h2>Leaderboard</h2>
        <Trophy />
      </div>
      <Tabs
        items={[
          "Live",
          "Following",
          ...(people.some((a) => a.demo) ? ["Demo"] : []),
        ]}
        value={mode}
        change={change}
      />
      <div className="panel rankings">
        <div className="bar controls">
          <Tabs
            items={["Swaps", "Points", "Followers"]}
            value={metric}
            change={sort}
          />
          {metric === "Swaps" && (
            <Tabs
              items={["7 days", "30 days", "All time"]}
              value={period}
              change={setPeriod}
            />
          )}
        </div>
        <small>
          {mode === "Demo"
            ? "Practice board · fictional swap totals, ratings and points. Demo students never enter the live competition."
            : metric === "Swaps"
              ? "Only swaps confirmed by both students count."
              : metric === "Points"
                ? "50 points per swap · 25 per qualified referral"
                : "Ranked by total followers."}
        </small>
        {top.length > 0 && (
          <div className="podium">
            {[1, 0, 2].map((i) => {
              const a = top[i];
              return (
                a && (
                  <button
                    key={a.id}
                    className={"place p" + i}
                    onClick={() => open("Student profile", a.id)}
                  >
                    <span>{["🥇", "🥈", "🥉"][i]}</span>
                    <Avatar user={a} />
                    {a.name}
                    <strong>
                      {value(a)} {metric.toLowerCase()}
                    </strong>
                  </button>
                )
              );
            })}
          </div>
        )}
        {index >= 0 && (
          <p>
            Your rank is #{index + 1}.{" "}
            {index
              ? "Gain " +
                (value(ranked[index - 1]) - value(me) + 1) +
                " more to overtake " +
                ranked[index - 1].name +
                "."
              : "You’re in first place."}
          </p>
        )}
      </div>
      <div className="bar controls">
        <Find
          value={q}
          onChange={search}
          label="Find a student, campus or skill"
        />
        <select
          aria-label="Filter by category"
          value={skill}
          onChange={(e) => filter(e.target.value)}
        >
          {["All categories", ...new Set(posts.map((p) => p.category))].map(
            (x) => (
              <option key={x}>{x}</option>
            ),
          )}
        </select>
      </div>
      {results.map((a) => (
        <button
          className={"row rank " + (a.id === me?.id ? "you" : "")}
          key={a.id}
          onClick={() => open("Student profile", a.id)}
        >
          <b>#{ranked.indexOf(a) + 1}</b>
          <Avatar user={a} />
          <span>
            {a.name}
            <small>
              {posts.find((p) => p.uid === a.id)?.teach || a.college}
            </small>
          </span>
          <progress max={value(top[0]) || 1} value={value(a)} />
          <b>
            {value(a)} {metric.toLowerCase()}
          </b>
        </button>
      ))}
      {!results.length && (
        <p>
          No matching students yet. Complete a swap to compete on the live
          board.
        </p>
      )}
    </>
  );
}
export function Talent(props) {
  const { data, open, gate } = props,
    { people, me, shortlist, posts, thoughts } = data;
  const [q, search] = useState(""),
    [mode, change] = useState("Open to work");
  const list = people.filter(
    (a) =>
      !a.demo &&
      a.role === "Student" &&
      a.hiring &&
      (mode !== "Shortlist" || shortlist.includes(a.id)) &&
      [
        a.name,
        a.college,
        a.about,
        ...posts.filter((p) => p.uid === a.id).map((p) => p.teach),
      ]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase()),
  );
  return (
    <>
      <h2>Find talent</h2>
      <p>
        Discover students who are open to work. Explore their projects and
        community contributions before reaching out.
      </p>
      {me?.role === "Company" ? (
        <Tabs
          items={["Open to work", "Shortlist"]}
          value={mode}
          change={change}
        />
      ) : (
        <button
          className="primary"
          onClick={() => (me ? open("Edit profile") : gate("Create profile"))}
        >
          {me ? "Update hiring preferences" : "Join as a student or company"}
        </button>
      )}
      <Find
        value={q}
        onChange={search}
        label="Search skills, college or name"
      />
      <div className="grid">
        {list.map((a) => (
          <div className="panel" key={a.id}>
            <Name user={a} open={open} />
            <p>{a.about}</p>
            <small>
              {a.swaps} swaps · {a.points} pts ·{" "}
              {thoughts.filter((x) => x.uid === a.id).length} contributions
            </small>
            <p>
              {posts
                .filter((p) => p.uid === a.id)
                .map((p) => p.teach)
                .join(" · ")}
            </p>
            <SocialActions {...props} user={a} />
          </div>
        ))}
      </div>
      {!list.length && (
        <p>
          {mode === "Shortlist"
            ? "Shortlist students from their profiles."
            : "No matching candidates yet. Students can opt in from Edit profile. Demo profiles are excluded."}
        </p>
      )}
    </>
  );
}
export function Inbox({
  data,
  open,
  send,
  submit,
  gate,
  active,
  setActive,
  unread,
  busy,
  chat,
  err,
  safety,
}) {
  const [q, search] = useState(""),
    [mode, change] = useState("All");
  const threads = data.threads,
    t = threads.find((a) => a.id === active);
  const list = threads.filter(
    (a) =>
      (mode === "All" ||
        (mode === "Unread" && unread(a)) ||
        (mode === "Swaps" && a.listing) ||
        (mode === "Hiring" && !a.listing && a.state !== "Direct")) &&
      (a.other.name + " " + a.topic).toLowerCase().includes(q.toLowerCase()),
  );
  function attach(e) {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    if (!file.size || file.size > 5242880)
      return err("Choose a nonempty file up to 5 MB.");
    if (!confirm("Send " + file.name + " to " + t.other.name + "?")) return;
    const reader = new FileReader();
    reader.onload = () =>
      send("upload", {
        id: t.id,
        name: file.name,
        file: reader.result.split(",")[1],
      });
    reader.onerror = () => err("Could not read this file.");
    reader.readAsDataURL(file);
  }
  if (!data.me)
    return (
      <div className="empty">
        <h2>Private messages</h2>
        <button className="primary" onClick={() => gate("Create profile")}>
          Sign in or join
        </button>
      </div>
    );
  return (
    <>
      <h2>Messages</h2>
      <div className={"inbox " + (t ? "chosen" : "")}>
        <aside>
          <Find label="Search chats" value={q} onChange={search} />
          <Tabs
            items={["All", "Unread", "Swaps", "Hiring"]}
            value={mode}
            change={change}
          />
          {list.map((a) => (
            <button
              className={"conversation " + (a.id === active ? "selected" : "")}
              key={a.id}
              onClick={() => setActive(a.id)}
            >
              <Avatar user={a.other} />
              <span>
                {a.other.name}
                <small>
                  {a.topic} · {a.state}
                </small>
                <small>
                  {a.chat.at(-1)?.name ||
                    a.chat.at(-1)?.body ||
                    "Start chatting"}
                </small>
              </span>
              {unread(a) && <i />}
            </button>
          ))}
          {!list.length && <p>No chats here yet.</p>}
          <button onClick={() => open("New message")}>+ New message</button>
        </aside>
        {!t ? (
          <div className="empty">
            <MessageCircle />
            Choose a conversation or start a new one.
            <button className="primary" onClick={() => open("New message")}>
              New message
            </button>
          </div>
        ) : (
          <section className="thread" key={active}>
            <div className="bar">
              <button aria-label="Back to chats" onClick={() => setActive("")}>
                <ArrowLeft />
              </button>
              <Name user={t.other} open={open} />
              <button onClick={() => open("Chat options", t.other.id)}>
                •••
              </button>
            </div>
            <small>
              {t.topic} · {t.state}
              {t.other.demo ? " · Practice only. No live recipient." : ""}
            </small>
            <div ref={chat} className="chat">
              {t.chat.map((m) => (
                <div key={m.mid} className={"bubble " + (m.mine ? "own" : "")}>
                  {m.file ? (
                    <a href={"/files/" + m.file} download>
                      <Download />
                      {m.name} ({Math.ceil(m.size / 1024)} KB)
                    </a>
                  ) : (
                    m.body
                  )}
                  <small>
                    {new Date(m.time).toLocaleString()}
                    {m.mine &&
                      !t.other.demo &&
                      (t.seenByPartner >= m.mid ? " · ✓✓ Read" : " · ✓ Sent")}
                  </small>
                </div>
              ))}
            </div>
            <div className="actions">
              {t.state === "Pending" &&
                (t.out ? (
                  <button onClick={() => send("Cancelled", { id: t.id })}>
                    Cancel swap
                  </button>
                ) : (
                  <>
                    <button onClick={() => send("Accepted", { id: t.id })}>
                      Accept swap
                    </button>
                    <button onClick={() => send("Declined", { id: t.id })}>
                      Decline
                    </button>
                  </>
                ))}
              {t.state === "Accepted" &&
                (t.confirmed ? (
                  "Waiting for partner confirmation"
                ) : (
                  <button
                    onClick={() =>
                      confirm("Did you complete the exchange?") &&
                      send("complete", { id: t.id })
                    }
                  >
                    {t.partnerDone ? "Confirm completion" : "Mark complete"}
                  </button>
                ))}
              {t.state === "Completed" &&
                (t.rated ? (
                  "Your rating: " + t.rated + "/5"
                ) : (
                  <>
                    Rate partner{" "}
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        onClick={() => send("rate", { id: t.id, stars: n })}
                      >
                        {n}★
                      </button>
                    ))}
                  </>
                ))}
              {!t.out && ["Invited", "Offered"].includes(t.state) && (
                <>
                  <button
                    onClick={() => {
                      const offer = t.state === "Offered";
                      if (
                        !offer ||
                        confirm(
                          "Mark this offer as accepted and notify the company?",
                        )
                      )
                        send(offer ? "Hired" : "Interested", { id: t.id });
                    }}
                  >
                    {t.state === "Invited" ? "I’m interested" : "Accept offer"}
                  </button>
                  <button onClick={() => send("Passed", { id: t.id })}>
                    Decline
                  </button>
                </>
              )}
              {t.out && t.state === "Interested" && (
                <button onClick={() => open("Send offer", t.id)}>
                  Send offer
                </button>
              )}
            </div>
            {!["Cancelled", "Declined", "Passed"].includes(t.state) && (
              <>
                <form
                  className="composer"
                  onSubmit={submit("message", { id: t.id })}
                >
                  <label title="Attach a file">
                    <Paperclip />
                    <input
                      aria-label="Attach a file"
                      type="file"
                      disabled={busy}
                      accept=".pdf,.txt,.csv,.png,.jpg,.jpeg,.webp,.docx,.xlsx,.pptx"
                      onChange={attach}
                    />
                  </label>
                  <input
                    required
                    name="body"
                    aria-label="Message"
                    placeholder="Write a message…"
                    maxLength={2000}
                  />
                  <button className="primary" aria-label="Send" disabled={busy}>
                    <Send />
                  </button>
                </form>
                <small>
                  Paperclip to attach · 5 MB max · images, PDF, Office, CSV or
                  TXT
                </small>
              </>
            )}
          </section>
        )}
      </div>
    </>
  );
}
export function Contacts({ data, send }) {
  const [q, search] = useState("");
  const list = data.people.filter(
    (a) =>
      a.id !== data.me.id &&
      (
        a.name +
        " " +
        data.posts
          .filter((p) => p.uid === a.id)
          .map((p) => p.teach)
          .join(" ")
      )
        .toLowerCase()
        .includes(q.toLowerCase()),
  );
  return (
    <>
      <Find label="Search people or skills" value={q} onChange={search} />
      {list.map((a) => (
        <button
          key={a.id}
          className="conversation"
          onClick={() => send("direct", { id: a.id })}
        >
          <Avatar user={a} />
          <span>
            {a.name}
            <small>
              {a.demo ? "Demo · " : ""}
              {data.posts.find((p) => p.uid === a.id)?.teach || a.college}
            </small>
          </span>
        </button>
      ))}
      {!list.length && <p>No matches.</p>}
    </>
  );
}
