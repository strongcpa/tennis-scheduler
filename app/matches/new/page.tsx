// app/matches/new/page.tsx
"use client";

import { useState } from "react";
import { auth, db } from "@/lib/firebase";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { useRouter } from "next/navigation";

export default function NewMatchPage() {
  const router = useRouter();
  const [location, setLocation] = useState("");
  const [gameType, setGameType] = useState("singles");
  const [notes, setNotes] = useState("");
  const [startAt, setStartAt] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const user = auth.currentUser;
    if (!user) return alert("You must be logged in to create a match.");

    await addDoc(collection(db, "matches"), {
      location,
      gameType,
      notes,
      startAt: new Date(startAt),
      requesterId: user.uid,
      status: "open",
      createdAt: serverTimestamp(),
    });

    router.push("/matches");
  }

  return (
    <main className="max-w-2xl mx-auto bg-white p-6 rounded-xl shadow space-y-6 text-gray-900">
      <h1 className="text-2xl font-bold">Create New Match</h1>
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Location */}
        <div>
          <label className="block text-sm font-semibold mb-1">
            Location
          </label>
          <input
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            className="w-full border rounded-lg px-3 py-2 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
            required
          />
        </div>

        {/* Game Type */}
        <div>
          <label className="block text-sm font-semibold mb-1">
            Game Type
          </label>
          <select
            value={gameType}
            onChange={(e) => setGameType(e.target.value)}
            className="w-full border rounded-lg px-3 py-2 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="singles">Singles</option>
            <option value="doubles">Doubles</option>
          </select>
        </div>

        {/* Date & Time */}
        <div>
          <label className="block text-sm font-semibold mb-1">
            Date &amp; Time
          </label>
          <input
            type="datetime-local"
            value={startAt}
            onChange={(e) => setStartAt(e.target.value)}
            className="w-full border rounded-lg px-3 py-2 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
            required
          />
        </div>

        {/* Notes */}
        <div>
          <label className="block text-sm font-semibold mb-1">
            Notes
          </label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full border rounded-lg px-3 py-2 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
            rows={3}
          />
        </div>

        {/* Buttons */}
        <div className="flex gap-3">
          <button
            type="submit"
            className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-4 py-2 rounded-lg"
          >
            Create Match
          </button>
          <button
            type="button"
            onClick={() => router.push("/matches")}
            className="bg-gray-300 hover:bg-gray-400 text-gray-900 font-semibold px-4 py-2 rounded-lg"
          >
            Cancel
          </button>
        </div>
      </form>
    </main>
  );
}