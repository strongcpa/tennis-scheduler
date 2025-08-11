// app/matches/page.tsx
"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { auth, db } from "@/lib/firebase";
import { onAuthStateChanged } from "firebase/auth";
import {
  collection,
  query,
  where,
  orderBy,
  onSnapshot,
  doc,
  getDoc,
  updateDoc,
  serverTimestamp,
  addDoc,
  Timestamp,
} from "firebase/firestore";

/* ---------- helpers ---------- */
function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}
function addDays(d: Date, n: number) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}
function sameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}
function timeLabel(d: Date) {
  return new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
  }).format(d);
}
function weekdayLabel(d: Date) {
  return new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    month: "short",
    day: "numeric",
  }).format(d);
}
function fmtDateTime(ts: any) {
  const d = ts?.toDate?.();
  if (!d) return "";
  return d.toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
}

export default function MatchesPage() {
  /* ---------- state ---------- */
  const [user, setUser] = useState<any>(null);
  const [uid, setUid] = useState<string | null>(null);
  const [allMatches, setAllMatches] = useState<any[]>([]); // open + accepted + confirmed
  const [names, setNames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  /* ---------- memos (before any early return) ---------- */
  // Build 7 day cards: tomorrow → +6 days
  const dayCards = useMemo(() => {
    const today = new Date();
    const tomorrow = addDays(startOfDay(today), 1);
    return Array.from({ length: 7 }, (_, i) => addDays(tomorrow, i));
  }, []);

  // Group all matches by day & time
  const calendarByDay = useMemo(() => {
    const map: Record<string, { day: Date; groups: Record<string, any[]> }> = {};
    dayCards.forEach((day) => (map[day.toDateString()] = { day, groups: {} }));

    allMatches.forEach((m: any) => {
      const d = m.startAt?.toDate?.();
      if (!d) return;
      const dayKey = dayCards.find((day) => sameDay(day, d))?.toDateString();
      if (!dayKey) return;
      const label = timeLabel(d);
      (map[dayKey].groups[label] ||= []).push(m);
    });

    // Sort each time group by actual timestamp
    for (const key of Object.keys(map)) {
      const groups = map[key].groups;
      for (const t of Object.keys(groups)) {
        groups[t].sort((a, b) => a.startAt.toMillis() - b.startAt.toMillis());
      }
    }
    return map;
  }, [allMatches, dayCards]);

  /* ---------- effects ---------- */
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUid(u?.uid ?? null);
      setUser(u);
    });
    return () => unsub();
  }, []);

  // Load ALL matches we care about (open + accepted + confirmed), ordered by time
  useEffect(() => {
    if (!uid) { setAllMatches([]); setLoading(false); return; }
    setLoading(true);
    const qAll = query(
      collection(db, "matches"),
      where("status", "in", ["open", "accepted", "confirmed"]),
      orderBy("startAt", "asc")
    );
    const unsub = onSnapshot(
      qAll,
      (snap) => {
        setAllMatches(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        setLoading(false);
      },
      () => setLoading(false)
    );
    return () => unsub();
  }, [uid]);

  // Cache display names for requester & acceptedBy
  useEffect(() => {
    async function fetchNames() {
      const toFetch = new Set<string>();
      allMatches.forEach((m: any) => {
        if (m.requesterId && !names[m.requesterId]) toFetch.add(m.requesterId);
        if (m.acceptedBy && !names[m.acceptedBy]) toFetch.add(m.acceptedBy);
      });
      if (!toFetch.size) return;
      const entries = await Promise.all(
        [...toFetch].map(async (u) => {
          const s = await getDoc(doc(db, "users", u));
          return [u, s.exists() ? (s.data().name as string) : "Player"] as const;
        })
      );
      setNames((prev) => Object.fromEntries([...Object.entries(prev), ...entries]));
    }
    fetchNames();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allMatches]);

  /* ---------- actions ---------- */
  async function acceptMatch(id: string) {
    if (!uid) return alert("Please sign in first.");
    try {
      await updateDoc(doc(db, "matches", id), {
        status: "accepted",
        acceptedBy: uid,
        acceptedAt: serverTimestamp(),
      });
    } catch (e: any) {
      alert(e.message || "Could not accept match");
    }
  }

  // Admin helpers (same as before): env UIDs + seeding
  const adminUids = (process.env.NEXT_PUBLIC_ADMIN_UIDS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const isAdmin = !!uid && adminUids.includes(uid);

  async function seedFakeData() {
    if (!uid) return alert("Sign in first.");
    try {
      const locations = ["Court 1", "Court 2", "Court 3", "Court 4", "Main", "Annex"];
      const types: Array<"singles" | "doubles"> = ["singles", "doubles"];
      const ratings = [2.5, 3.0, 3.5, 4.0, 4.5];

      for (let i = 0; i < 20; i++) {
        const d = new Date();
        d.setDate(d.getDate() + Math.floor(Math.random() * 7));
        d.setHours(7 + Math.floor(Math.random() * 14), 0, 0, 0);

        const base = {
          requesterId: uid,
          requesterName: "Admin Seeder",
          createdAt: serverTimestamp(),
          startAt: Timestamp.fromDate(d),
          location: locations[Math.floor(Math.random() * locations.length)],
          gameType: types[Math.floor(Math.random() * types.length)],
          preferredMinRating:
            Math.random() < 0.5 ? null : ratings[Math.floor(Math.random() * ratings.length)],
          notes: Math.random() < 0.3 ? "Friendly hit" : "",
        };

        const roll = Math.random();
        if (roll < 0.4) {
          await addDoc(collection(db, "matches"), { ...base, status: "open" });
        } else if (roll < 0.8) {
          const ref = await addDoc(collection(db, "matches"), { ...base, status: "open" });
          await updateDoc(ref, {
            status: "accepted",
            acceptedBy: uid,
            acceptedAt: serverTimestamp(),
          });
        } else {
          const ref = await addDoc(collection(db, "matches"), { ...base, status: "open" });
          await updateDoc(ref, {
            status: "accepted",
            acceptedBy: uid,
            acceptedAt: serverTimestamp(),
          });
          await updateDoc(ref, {
            status: "confirmed",
            courtNumber: 1 + Math.floor(Math.random() * 12),
            confirmedAt: serverTimestamp(),
          });
        }
      }
      alert("✅ Seeded 20 fake matches.");
    } catch (e: any) {
      console.error(e);
      alert(e.message || "Seeding failed");
    }
  }

  /* ---------- render ---------- */
  if (!uid) {
    return (
      <main className="max-w-5xl mx-auto p-6 space-y-4">
        <header className="flex justify-between items-center">
          <h1 className="text-2xl font-bold">Matches</h1>
          <Link href="/auth" className="underline">Sign up / Log in</Link>
        </header>
        <p>You need to be signed in to view the calendar.</p>
      </main>
    );
  }

  return (
    <main className="max-w-6xl mx-auto p-6 space-y-8">
      <header className="flex items-start justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Order of Play (Next 7 Days)</h1>
          {user && (
            <div className="text-sm text-gray-600 mt-1">
              Logged in as:{" "}
              <span className="font-medium">{user.displayName || user.email || "Unnamed"}</span>
              <br />
              UID: <span className="font-mono">{user.uid}</span>
            </div>
          )}
        </div>
        <div className="flex gap-2">
          {isAdmin && (
            <button
              onClick={seedFakeData}
              className="px-4 py-2 rounded-xl border hover:bg-black/5"
              title="Insert 20 fake matches"
            >
              Seed 20 fake
            </button>
          )}
          <Link href="/matches/new" className="px-4 py-2 bg-blue-600 text-white rounded-xl">
            + New Match
          </Link>
        </div>
      </header>

      {/* Legend */}
      <div className="flex flex-wrap gap-3 text-sm">
        <span className="inline-flex items-center gap-2">
          <span className="w-3 h-3 rounded bg-green-400/30 border border-green-300"></span> Open
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="w-3 h-3 rounded bg-rose-400/30 border border-rose-300"></span> Accepted
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="w-3 h-3 rounded bg-blue-400/30 border border-blue-300"></span> Confirmed
        </span>
      </div>

      {loading && <p>Loading…</p>}

      {/* 7‑day calendar: tomorrow → +6 */}
      <section>
        <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
          {dayCards.map((day) => {
            const key = day.toDateString();
            const groups = calendarByDay[key]?.groups || {};
            const times = Object.keys(groups).sort((a, b) => {
              const toMin = (t: string) => {
                const d = new Date(`2000-01-01 ${t}`);
                return d.getHours() * 60 + d.getMinutes();
              };
              return toMin(a) - toMin(b);
            });

            return (
              <div key={key} className="p-4 rounded-xl border bg-white shadow-sm">
                <div className="font-semibold mb-2">{weekdayLabel(day)}</div>

                {times.length === 0 ? (
                  <p className="text-sm text-gray-500">No matches</p>
                ) : (
                  <div className="space-y-3">
                    {times.map((t) => (
                      <div key={t}>
                        <div className="text-sm font-medium text-gray-700 mb-1">{t}</div>
                        <ul className="space-y-2">
                          {groups[t].map((m: any) => {
                            const requesterName =
                              names[m.requesterId] || m.requesterName || "Player";
                            const accepterName =
                              m.acceptedBy ? names[m.acceptedBy] || "Player" : "";
                            const isOpen = m.status === "open";
                            const isAccepted = m.status === "accepted";
                            const isConfirmed = m.status === "confirmed";

                            const color =
                              isConfirmed
                                ? "bg-blue-50 border-blue-200"
                                : isAccepted
                                ? "bg-rose-50 border-rose-200"
                                : "bg-green-50 border-green-200";

                            return (
                              <li
                                key={m.id}
                                className={`p-3 rounded-lg border ${color}`}
                              >
                                <Link href={`/matches/${m.id}`} className="block hover:underline">
                                  <div className="text-sm">
                                    {requesterName}
                                    {accepterName ? ` vs ${accepterName}` : ""}
                                    {" · "}
                                    {m.location}
                                    {isConfirmed && m.courtNumber ? ` · Court ${m.courtNumber}` : ""}
                                  </div>
                                  <div className="text-xs mt-1">
                                    <span
                                      className={`inline-block px-2 py-0.5 rounded-full border ${
                                        isConfirmed
                                          ? "bg-blue-100 border-blue-300 text-blue-800"
                                          : isAccepted
                                          ? "bg-rose-100 border-rose-300 text-rose-800"
                                          : "bg-green-100 border-green-300 text-green-800"
                                      }`}
                                    >
                                      {m.status}
                                    </span>
                                    {/* Small accept shortcut for open matches */}
                                    {isOpen && uid !== m.requesterId && (
                                      <button
                                        onClick={(e) => {
                                          e.preventDefault();
                                          acceptMatch(m.id);
                                        }}
                                        className="ml-2 px-2 py-0.5 text-xs rounded border"
                                      >
                                        Accept
                                      </button>
                                    )}
                                  </div>
                                </Link>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </main>
  );
}