"use client";
// The home page. What it shows depends on who is looking:
// - signed out       -> a short welcome with "Create an account" / "Log in"
// - no username yet  -> sent to /onboarding
// - signed in        -> "Today": the check-in card, the streaks card (which
//                       links to the weekly insights) and the friends card
//                       with the "your turn" nudge.

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { greetingFor, nameToShow } from "@/lib/home/greeting";
import { useAuth } from "./AuthProvider";
import { FriendsCard } from "./friends/FriendsCard";
import { SkyWindow } from "./SkyWindow";
import { FirstSteps } from "./FirstSteps";
import { checkinDoneDates } from "@/lib/streaks";
import { StreaksCard } from "./streaks/StreaksCard";
import { useStreakData } from "./streaks/useStreakData";
import { TodayCheckinCard } from "./TodayCheckinCard";
import { useTodayKey } from "./useTodayKey";
import { buttonPrimary, buttonSecondary, card } from "./ui";
import { SkeletonPage } from "@/components/Skeleton";

// What the daily check-in covers. Shown on the welcome screen.
const CHECKIN_PARTS = ["Mood", "Screen time", "3 gratitudes", "A short journal", "Your habits"];

export function HomeView() {
  const router = useRouter();
  const { status, profile, profileLoading, profileError, refreshProfile } = useAuth();
  const needsUsername = status === "signed-in" && !profileLoading && !profile && !profileError;
  // Changes when a new day starts while the app is open (see useTodayKey).
  const day = useTodayKey();

  // Redirects happen in an effect: we can't change page in the middle of drawing one.
  useEffect(() => {
    if (needsUsername) router.replace("/onboarding");
  }, [needsUsername, router]);

  if (status === "loading" || profileLoading || needsUsername) {
    return <SkeletonPage />;
  }

  if (status === "signed-out") return <Welcome />;

  if (!profile) {
    // Signed in, but the profile couldn't load (offline the very first time).
    return (
      <div className={card}>
        <p>{profileError}</p>
        <button type="button" onClick={refreshProfile} className={`mt-4 ${buttonSecondary}`}>
          Try again
        </button>
      </div>
    );
  }

  // The time and date come from this device's clock, in its own time zone.
  const now = new Date();
  const today = now.toLocaleDateString("en-CA", { weekday: "long", month: "long", day: "numeric" });

  return (
    <div className="space-y-5">
      <SkyWindow now={now} />
      <header>
        <p className="text-sm text-muted">{today}</p>
        {/* id + tabIndex -1: "Hide" on the first steps card sends the focus here. */}
        <h1 id="home-title" tabIndex={-1} className="mt-1 text-3xl font-semibold">
          {greetingFor(now.getHours())}, {nameToShow(profile)}
        </h1>
      </header>

      {/* key={day}: on a new day these cards start fresh and load the new day's data. */}
      <TodayCards key={day} userId={profile.id} />

      <FriendsCard key={day} />
    </div>
  );
}

// Its own component because a hook (useStreakData) can't be called after the
// early "return"s above. It loads your streak data ONCE and shares it with
// the first-steps card and the streaks card.
function TodayCards({ userId }: { userId: string }) {
  const { loaded } = useStreakData(true);
  const data = loaded?.data;
  return (
    <>
      {/* new Set() keeps each day once: a check-in plus two ticked habits is still one day. */}
      {data && (
        <FirstSteps
          userId={userId}
          checkinCount={new Set(checkinDoneDates(data.checkinDays, data.entries)).size}
          habitCount={data.habits.length}
        />
      )}
      <TodayCheckinCard />
      <StreaksCard loaded={loaded} />
    </>
  );
}

function Welcome() {
  return (
    <div className="space-y-6 pt-4">
      <div>
        <h1 className="text-3xl font-semibold leading-tight">Five calm minutes a day.</h1>
      </div>

      <ul className="flex flex-wrap gap-2" aria-label="What the check-in covers">
        {CHECKIN_PARTS.map((part) => (
          <li key={part} className="rounded-full bg-accent-soft px-3 py-1 text-sm text-accent">
            {part}
          </li>
        ))}
      </ul>

      <div className="space-y-3">
        <Link href="/signup" className={buttonPrimary}>
          Create an account
        </Link>
        <Link href="/login" className={buttonSecondary}>
          Log in
        </Link>
      </div>

      <p className="text-xs text-muted">
        Your journal is private: only you can ever read it.{" "}
        <Link href="/privacy" className="underline underline-offset-4">
          Privacy note
        </Link>
      </p>
    </div>
  );
}
