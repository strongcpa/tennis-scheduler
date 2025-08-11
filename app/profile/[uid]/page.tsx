// app/profile/[uid]/page.tsx
"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/firebase";
import { doc, getDoc } from "firebase/firestore";

// First initial + last name
function shortName(name: string) {
  if (!name) return "";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0];
  return `${parts[0][0].toUpperCase()} ${parts[parts.length - 1]}`;
}

type Profile = {
  name?: string;
  whatsapp?: string;            // username, not phone
  singlesRating?: string | number;
  doublesRating?: string | number;
  bio?: string;
};

export default function PublicProfilePage() {
  const { uid } = useParams<{ uid: string }>();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      if (!uid) return;
      try {
        const snap = await getDoc(doc(db, "users", uid));
        setProfile(snap.exists() ? (snap.data() as Profile) : null);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [uid]);

  if (loading) {
    return <main className="max-w-xl mx-auto p-6 mt-6 bg-white rounded-2xl shadow">Loading…</main>;
  }

  if (!profile) {
    return (
      <main className="max-w-xl mx-auto p-6 mt-6 bg-white rounded-2xl shadow space-y-3">
        <Link href="/matches" className="underline">← Back</Link>
        <h1 className="text-2xl font-bold">Player not found</h1>
        <p className="text-sm text-gray-600">This profile doesn’t exist or is private.</p>
      </main>
    );
  }

  const display = shortName(profile.name || "Player");

  return (
    <main className="max-w-xl mx-auto p-6 mt-6 bg-white rounded-2xl shadow space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{display}</h1>
        <Link href="/matches" className="underline">← Back to schedule</Link>
      </div>

      <section className="space-y-2">
        <div className="text-sm"><span className="font-semibold">Full name:</span> {profile.name || "—"}</div>
        <div className="text-sm"><span className="font-semibold">Singles rating:</span> {profile.singlesRating ?? "—"}</div>
        <div className="text-sm"><span className="font-semibold">Doubles rating:</span> {profile.doublesRating ?? "—"}</div>
        <div className="text-sm"><span className="font-semibold">WhatsApp:</span> {profile.whatsapp || "—"}</div>
        {profile.bio && <p className="text-sm text-gray-700 pt-2 whitespace-pre-wrap">{profile.bio}</p>}
      </section>
    </main>
  );
}