// app/matches/new/page.tsx
"use client";
import { useEffect, useState } from "react";
import { auth, db } from "../../../lib/firebase"; // note the relative path
import { onAuthStateChanged } from "firebase/auth";
import {
  addDoc,
  collection,
  doc,
  getDoc,
  serverTimestamp,
  Timestamp,
} from "firebase/firestore";
import Link from "next/link";

const RATINGS = [2.5, 3.0, 3.5, 4.0, 4.5] as const;

export default function CreateMatchPage() {
  const [uid, setUid] = useState<string | null>(null);
  const [requesterName, setRequesterName] = useState("");
  const [whatsapp, setWhatsapp] = useState("");

  const [date, setDate] = useState(""); // YYYY-MM-DD
  const [time, setTime] = useState(""); // HH:MM (24h)
  const [location, setLocation] = useState("");
  const [gameType, setGameType] = useState<"singles" | "doubles">("singles");
  const [preferredMinRating, setPreferredMinRating] = useState<number | "">("");
  const [notes, setNotes] = useState("");

  const [saving, setSaving] = useState(false);
  const [ok, setOk] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Pull name + WhatsApp from the user's profile
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setUid(null);
        return;
      }
      setUid(user.uid);
      const ref = doc(db, "users", user.uid);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        const data = snap.data() as any;
        setRequesterName(data.name ?? "");
        setWhatsapp(data.whatsapp ?? "");
      }
    });
    return () => unsub();
  }, []);

  function combineToTimestamp(d: string, t: string) {
    if (!d || !t) return null;
    const [y, m, day] = d.split("-").map(Number);
    const [hh, mm] = t.split(":").map(Number);
    return Timestamp.fromDate(new Date(y, m - 1, day, hh, mm, 0));
  }

  async function createMatch(e: React.FormEvent) {
    e.preventDefault();
    console.log("DBG date/time:", date, time);
    setError(null);
    setOk(null);

    if (!uid) {
      setError("You must be signed in.");
      return;
    }
    const startAt = combineToTimestamp(date, time);
    if (!startAt) return setError("Please choose a date and time.");
    if (!location.trim()) return setError("Please enter a location.");

    setSaving(true);
    try {
      await addDoc(collection(db, "matches"), {
        requesterId: uid,
        requesterName: requesterName || "Anonymous",
        requesterWhatsapp: whatsapp || null, // snapshot for convenience
        createdAt: serverTimestamp(),
        startAt,
        location: location.trim(),
        gameType,
        preferredMinRating: preferredMinRating === "" ? null : Number(preferredMinRating),
        status: "open",
        notes: notes.trim() || null,
      });
      setOk("Match request posted ✔︎");
      // reset form
      setDate("");
      setTime("");
      setLocation("");
      setPreferredMinRating("");
      setNotes("");
    } catch (err: any) {
      setError(err.message || "Failed to create match");
    } finally {
      setSaving(false);
    }
  }

  if (!uid) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <div className="p-6 bg-white rounded-2xl shadow">
          <p className="mb-4">You need to be signed in to create a match.</p>
          <Link href="/auth" className="underline">Go to Sign up / Log in</Link>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-xl p-6 mt-12 bg-white rounded-2xl shadow space-y-6">
      <h1 className="text-2xl font-bold">Create Match Request</h1>

      <div className="text-sm text-gray-600">
        Posting as <span className="font-medium">{requesterName || "Player"}</span>
        {whatsapp ? <> · WhatsApp: <span className="font-medium">@{whatsapp}</span></> : null}
      </div>

      <form onSubmit={createMatch} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block">
            <span className="text-sm text-gray-700">Date</span>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="mt-1 w-full border rounded-xl p-3"
              required
            />
          </label>

          <label className="block">
            <span className="text-sm text-gray-700">Time</span>
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="mt-1 w-full border rounded-xl p-3"
              required
            />
          </label>
        </div>

        <label className="block">
          <span className="text-sm text-gray-700">Location</span>
          <input
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            className="mt-1 w-full border rounded-xl p-3"
            placeholder="Club courts / front desk"
            required
          />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block">
            <span className="text-sm text-gray-700">Game type</span>
            <select
              value={gameType}
              onChange={(e) => setGameType(e.target.value as "singles" | "doubles")}
              className="mt-1 w-full border rounded-xl p-3 bg-white"
            >
              <option value="singles">Singles</option>
              <option value="doubles">Doubles</option>
            </select>
          </label>

          <label className="block">
            <span className="text-sm text-gray-700">Preferred min rating (optional)</span>
            <select
              value={preferredMinRating}
              onChange={(e) =>
                setPreferredMinRating(e.target.value === "" ? "" : Number(e.target.value))
              }
              className="mt-1 w-full border rounded-xl p-3 bg-white"
            >
              <option value="">No preference</option>
              {RATINGS.map((r) => (
                <option key={r} value={r}>{r.toFixed(1)}</option>
              ))}
            </select>
          </label>
        </div>

        <label className="block">
          <span className="text-sm text-gray-700">Notes (optional)</span>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="mt-1 w-full border rounded-xl p-3"
            placeholder="e.g., okay with 7:15–7:45 start"
            rows={3}
          />
        </label>

        <button
          type="submit"
          disabled={saving}
          className="px-4 py-3 rounded-xl shadow bg-gray-900 text-white"
        >
          {saving ? "Posting…" : "Post Match Request"}
        </button>

        {ok && <p className="text-green-700">{ok}</p>}
        {error && <p className="text-red-600">{error}</p>}
      </form>

      <div className="pt-4 border-t">
        <Link href="/matches" className="underline">← View Open Matches</Link>
      </div>
    </main>
  );
}