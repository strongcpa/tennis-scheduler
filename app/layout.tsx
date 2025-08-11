// app/layout.tsx
"use client";

import "./globals.css";
import { ReactNode, useEffect, useState } from "react";
import Link from "next/link";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { auth, db } from "@/lib/firebase";
import { doc, getDoc } from "firebase/firestore";

type Profile = {
  name?: string;
  singlesRating?: number | string;
  doublesRating?: number | string;
  whatsapp?: string;
};

export default function RootLayout({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<Profile | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        try {
          const snap = await getDoc(doc(db, "users", u.uid));
          setProfile(snap.exists() ? (snap.data() as Profile) : {});
        } catch {
          setProfile({});
        }
      } else {
        setProfile(null);
      }
    });
    return () => unsub();
  }, []);

  async function handleSignOut() {
    await signOut(auth);
    window.location.href = "/auth";
  }

  return (
    <html lang="en">
      <head>
        {/* Critical for iOS Safari layout and zoom behavior */}
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, viewport-fit=cover, maximum-scale=1"
        />
      </head>
      <body>
        {/* Sticky header with safe-area padding */}
        <header className="bg-white/95 backdrop-blur sticky top-0 z-50 border-b">
          <div className="max-w-6xl mx-auto px-4 py-3 pt-[calc(0.75rem+env(safe-area-inset-top))]">
            <div className="flex justify-between items-center gap-2">
              <div className="flex items-center gap-3 overflow-x-auto whitespace-nowrap [-webkit-overflow-scrolling:touch]">
                <Link href="/" className="font-bold text-lg">
                  🎾 Tennis Scheduler
                </Link>
                {user && (
                  <>
                    <Link href="/matches" className="underline">
                      Matches
                    </Link>
                    <Link href="/matches/new" className="underline">
                      New Match
                    </Link>
                  </>
                )}
              </div>

              <div className="flex items-center gap-2">
                {user ? (
                  <>
                    <span className="hidden sm:inline text-sm text-gray-600">
                      {user.displayName || user.email}
                    </span>
                    <button
                      onClick={handleSignOut}
                      className="px-3 py-1 rounded bg-red-500 text-white text-sm"
                    >
                      Sign Out
                    </button>
                  </>
                ) : (
                  <Link
                    href="/auth"
                    className="px-3 py-1 rounded bg-blue-600 text-white text-sm"
                  >
                    Log In
                  </Link>
                )}
              </div>
            </div>

            {user && (
              <div className="mt-2 text-sm text-gray-700 flex flex-wrap items-center gap-2">
                <span className="font-medium">Name:</span>
                {/* Make the name a link to the edit profile page */}
                <Link
                  href="/profile/edit"
                  className="underline text-blue-700 hover:text-blue-900"
                  aria-label="Edit my profile"
                >
                  {profile?.name || user.displayName || "—"}
                </Link>
                <span className="text-gray-300">|</span>
                <span className="font-medium">Singles:</span>
                <span>{profile?.singlesRating ?? "—"}</span>
              </div>
            )}
          </div>
        </header>

        {/* Safe-area padding at bottom for iOS home indicator */}
        <main className="p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          {children}
        </main>
      </body>
    </html>
  );
}