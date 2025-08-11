// app/profile/edit/page.tsx
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { auth, db } from "@/lib/firebase";
import { onAuthStateChanged } from "firebase/auth";
import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";

type Profile = {
  name?: string;
  whatsapp?: string; // username, not phone
  singlesRating?: string | number;
  doublesRating?: string | number;
  bio?: string;
};

const RATINGS = ["2.5", "3.0", "3.5", "4.0", "4.5"];

export default function EditProfilePage() {
  const [uid, setUid] = useState<string | null>(null);
  const [form, setForm] = useState<Profile>({
    name: "",
    whatsapp: "",
    singlesRating: "",
    doublesRating: "",
    bio: "",
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [ok, setOk] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      if (!u) {
        setUid(null);
        setLoading(false);
        return;
      }
      setUid(u.uid);
      try {
        const snap = await getDoc(doc(db, "users", u.uid));
        if (snap.exists()) {
          const data = snap.data() as Profile;
          setForm({
            name: data.name || "",
            whatsapp: data.whatsapp || "",
            singlesRating: data.singlesRating ? String(data.singlesRating) : "",
            doublesRating: data.doublesRating ? String(data.doublesRating) : "",
            bio: data.bio || "",
          });
        }
      } finally {
        setLoading(false);
      }
    });
    return () => unsub();
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!uid) return;

    setErr(null);
    setOk(null);
    setSaving(true);
    try {
      // constrain ratings to allowed values
      const singles = form.singlesRating && RATINGS.includes(String(form.singlesRating))
        ? form.singlesRating
        : "";
      const doubles = form.doublesRating && RATINGS.includes(String(form.doublesRating))
        ? form.doublesRating
        : "";

      await setDoc(
        doc(db, "users", uid),
        {
          name: (form.name || "").trim(),
          whatsapp: (form.whatsapp || "").trim(),
          singlesRating: singles,
          doublesRating: doubles,
          bio: (form.bio || "").trim(),
          updatedAt: serverTimestamp(),
          uid, // helpful for queries
        },
        { merge: true }
      );
      setOk("Saved!");
    } catch (e: any) {
      setErr(e.message || "Failed to save profile");
    } finally {
      setSaving(false);
    }
  }

  if (!uid) {
    return (
      <main className="max-w-xl mx-auto p-6 mt-6 bg-white rounded-2xl shadow">
        <h1 className="text-2xl font-bold">Edit Profile</h1>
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
        <h1 className="text-2xl font-bold">Edit Profile</h1>
        <Link href="/profile" className="underline">Cancel</Link>
      </div>

      <form onSubmit={save} className="space-y-4">
        <label className="block">
          <span className="text-sm">Full name</span>
          <input
            value={form.name || ""}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            className="mt-1 w-full border rounded-xl p-2"
            placeholder="e.g., Mike Anderson"
            required
          />
        </label>

        <label className="block">
          <span className="text-sm">WhatsApp username</span>
          <input
            value={form.whatsapp || ""}
            onChange={(e) => setForm((f) => ({ ...f, whatsapp: e.target.value }))}
            className="mt-1 w-full border rounded-xl p-2"
            placeholder="e.g., mike.anderson"
          />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block">
            <span className="text-sm">Singles rating</span>
            <select
              value={String(form.singlesRating || "")}
              onChange={(e) => setForm((f) => ({ ...f, singlesRating: e.target.value }))}
              className="mt-1 w-full border rounded-xl p-2"
            >
              <option value="">—</option>
              {RATINGS.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-sm">Doubles rating</span>
            <select
              value={String(form.doublesRating || "")}
              onChange={(e) => setForm((f) => ({ ...f, doublesRating: e.target.value }))}
              className="mt-1 w-full border rounded-xl p-2"
            >
              <option value="">—</option>
              {RATINGS.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </label>
        </div>

        <label className="block">
          <span className="text-sm">Bio (optional)</span>
          <textarea
            value={form.bio || ""}
            onChange={(e) => setForm((f) => ({ ...f, bio: e.target.value }))}
            className="mt-1 w-full border rounded-xl p-2"
            rows={3}
            placeholder="Short intro, preferred times, etc."
          />
        </label>

        {ok && <p className="text-sm text-green-700">{ok}</p>}
        {err && <p className="text-sm text-red-600">{err}</p>}

        <div className="flex gap-2">
          <button
            disabled={saving}
            className="px-4 py-2 rounded-xl shadow bg-gray-900 text-white disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save"}
          </button>
          <Link
            href="/profile"
            className="px-4 py-2 rounded-xl border"
          >
            Cancel
          </Link>
        </div>
      </form>
    </main>
  );
}