// app/page.tsx
"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth, db } from "@/lib/firebase";
import { doc, getDoc } from "firebase/firestore";

export default function HomePage() {
  const [user, setUser] = useState<any>(null);
  const [name, setName] = useState<string | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u || null);
      if (u) {
        try {
          const snap = await getDoc(doc(db, "users", u.uid));
          setName((snap.exists() && (snap.data().name as string)) || u.displayName || u.email || null);
        } catch {
          setName(u.displayName || u.email || null);
        }
      } else {
        setName(null);
      }
    });
    return () => unsub();
  }, []);

  return (
    <main className="mx-auto max-w-3xl py-16 px-4">
      <section className="bg-white border rounded-2xl shadow p-8">
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-gray-900">
          Welcome to Tennis Scheduler
        </h1>
        <p className="mt-3 text-base sm:text-lg text-gray-900">
          Coordinate matches without the group‑chat chaos. Post requests, accept matches, and confirm courts.
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          {user ? (
            <>
              <Link
                href="/matches"
                className="inline-flex items-center px-4 py-2 rounded-xl bg-blue-600 text-white font-medium hover:bg-blue-700"
              >
                Go to Schedule
              </Link>
              <Link
                href="/matches/new"
                className="inline-flex items-center px-4 py-2 rounded-xl border border-gray-300 text-gray-900 hover:bg-gray-50"
              >
                New Match
              </Link>
              <Link
                href="/profile/edit"
                className="inline-flex items-center px-4 py-2 rounded-xl border border-gray-300 text-gray-900 hover:bg-gray-50"
              >
                Edit Profile
              </Link>
              {name && (
                <span className="ml-auto text-sm text-gray-900">
                  Logged in as <span className="font-semibold">{name}</span>
                </span>
              )}
            </>
          ) : (
            <>
              <Link
                href="/auth"
                className="inline-flex items-center px-4 py-2 rounded-xl bg-blue-600 text-white font-medium hover:bg-blue-700"
              >
                Log in / Sign up
              </Link>
              <span className="text-sm text-gray-900">
                Don’t have an account? Create one in seconds.
              </span>
            </>
          )}
        </div>

        <div className="mt-8 grid sm:grid-cols-3 gap-4 text-gray-900">
          <div className="p-4 rounded-xl border bg-white">
            <h3 className="font-semibold">Post requests</h3>
            <p className="text-sm mt-1">Pick day, time, and location. Others can accept.</p>
          </div>
          <div className="p-4 rounded-xl border bg-white">
            <h3 className="font-semibold">Accept & confirm</h3>
            <p className="text-sm mt-1">Lock it in and add the court once booked.</p>
          </div>
          <div className="p-4 rounded-xl border bg-white">
            <h3 className="font-semibold">See the schedule</h3>
            <p className="text-sm mt-1">Seven‑day view by day and time slots.</p>
          </div>
        </div>
      </section>
    </main>
  );
}