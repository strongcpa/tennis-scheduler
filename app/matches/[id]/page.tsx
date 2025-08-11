// app/matches/page.tsx
"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { auth, db } from "@/lib/firebase";
import { onAuthStateChanged, signOut } from "firebase/auth";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  Timestamp,
  updateDoc,
  serverTimestamp,
} from "firebase/firestore";

/* ---------- helpers ---------- */
function startOfDay(d: Date) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
function addDays(d: Date, n: number) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }
function sameDay(a: Date, b: Date) {
  return a.getFullYear()===b.getFullYear() && a.getMonth()===b.getMonth() && a.getDate()===b.getDate();
}
function timeLabel(d: Date) { return new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(d); }
function weekdayLabel(d: Date) { return new Intl.DateTimeFormat(undefined, { weekday: "long", month: "short", day: "numeric" }).format(d); }
function chip(on: boolean) {
  return `px-2 py-0.5 rounded-full border text-xs select-none ${on ? "bg-gray-900 text-white border-gray-900" : "bg-white text-gray-800 border-gray-300 hover:bg-black/5"}`;
}
// First initial + last name
function shortName(name: string) {
  if (!name) return "";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0];
  return `${parts[0][0].toUpperCase()} ${parts[parts.length - 1]}`;
}

/* ---------- page ---------- */
export default function MatchesPage() {
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);

  const [matches, setMatches] = useState<any[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  const [onlyMine, setOnlyMine] = useState(false);
  const [selectedStatuses, setSelectedStatuses] = useState<Set<string>>(new Set());
  const [selectedTypes, setSelectedTypes] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState("");

  // auth + profile
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        const docSnap = await getDoc(doc(db, "users", u.uid));
        setProfile(docSnap.exists() ? { uid: u.uid, ...docSnap.data() } : { uid: u.uid });
      } else {
        setProfile(null);
      }
    });
    return () => unsub();
  }, []);

  // load matches
  useEffect(() => {
    async function load() {
      if (!user) { setMatches([]); setLoading(false); return; }
      setLoading(true);
      const qAll = query(collection(db, "matches"), orderBy("startAt", "asc"));
      const snap = await getDocs(qAll);
      const all = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      const keep = all.filter((m: any) => ["open","accepted","confirmed"].includes((m.status||"").toLowerCase()));
      setMatches(keep);
      setLoading(false);
    }
    load();
  }, [user]);

  // cache names
  useEffect(() => {
    async function fetchNames() {
      const toFetch = new Set<string>();
      matches.forEach((m: any) => {
        if (m.requesterId && !names[m.requesterId]) toFetch.add(m.requesterId);
        if (m.acceptedBy && !names[m.acceptedBy]) toFetch.add(m.acceptedBy);
      });
      if (!toFetch.size) return;
      const entries = await Promise.all(
        Array.from(toFetch).map(async (uid) => {
          const s = await getDoc(doc(db, "users", uid));
          return [uid, s.exists() ? (s.data().name as string) : "Player"] as const;
        })
      );
      setNames((prev) => Object.fromEntries([...Object.entries(prev), ...entries]));
    }
    fetchNames();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matches]);

  async function acceptMatch(id: string) {
    if (!user) return alert("Please sign in first.");
    await updateDoc(doc(db, "matches", id), {
      status: "accepted",
      acceptedBy: user.uid,
      acceptedAt: serverTimestamp(),
    });
  }

  const dayCards = useMemo(() => {
    const start = addDays(startOfDay(new Date()), 1);
    return Array.from({ length: 7 }, (_, i) => addDays(start, i));
  }, []);

  const filteredMatches = useMemo(() => {
    const s = search.trim().toLowerCase();
    return matches.filter((m: any) => {
      const status = (m.status || "").toLowerCase();
      const type = (m.gameType || "").toLowerCase();
      if (onlyMine && !(m.requesterId === user?.uid || m.acceptedBy === user?.uid)) return false;
      if (selectedStatuses.size > 0 && !selectedStatuses.has(status)) return false;
      if (selectedTypes.size > 0 && !selectedTypes.has(type)) return false;
      if (s) {
        const hay = [
          m.location || "",
          m.notes || "",
          (names[m.requesterId] || m.requesterName || ""),
          (m.acceptedBy && (names[m.acceptedBy] || "")) || "",
        ].join(" ").toLowerCase();
        if (!hay.includes(s)) return false;
      }
      return true;
    });
  }, [matches, user, onlyMine, selectedStatuses, selectedTypes, search, names]);

  const calendarByDay = useMemo(() => {
    const map: Record<string, { day: Date; groups: Record<string, any[]> }> = {};
    dayCards.forEach((d) => (map[d.toDateString()] = { day: d, groups: {} }));
    filteredMatches.forEach((m: any) => {
      const dt = m.startAt?.toDate?.(); if (!dt) return;
      const bucket = dayCards.find((d) => sameDay(d, dt)); if (!bucket) return;
      const key = bucket.toDateString();
      const label = timeLabel(dt);
      (map[key].groups[label] ||= []).push(m);
    });
    for (const k of Object.keys(map)) {
      const g = map[k].groups;
      for (const t of Object.keys(g)) g[t].sort((a: any, b: any) => a.startAt.toMillis() - b.startAt.toMillis());
    }
    return map;
  }, [filteredMatches, dayCards]);

  const toggleStatus = (v: "open"|"accepted"|"confirmed") =>
    setSelectedStatuses((prev) => { const n = new Set(prev); n.has(v) ? n.delete(v) : n.add(v); return n; });
  const toggleType = (v: "singles"|"doubles") =>
    setSelectedTypes((prev) => { const n = new Set(prev); n.has(v) ? n.delete(v) : n.add(v); return n; });
  const resetFilters = () => { setOnlyMine(false); setSelectedStatuses(new Set()); setSelectedTypes(new Set()); setSearch(""); };

  function NameLink({ uid, fallback }: { uid?: string; fallback: string }) {
    if (!uid) return <span>{shortName(fallback)}</span>;
    const isMe = user?.uid === uid;
    const href = isMe ? "/profile/edit" : `/profile/${uid}`;
    return (
      <Link href={href} className="underline text-blue-700 hover:text-blue-900">
        {shortName(names[uid] || fallback || "Player")}
      </Link>
    );
  }

  return (
    <main className="max-w-6xl mx-auto p-4 space-y-4">
      {/* Profile header */}
      {profile && (
        <div className="p-4 bg-white rounded shadow flex items-center justify-between">
          {/* Make the entire left block a single link to /profile/edit */}
          <Link
            href="/profile/edit"
            className="text-sm block -m-2 p-2 rounded hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-400"
            aria-label="Edit my profile"
          >
            <div className="font-bold underline text-blue-700">
              {profile.name || "Me"}
            </div>
            <div className="text-gray-700 underline">
              Singles Rating: {profile.singlesRating ?? "—"}
            </div>
          </Link>

          <button
            onClick={() => signOut(auth)}
            className="bg-red-500 text-white px-3 py-1 rounded"
          >
            Sign Out
          </button>
        </div>
      )}

      {/* legend */}
      <div className="flex flex-wrap gap-2 text-xs">
        <span className="inline-flex items-center gap-2"><span className="w-3 h-3 rounded bg-green-400/30 border border-green-300" /> Open</span>
        <span className="inline-flex items-center gap-2"><span className="w-3 h-3 rounded bg-rose-400/30 border border-rose-300" /> Accepted</span>
        <span className="inline-flex items-center gap-2"><span className="w-3 h-3 rounded bg-blue-400/30 border border-blue-300" /> Confirmed</span>
      </div>

      {/* filters — compact card */}
      <section className="p-2 bg-white rounded-xl border shadow-sm space-y-2">
        <div className="text-sm font-semibold text-gray-700 px-1">Filters</div>
        <div className="flex items-center gap-1 overflow-x-auto whitespace-nowrap text-xs">
          <button className={chip(onlyMine)} onClick={() => setOnlyMine((v) => !v)}>Me</button>
          <span className="mx-1 text-gray-300">|</span>
          <button className={chip(selectedStatuses.has("open"))} onClick={() => toggleStatus("open")}>Open</button>
          <button className={chip(selectedStatuses.has("accepted"))} onClick={() => toggleStatus("accepted")}>Accepted</button>
          <button className={chip(selectedStatuses.has("confirmed"))} onClick={() => toggleStatus("confirmed")}>Confirmed</button>
          <span className="mx-1 text-gray-300">|</span>
          <button className={chip(selectedTypes.has("singles"))} onClick={() => toggleType("singles")}>Singles</button>
          <button className={chip(selectedTypes.has("doubles"))} onClick={() => toggleType("doubles")}>Doubles</button>
          <span className="mx-1 text-gray-300">|</span>
          <button className="px-2 py-0.5 rounded-full border text-xs bg-white" onClick={resetFilters}>Reset</button>
        </div>
        <div className="flex gap-1">
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search…" className="w-full border rounded-xl px-2 py-1 text-xs" />
        </div>
      </section>

      {loading && <p>Loading…</p>}

      {/* Schedule (vertical on mobile, grid on larger screens) */}
      <section>
        <h2 className="text-lg font-bold mb-2">Schedule</h2>
        <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7">
          {dayCards.map((day) => {
            const key = day.toDateString();
            const groups = calendarByDay[key]?.groups || {};
            const times = Object.keys(groups).sort((a, b) => {
              const toMin = (t: string) => { const d = new Date(`2000-01-01 ${t}`); return d.getHours()*60 + d.getMinutes(); };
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
                            const reqRaw = names[m.requesterId] || m.requesterName || "Player";
                            const accRaw = m.acceptedBy ? names[m.acceptedBy] || "Player" : "";
                            const status = (m.status || "").toLowerCase();
                            const isOpen = status === "open";
                            const isAccepted = status === "accepted";
                            const isConfirmed = status === "confirmed";
                            const color = isConfirmed ? "bg-blue-50 border-blue-200"
                              : isAccepted ? "bg-rose-50 border-rose-200"
                              : "bg-green-50 border-green-200";

                            return (
                              <li key={m.id} className={`p-3 rounded-lg border ${color}`}>
                                {/* Names as clear links */}
                                <div className="text-sm">
                                  <NameLink uid={m.requesterId} fallback={reqRaw} />
                                  {" "}
                                  {m.acceptedBy ? (
                                    <>
                                      vs. <NameLink uid={m.acceptedBy} fallback={accRaw} />
                                    </>
                                  ) : "(Open)"}{" "}
                                  · {m.location}{isConfirmed && m.courtNumber ? ` · Court ${m.courtNumber}` : ""}
                                </div>

                                {/* Meta / actions */}
                                <div className="text-xs mt-1 flex items-center gap-3">
                                  <span className={`inline-block px-2 py-0.5 rounded-full border ${
                                    isConfirmed ? "bg-blue-100 border-blue-300 text-blue-800"
                                    : isAccepted ? "bg-rose-100 border-rose-300 text-rose-800"
                                    : "bg-green-100 border-green-300 text-green-800"
                                  }`}>
                                    {status}
                                  </span>

                                  {/* Details link */}
                                  <Link href={`/matches/${m.id}`} className="text-blue-700 underline hover:text-blue-900">
                                    Details
                                  </Link>

                                  {/* Accept (only if open and not requester) */}
                                  {isOpen && user?.uid !== m.requesterId && (
                                    <button
                                      onClick={() => acceptMatch(m.id)}
                                      className="px-2 py-0.5 text-[11px] rounded border"
                                    >
                                      Accept
                                    </button>
                                  )}
                                </div>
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