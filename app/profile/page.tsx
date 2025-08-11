// app/profile/page.tsx
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { auth, db } from "@/lib/firebase";
import { onAuthStateChanged } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";

type Profile = {
  name?: string;
  whatsapp?: string; // username, not phone
  singlesRating?: string | number;
  doublesRating?: string | number;
  bio?: string;
};

export default function MyProfilePage() {
  const [uid, setUid] = useState<string | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      if (!u) {
        setUid(null);
        setProfile(null);
        setLoading(false);
        return;
      }
      setUid(u.uid);
      try {
        const snap = await getDoc(doc(db, "users", u.uid));
        setProfile(snap.exists() ? (snap.data() as Profile) : {});
      } finally {
        setLoading(false);
      }
    });
    return () => unsub();
  }, []);

  if (!uid) {
    return (
      <main className="max-w-xl mx-auto p-6 mt-6 bg-white rounded-2xl shadow">
        <h1 className="text-2xl font-bold">My Profile</h1>
        <p className="mt-2">
          Please <Link href="/auth" className="underline">log in</Link>.
        </p>
      </main>
    );
  }

  if (loading) {
    return (
      <main className="max-w-xl mx-auto p-6 mt-6 bg-white rounded-2xl shadow">Loading…</main>
    );
  }

  return (
    <main className="max-w-xl mx-auto p-6 mt-6 bg-white rounded-2xl shadow space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">My Profile</h1>
        <Link href="/matches" className="underline">← Back to schedule</Link>
      </div>

      <section className="space-y-2">
        <div className="text-sm"><span className="font-semibold">Full name:</span> {profile?.name || "—"}</div>
        <div className="text-sm"><span className="font-semibold">Singles rating:</span> {profile?.singlesRating ?? "—"}</div>
        <div className="text-sm"><span className="font-semibold">Doubles rating:</span> {profile?.doublesRating ?? "—"}</div>
        <div className="text-sm"><span className="font-semibold">WhatsApp:</span> {profile?.whatsapp || "—"}</div>
        {profile?.bio && (
          <p className="text-sm text-gray-700 pt-2 whitespace-pre-wrap">{profile.bio}</p>
        )}
      </section>

      <div>
        <Link
          href="/profile/edit"
          className="inline-block px-4 py-2 rounded-xl shadow bg-gray-900 text-white"
        >
          Edit Profile
        </Link>
      </div>
    </main>
  );
}