import {
  Community,
  Inbox,
  Contacts,
  Board,
  Talent,
  SocialActions,
  Avatar,
} from "./Social";
import { Users, Briefcase } from "lucide-react";

import React, { useRef } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";
import "./social.css";
import {
  Moon,
  Sun,
  Trophy,
  UserRound,
  Heart,
  Layers,
  Star,
  MessageCircle,
  Gift,
} from "lucide-react";
import { useState, useEffect } from "react";
import {
  ArrowLeftRight,
  Bookmark,
  Search,
  Plus,
  CodeXml,
  Palette,
  ChartNoAxesCombined,
  Languages,
  Music,
  Grid2X2,
  ArrowRight,
  X,
  RefreshCw,
  Ellipsis,
  Compass,
} from "lucide-react";
const cats = [
  "All skills",
  "Programming",
  "Design",
  "Data Science",
  "Languages",
  "Music",
  "Other",
];
const icons = [
  Grid2X2,
  CodeXml,
  Palette,
  ChartNoAxesCombined,
  Languages,
  Music,
  Ellipsis,
];
export default function Page() {
  const [data, set] = useState({
      people: [],
      posts: [],
      threads: [],
      saved: [],
      blocked: [],
      following: [],
      shortlist: [],
      thoughts: [],
    }),
    [tab, go] = useState("Explore"),
    [cat, filter] = useState(0),
    [q, query] = useState(""),
    [modal, show] = useState(""),
    [id, select] = useState(""),
    [error, err] = useState(""),
    [busy, wait] = useState(false),
    [offline, failed] = useState(false),
    [dark, theme] = useState(localStorage.theme === "dark"),
    [deck, swipe] = useState(false),
    [skip, pass] = useState([]),
    [lvl, level] = useState("All levels"),
    [copied, copy] = useState(false),
    [match, mutual] = useState(false),
    [seen, read] = useState(JSON.parse(localStorage.read || "{}"));
  const [loaded, ready] = useState(false);
  const [active, setActive] = useState(""),
    [realOnly, live] = useState(false),
    intent = useRef(null);
  const touch = useRef(),
    chat = useRef(),
    generation = useRef(0);
  const { me, signed, posts, threads, people, saved } = data,
    mine = tab === "My swaps",
    explore = tab === "Explore";
  async function refresh() {
    const gen = ++generation.current;
    try {
      let r = await fetch("/api");
      if (!r.ok) throw Error();
      const v = await r.json();
      if (gen === generation.current) {
        set(v);
        ready(true);
        failed(false);
      }
    } catch {
      failed(true);
    }
  }
  useEffect(() => {
    refresh();
    let timer = setInterval(
      () => {
        if (!document.hidden) refresh();
      },
      tab === "Messages" ? 2500 : 12000,
    );
    return () => clearInterval(timer);
  }, [tab]);
  useEffect(() => {
    document.body.classList.toggle("dark", dark);
    localStorage.theme = dark ? "dark" : "light";
  }, [dark]);
  const all = posts,
    p = all.find((a) => a.id === id),
    t = threads.find((a) => a.id === active),
    person = people.find((a) => a.id === id),
    myPosts = posts.filter((x) => x.mine);
  useEffect(() => {
    if (!t || tab !== "Messages" || modal) return;
    if (chat.current) chat.current.scrollTop = chat.current.scrollHeight;
    const latest = t.chat.at(-1);
    if (latest && !latest.mine && latest.mid > t.readThrough && !t.other.demo) {
      fetch("/api", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "seen", id: t.id, mid: latest.mid }),
      }).catch(() => {});
    }
    read((s) => {
      const v = { ...s, [t.id]: t.updated };
      localStorage.read = JSON.stringify(v);
      return v;
    });
  }, [tab, modal, t?.id, t?.updated]);
  const unread = (a) =>
    a.updated > Number(seen[a.id] || 0) &&
    ((!!a.chat.length &&
      !a.chat.at(-1)?.mine &&
      a.chat.at(-1).mid > a.readThrough) ||
      (a.state === "Accepted" && a.out && a.chat.length === 1));
  function open(m = "", k = "") {
    if (m === "Messages") {
      setActive(k);
      go("Messages");
      window.scrollTo(0, 0);
      m = "";
      k = "";
    }
    if (!m) intent.current = null;
    show(m);
    select(k);
    err("");
    copy(false);
  }
  function navigate(n) {
    go(n);
    live(false);
    setActive("");
    query("");
    filter(0);
    pass([]);
    level("All levels");
    mutual(false);
    swipe(false);
    open();
    window.scrollTo(0, 0);
    refresh();
  }
  function gate(m, k) {
    if (!me && m !== "Create profile") intent.current = [m, k];
    open(!signed ? "Join CodeSwap" : !me ? "Create profile" : m, k);
  }
  async function send(action, extra = {}, form) {
    if (busy) return;
    wait(true);
    err("");
    try {
      const r = await fetch("/api", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          id,
          ...(form ? Object.fromEntries(new FormData(form)) : {}),
          ...extra,
        }),
      });
      const v = await r.json();
      if (!r.ok) throw Error(v.error);
      await refresh();
      if (["request", "direct", "invite"].includes(action))
        open("Messages", v.tid);
      else if (action === "Offered") open();
      else if (action === "thought") form.reset();
      else if (action === "recoveryCode") open("Recovery code", v.code);
      else if (action === "message") form.reset();
      else if (["login", "register", "recover"].includes(action)) {
        const fresh = await (await fetch("/api")).json();
        set(fresh);
        if (!fresh.me) open("Create profile");
        else if (intent.current) {
          const next = intent.current;
          intent.current = null;
          open(...next);
        } else open();
      } else if (action === "report") open("Report received");
      else if (action === "profile" && intent.current) {
        const next = intent.current;
        intent.current = null;
        open(...next);
      } else if (action === "profile") navigate("Profile");
      else if (action === "logout") navigate("Explore");
      else if (["post", "remove", "block"].includes(action))
        navigate("My swaps");
      else if (["Declined", "Cancelled"].includes(action)) open();
    } catch (e) {
      err(e.message || "Try again.");
    } finally {
      wait(false);
    }
  }
  function submit(action, extra = {}) {
    return (e) => {
      e.preventDefault();
      send(action, extra, e.currentTarget);
    };
  }
  function toggle(k) {
    if (!me) return gate("Create profile");

    send(saved.includes(k) ? "unsave" : "save", { id: k });
  }
  const shared = { data, send, gate, open, submit, busy };
  const norm = (s) => s.toLowerCase().trim();
  const matches = (a) =>
    !a.mine &&
    myPosts.some(
      (b) => norm(b.learn) === norm(a.teach) && norm(b.teach) === norm(a.learn),
    );
  const list = all
    .filter(
      (a) =>
        (mine
          ? a.mine
          : tab === "Saved"
            ? saved.includes(a.id)
            : !deck || !a.mine) &&
        (!realOnly || !a.demo) &&
        (!cat || a.category === cats[cat]) &&
        (lvl === "All levels" || lvl === a.level) &&
        (!match || matches(a)) &&
        [a.teach, a.name, a.college, a.category]
          .join(" ")
          .toLowerCase()
          .includes(norm(q)) &&
        (!deck || !skip.includes(a.id)),
    )
    .sort(
      (a, b) =>
        a.demo - b.demo ||
        Number(matches(b)) - Number(matches(a)) ||
        (a.demo
          ? Number(a.uid.split("-")[1]) - Number(b.uid.split("-")[1])
          : b.swaps - a.swaps),
    );
  const levels = ["Beginner", "Intermediate", "Advanced", "Expert"];
  const badge = (a) =>
    a.points >= 500
      ? "🏆 Campus champion"
      : a.points >= 200
        ? "🌟 Skill mentor"
        : a.points >= 50
          ? "🔥 Rising star"
          : "🌱 Newcomer";
  const invite = location.origin + "/?ref=" + me?.id;
  const ref = new URLSearchParams(location.search).get("ref");
  function field(
    title,
    name,
    placeholder = "",
    long = false,
    value = "",
    type = "text",
  ) {
    return (
      <label>
        {title}
        {long ? (
          <textarea
            required
            name={name}
            maxLength={name === "body" || name === "reason" ? 500 : 280}
            placeholder={placeholder}
            defaultValue={value}
          />
        ) : (
          <input
            required
            name={name}
            type={type}
            minLength={type === "password" ? 10 : 1}
            maxLength={type === "password" ? 128 : type === "email" ? 254 : 60}
            placeholder={placeholder}
            defaultValue={value}
          />
        )}
      </label>
    );
  }
  function options(title, name, items, value) {
    return (
      <label>
        {title}
        <select name={name} defaultValue={value}>
          {items.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </label>
    );
  }
  const primary = (label) => (
    <button className="primary" disabled={busy}>
      {label}
    </button>
  );
  const safety = (a) => (
    <div className="actions">
      <button onClick={() => open("Report student", a)}>Report</button>
      <button onClick={() => open("Block student?", a)}>Block</button>
    </div>
  );
  function profile(a) {
    return (
      <>
        <div className="person">
          <Avatar user={a} />
          <div>
            <strong>{a.name}</strong>
            <small>{a.college}</small>
          </div>
        </div>
        <small>
          {a.demo
            ? "Demo profile · simulated stats and practice chat"
            : a.role === "Company"
              ? "Company · self-declared"
              : a.hiring
                ? "Student · open to work"
                : "Student"}{" "}
          · {a.followers} followers
        </small>
        <SocialActions {...shared} user={a} />
        <p>{a.about}</p>
        <small>Available · {a.availability}</small>
        <div className="stats">
          <b>{a.swaps} swaps</b>
          <b>{a.points} pts</b>
          <b>
            {a.rating
              ? "★ " + a.rating + " (" + a.reviews + ")"
              : "No ratings yet"}
          </b>
        </div>
        <b>{badge(a)}</b>
        {posts
          .filter((x) => x.uid === a.id)
          .map((x) => (
            <button
              className="row"
              key={x.id}
              onClick={() => open("Swap details", x.id)}
            >
              Swap · {x.teach} ↔ {x.learn}
              <ArrowRight />
            </button>
          ))}
        <h3>Community contributions</h3>
        {data.thoughts
          .filter((x) => x.uid === a.id)
          .map((x) => (
            <div className="reply" key={x.id}>
              <small>
                {x.parent ? "Reply" : "Post"} · {x.likes} likes
              </small>
              <p>{x.body}</p>
            </div>
          ))}
        {!data.thoughts.some((x) => x.uid === a.id) && (
          <small>No contributions yet.</small>
        )}
        {a.id !== me?.id && me && safety(a.id)}
      </>
    );
  }
  function connect(a) {
    if (a.mine)
      return (
        <button onClick={() => open("Remove listing?", a.id)}>
          Remove listing
        </button>
      );
    const existing = threads.find(
      (r) =>
        r.listing === a.id &&
        r.out &&
        ["Accepted", "Pending", "Practice"].includes(r.state),
    );
    if (existing)
      return (
        <button
          className="primary"
          onClick={() => open("Messages", existing.id)}
        >
          Open conversation
        </button>
      );
    if (!me)
      return (
        <button className="primary" onClick={() => gate("Swap details", a.id)}>
          Join to message
        </button>
      );
    return (
      <form onSubmit={submit("request")}>
        {field(
          "Introduce yourself",
          "body",
          "Describe your offer and suggest a time.",
          true,
          "Hi " +
            a.name +
            "! I’d like to learn " +
            a.teach +
            ". I can help you with " +
            a.learn +
            ". When are you free?",
        )}
        {primary(a.demo ? "Open practice swap" : "Swap & open chat")}
        <small>
          {a.demo
            ? "Practice only. No human recipient or live points."
            : "Chat starts immediately. Both students confirm a completed swap."}
        </small>
      </form>
    );
  }
  return (
    <>
      <header>
        <div className="wrap bar">
          <button className="logo" onClick={() => navigate("Explore")}>
            <img alt="" width="39" src="/favicon.svg" />
            CodeSwap
          </button>
          <nav>
            {["Explore", "Messages", "Community", "Leaderboard", "Talent"].map(
              (x, i) => {
                let Icon = [Compass, MessageCircle, Users, Trophy, Briefcase][
                  i
                ];
                return (
                  <button
                    key={x}
                    className={tab === x ? "on" : ""}
                    onClick={() => navigate(x)}
                  >
                    <Icon />
                    {x}
                    {i === 1 && threads.some(unread) && <i />}
                  </button>
                );
              },
            )}
          </nav>
          <div className="tools">
            <button aria-label="Saved swaps" onClick={() => navigate("Saved")}>
              <Bookmark />
            </button>
            <button aria-label="Toggle dark mode" onClick={() => theme(!dark)}>
              {dark ? <Sun /> : <Moon />}
            </button>
            <button className="primary" onClick={() => gate("Post a swap")}>
              <Plus />
              Post a swap
            </button>
            <button
              title={signed ? "Profile & rewards" : "Sign in"}
              className="account"
              aria-label="Profile and rewards"
              onClick={() => (signed ? navigate("Profile") : open("Sign in"))}
            >
              {me?.avatar || <UserRound />}
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        {tab === "Explore" && (
          <section className="hero">
            <div>
              <h1>
                Swap skills.
                <br />
                Grow{" "}
                <span>
                  together.
                  <svg viewBox="0 0 300 18">
                    <path
                      d="M4 14Q128 -4 295 10"
                      stroke="#46cf89"
                      strokeWidth="7"
                      strokeLinecap="round"
                      fill="none"
                    />
                  </svg>
                </span>
              </h1>
              <p>
                Teach what you know. Learn what you want.
                <br />
                Connect with students and swap skills for free.
              </p>
              <form
                className="search"
                onSubmit={(e) => {
                  e.preventDefault();
                  document
                    .getElementById("results")
                    ?.scrollIntoView({ behavior: "smooth" });
                }}
              >
                <Search />
                <input
                  type="search"
                  aria-label="Search skills"
                  placeholder="What do you want to learn?"
                  value={q}
                  onChange={(e) => query(e.target.value)}
                />
                <button>Search</button>
              </form>
            </div>
            <img
              src="/hero.webp"
              alt="Two students exchanging skills at their laptops"
            />
          </section>
        )}
        {offline && (
          <button onClick={refresh}>
            Live swaps unavailable. Retry <RefreshCw />
          </button>
        )}
        {!modal && error && <p role="alert">{error}</p>}
        {tab === "Leaderboard" && <Board {...shared} />}
        {tab === "Community" && <Community {...shared} />}
        {tab === "Talent" && <Talent {...shared} />}
        {tab === "Messages" && (
          <Inbox
            {...shared}
            active={active}
            setActive={setActive}
            unread={unread}
            chat={chat}
            err={err}
            safety={safety}
          />
        )}
        {tab === "Profile" && (
          <>
            <div className="bar">
              <h2>Profile</h2>
              <div className="actions">
                <button onClick={() => open("Account recovery")}>
                  Recovery
                </button>
                <button onClick={() => send("logout")}>Sign out</button>
              </div>
            </div>
            {me ? (
              <div className="columns">
                <div className="panel">
                  <div className="actions">
                    <button onClick={() => navigate("My swaps")}>
                      My listings
                    </button>
                    <button onClick={() => navigate("Saved")}>Saved</button>
                    <button onClick={() => open("Following")}>
                      Following ({data.following.length})
                    </button>
                  </div>
                  {profile(me)}
                  <div className="actions">
                    <button onClick={() => open("Edit profile")}>
                      Edit profile
                    </button>
                    <button onClick={() => open("Post a swap")}>
                      + Post a swap
                    </button>
                  </div>
                </div>
                <div className="panel">
                  <strong>Rewards · {me.points} points</strong>
                  <p>
                    Earn 50 points for every confirmed swap. Unlock a public
                    badge as you learn.
                  </p>
                  {[
                    [50, "🔥 Rising star"],
                    [200, "🌟 Skill mentor"],
                    [500, "🏆 Campus champion"],
                  ].map(([n, label]) => (
                    <div className="bar milestone" key={n}>
                      {label}
                      <b>{me.points >= n ? "Unlocked" : n + " pts"}</b>
                    </div>
                  ))}
                  <h3>Invite friends · {me.invites * 25} pts earned</h3>
                  <p>
                    Earn 25 points when a friend registers through your link and
                    completes their first swap. Points have no cash value.
                  </p>
                  <input
                    readOnly
                    aria-label="Referral link"
                    onFocus={(e) => e.target.select()}
                    value={invite}
                  />
                  <button
                    className="primary"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(invite);
                        copy(true);
                      } catch {
                        err("Select and copy the link above.");
                      }
                    }}
                  >
                    {copied ? "Copied!" : "Copy invite link"}
                  </button>
                </div>
              </div>
            ) : (
              <button
                className="primary"
                onClick={() => gate("Create profile")}
              >
                Create profile
              </button>
            )}
            {data.blocked.map((a) => (
              <button
                className="row"
                key={a.id}
                onClick={() => send("unblock", { id: a.id })}
              >
                Unblock {a.name}
              </button>
            ))}
            {data.admin && (
              <>
                <h2>Reported accounts</h2>
                {!data.reports.length && <p>No open reports.</p>}
                {data.reports.map((r) => (
                  <div className="panel" key={r.id}>
                    {r.name} · {r.reason}
                    <div className="actions">
                      <button onClick={() => send("resolve", { id: r.id })}>
                        Dismiss
                      </button>
                      <button
                        onClick={() => {
                          if (confirm("Suspend " + r.name + "?"))
                            send("suspend", { id: r.id });
                        }}
                      >
                        Suspend
                      </button>
                    </div>
                  </div>
                ))}
              </>
            )}
          </>
        )}
        {(explore || mine || tab === "Saved") && (
          <>
            <div className="bar resultbar">
              <h2 id="results">
                {mine
                  ? "My listings"
                  : explore
                    ? "Explore swaps"
                    : "Saved swaps"}
              </h2>
              {explore && (
                <button
                  className="switch"
                  onClick={() => {
                    swipe(!deck);
                    pass([]);
                  }}
                >
                  {deck ? <Grid2X2 /> : <Layers />}
                  {deck ? "Grid view" : "Swipe mode"}
                </button>
              )}
            </div>
            {!mine && (
              <>
                <div className="filters">
                  {cats.map((c, i) => {
                    let Icon = icons[i];
                    return (
                      <button
                        key={c}
                        className={cat === i ? "active" : ""}
                        onClick={() => filter(i)}
                      >
                        <Icon />
                        {c}
                      </button>
                    );
                  })}
                  <select
                    aria-label="Teaching level"
                    value={lvl}
                    onChange={(e) => level(e.target.value)}
                  >
                    {["All levels", ...levels].map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                  {explore && (
                    <button
                      className={realOnly ? "active" : ""}
                      onClick={() => live(!realOnly)}
                    >
                      Live only
                    </button>
                  )}
                  {myPosts.length > 0 && (
                    <button
                      className={match ? "active" : ""}
                      onClick={() => mutual(!match)}
                    >
                      <Heart />
                      Mutual matches
                    </button>
                  )}
                </div>
              </>
            )}
            {deck && (
              <p className="hint">
                Swipe left to skip or right to introduce yourself.
              </p>
            )}
            <div className={deck ? "deck" : "grid"}>
              {(deck ? list.slice(0, 1) : list).map((a) => {
                let n = cats.indexOf(a.category),
                  Icon = icons[n] || Ellipsis;
                return (
                  <article
                    key={a.id}
                    onClick={() => open("Swap details", a.id)}
                    onTouchStart={(e) => (touch.current = e.touches[0])}
                    onTouchEnd={(e) => {
                      if (!deck || !touch.current) return;
                      let x =
                          e.changedTouches[0].clientX - touch.current.clientX,
                        y = e.changedTouches[0].clientY - touch.current.clientY;
                      if (Math.abs(x) > 65 && Math.abs(x) > Math.abs(y))
                        x < 0
                          ? pass([...skip, a.id])
                          : open("Swap details", a.id);
                    }}
                  >
                    <div className="person">
                      <button
                        className="identity"
                        onClick={(e) => {
                          e.stopPropagation();
                          open("Student profile", a.uid);
                        }}
                      >
                        <Avatar user={{ ...a, id: a.uid }} />
                        <span>
                          <strong>{a.name}</strong>
                          <small>
                            {a.demo ? "Demo · " : ""}
                            {a.college}
                          </small>
                        </span>
                      </button>
                      <button
                        aria-label={
                          saved.includes(a.id) ? "Unsave swap" : "Save swap"
                        }
                        onClick={(e) => {
                          e.stopPropagation();
                          toggle(a.id);
                        }}
                      >
                        <Bookmark
                          fill={saved.includes(a.id) ? "currentColor" : "none"}
                        />
                      </button>
                    </div>
                    <div className="pair">
                      <div>
                        <small>Can teach</small>
                        <b className={"tag c" + n}>
                          <Icon />
                          {a.teach}
                        </b>
                      </div>
                      <ArrowLeftRight />
                      <div>
                        <small>Wants to learn</small>
                        <b className="tag">{a.learn}</b>
                      </div>
                    </div>
                    <small>
                      {matches(a) ? "💚 Mutual match · " : ""}
                      {a.level}
                      {a.uid ? " · " + a.swaps + " swaps" : ""}
                      {a.rating ? " · ★ " + a.rating : ""}
                    </small>
                    {deck ? (
                      <>
                        <p>{a.bio}</p>
                        <div className="bar">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              pass([...skip, a.id]);
                            }}
                          >
                            <X />
                            Skip
                          </button>
                          <button className="primary">
                            <Heart />
                            Interested
                          </button>
                        </div>
                      </>
                    ) : (
                      <div className="bar cardactions">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            open("Student profile", a.uid);
                          }}
                        >
                          View profile
                        </button>
                        {!a.mine && (
                          <button
                            aria-label={"Message " + a.name}
                            onClick={(e) => {
                              e.stopPropagation();
                              me
                                ? send("direct", { id: a.uid })
                                : gate("Student profile", a.uid);
                            }}
                          >
                            <MessageCircle />
                          </button>
                        )}
                        <button className="primary">
                          <ArrowLeftRight />
                          {a.mine ? "Manage" : "Swap"}
                        </button>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
            {!loaded ? (
              <p>Loading swaps…</p>
            ) : (
              !list.length && (
                <div className="empty">
                  {deck && skip.length
                    ? "You’ve reached the end of your deck."
                    : mine
                      ? "No listings yet."
                      : tab === "Saved"
                        ? "Bookmark a live swap to save it here."
                        : "No matching swaps."}
                  <button
                    className="primary"
                    onClick={() =>
                      mine ? gate("Post a swap") : navigate("Explore")
                    }
                  >
                    {mine ? "Post a swap" : "Explore all swaps"}
                  </button>
                </div>
              )
            )}
          </>
        )}
        <footer>
          <button onClick={() => open("Community guide")}>
            How it works & safety
          </button>
          <button
            onClick={() =>
              signed ? navigate("Profile") : open("Join CodeSwap")
            }
          >
            {signed ? "Profile & rewards" : "Create account"}
          </button>
        </footer>
      </main>
      {modal && (
        <dialog
          key={modal + id}
          ref={(el) => {
            if (el && !el.open) el.showModal();
          }}
          onCancel={() => open()}
          onClick={(e) => {
            if (e.target === e.currentTarget) open();
          }}
        >
          <section>
            <button className="close" aria-label="Close" onClick={() => open()}>
              <X />
            </button>
            <h2>
              {modal === "Student profile" && person?.role === "Company"
                ? "Company profile"
                : modal}
            </h2>
            {modal === "Account recovery" && (
              <>
                <p>
                  Store a one-time code in a safe place. Generating a new code
                  invalidates the previous one.
                </p>
                <button
                  className="primary"
                  onClick={() => send("recoveryCode")}
                >
                  Generate code
                </button>
              </>
            )}
            {modal === "Recovery code" && (
              <>
                <p>
                  Save this code now. It will not be shown again. Anyone with
                  this code and your email can reset your password.
                </p>
                <code>{id}</code>
              </>
            )}
            {modal === "Reset password" && (
              <form onSubmit={submit("recover")}>
                {field("Email", "email", "", false, "", "email")}
                {field(
                  "One-time recovery code",
                  "code",
                  "Generated in your profile",
                )}
                {field(
                  "New password",
                  "password",
                  "At least 10 characters",
                  false,
                  "",
                  "password",
                )}
                {primary("Reset and sign in")}
              </form>
            )}
            {["Sign in", "Join CodeSwap"].includes(modal) && (
              <form
                onSubmit={submit(modal === "Sign in" ? "login" : "register", {
                  ref,
                })}
              >
                {field("Email", "email", "you@example.com", false, "", "email")}
                {field(
                  "Password",
                  "password",
                  "At least 10 characters",
                  false,
                  "",
                  "password",
                )}
                {modal !== "Sign in" && (
                  <small>
                    {ref ? "Joining through an invite. " : ""}Your email stays
                    private. Your profile and skill listings are public.
                  </small>
                )}
                {modal === "Sign in" && (
                  <button type="button" onClick={() => open("Reset password")}>
                    Forgot password?
                  </button>
                )}
                {primary(modal === "Sign in" ? "Sign in" : "Create account")}
                <button
                  type="button"
                  onClick={() =>
                    open(modal === "Sign in" ? "Join CodeSwap" : "Sign in")
                  }
                >
                  {modal === "Sign in"
                    ? "New here? Create account"
                    : "Already registered? Sign in"}
                </button>
              </form>
            )}
            {["Edit profile", "Create profile"].includes(modal) && (
              <form onSubmit={submit("profile")}>
                <small>
                  Public profile · Use a display name and keep contact details
                  private.
                </small>
                {field("Display name", "name", "First name", false, me?.name)}
                {!me &&
                  options("Account type (permanent)", "role", [
                    "Student",
                    "Company",
                  ])}
                {field(
                  "College or company",
                  "college",
                  "Your campus or organization",
                  false,
                  me?.college,
                )}
                {me?.role !== "Company" && (
                  <label className="check">
                    <input
                      type="checkbox"
                      name="hiring"
                      value="yes"
                      defaultChecked={!!me?.hiring}
                    />{" "}
                    Students only · Show me in Talent and allow hiring
                    invitations
                  </label>
                )}
                {options(
                  "Avatar",
                  "avatar",
                  ["🐼", "🦉", "🧑‍💻", "🐯", "🦊", "🐸", "🐳", "🧑‍🎨", "🌻", "🚀"],
                  me?.avatar,
                )}
                {field(
                  "About you",
                  "about",
                  "What do you enjoy learning?",
                  true,
                  me?.about,
                )}
                {field(
                  "Availability",
                  "availability",
                  "Weekends, 5–7 PM IST",
                  false,
                  me?.availability,
                )}
                {primary("Save profile")}
              </form>
            )}
            {modal === "Post a swap" && (
              <form onSubmit={submit("post")}>
                {field("I can teach", "teach", "React.js")}
                {options("Category", "category", cats.slice(1))}
                {options("My teaching level", "level", levels)}
                {field("I want to learn", "learn", "Python")}
                {field(
                  "Session description",
                  "bio",
                  "What could you cover together?",
                  true,
                )}
                {primary("Publish swap")}
              </form>
            )}
            {modal === "Student profile" && person && profile(person)}
            {modal === "Swap details" && p && (
              <>
                <button onClick={() => p.uid && open("Student profile", p.uid)}>
                  {p.avatar} {p.name} {p.uid && <ArrowRight />}
                </button>
                <small>
                  {p.college} · {p.level} (self-rated)
                </small>
                <p>
                  Teaches <b>{p.teach}</b> and wants to learn <b>{p.learn}</b>.
                </p>
                <p>{p.bio}</p>
                {p.demo === 1 && (
                  <small>Demo student · simulated activity</small>
                )}
                {p.uid && (
                  <p>
                    {p.availability} · {p.swaps} swaps
                  </p>
                )}
                {connect(p)}
              </>
            )}
            {modal === "Remove listing?" && (
              <button onClick={() => send("remove")}>Confirm removal</button>
            )}
            {modal === "Block student?" && (
              <>
                <p>
                  Hide each other’s listings and stop further messages. You can
                  unblock them from your profile.
                </p>
                <button onClick={() => send("block")}>Confirm block</button>
              </>
            )}
            {modal === "Report student" && (
              <form onSubmit={submit("report")}>
                {field(
                  "Describe the concern",
                  "reason",
                  "Only the site administrator can review this report.",
                  true,
                )}
                {primary("Send report")}
              </form>
            )}
            {modal === "Report received" && (
              <p>
                Thank you. The site administrator can now review your report.
              </p>
            )}
            {modal === "Following" &&
              data.following.map((uid) => {
                const user = people.find((x) => x.id === uid);
                return (
                  user && (
                    <button
                      className="row"
                      key={uid}
                      onClick={() => open("Student profile", uid)}
                    >
                      {user.avatar} {user.name}
                    </button>
                  )
                );
              })}
            {modal === "New message" && me && <Contacts {...shared} />}
            {modal === "Chat options" && safety(id)}
            {modal === "Invite to interview" && (
              <form onSubmit={submit("invite")}>
                {field("Role", "title", "Frontend internship")}
                {field(
                  "Invitation",
                  "body",
                  "Team, responsibilities, compensation and next steps",
                  true,
                )}
                {primary("Send invitation")}
              </form>
            )}
            {modal === "Send offer" && (
              <form onSubmit={submit("Offered")}>
                {field(
                  "Offer details",
                  "body",
                  "Role, terms and start date",
                  true,
                )}
                {primary("Send offer")}
              </form>
            )}
            {modal === "Community guide" && (
              <>
                <p>
                  Create your profile and post what you can teach and what you
                  want to learn. Mutual matches pair opposite skills. Teaching
                  levels are self-reported.
                </p>
                <p>
                  Send a private introduction or a swap request and chat to
                  agree on a time. Both partners confirm the completed session
                  before earning points and rating one another.
                </p>
                <p>
                  Profiles and listings are public. Student identities are
                  unverified. Keep personal details private, avoid payments and
                  meet online or in a public place. Use Report or Block on a
                  profile if needed.
                </p>
              </>
            )}
            {error && <p role="alert">{error}</p>}
          </section>
        </dialog>
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(<Page />);
