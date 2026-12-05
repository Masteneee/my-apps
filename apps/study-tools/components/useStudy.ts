"use client";
// For pages that need a signed-in user: sends you to /connexion otherwise,
// and gives the study store for YOUR account.

import { useRouter } from "next/navigation";
import { useEffect, useMemo } from "react";
import { getStudyStore } from "@/lib/study";
import { useAuth } from "./AuthProvider";

export function useStudy() {
  const router = useRouter();
  const { status, user } = useAuth();
  useEffect(() => {
    if (status === "signed-out") router.replace("/connexion");
  }, [status, router]);
  // useMemo: make the store once per account, not on every render.
  const store = useMemo(() => (user ? getStudyStore(user.id) : null), [user]);
  return { ready: status === "signed-in" && store !== null, store };
}
