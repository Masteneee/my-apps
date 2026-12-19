"use client";
// The /friends page: add a friend by username, answer requests, see your
// friends, and your shared streaks (in SharedStreaksSection).
// Every button calls the friends store, then reloads the page's data.

import Link from "next/link";
import { useState } from "react";
import { getDemoFriendTools, getFriendsStore, type FriendshipView } from "@/lib/friends";
import { DEMO_FRIEND } from "@/lib/friends/demo-friend";
import { friendName, nudges, nudgeText } from "@/lib/friends/shared-streaks";
import { buttonPrimary, buttonSecondary, card, input, label } from "../ui";
import { useRequireAccount } from "../useRequireAccount";
import { SharedStreaksSection } from "./SharedStreaksSection";
import { smallButton, useAction } from "./useAction";
import { useFriendsData, type FriendsData } from "./useFriendsData";
import { SkeletonPage } from "@/components/Skeleton";
import { EmptyNote } from "@/components/EmptyNote";
import { useAnnounce } from "../useAnnounce";

export function FriendsView() {
  const { ready, user } = useRequireAccount();
  const { loaded, reload } = useFriendsData(ready && user ? user.id : null);

  if (!ready || !loaded) return <SkeletonPage />;

  if (loaded.error !== null) {
    return (
      <div className={card}>
        <p>{loaded.error}</p>
        <button type="button" onClick={reload} className={`mt-4 ${buttonSecondary}`}>
          Try again
        </button>
      </div>
    );
  }

  return <Friends data={loaded.data} reload={reload} />;
}

function Friends({ data, reload }: { data: FriendsData; reload: () => void }) {
  const accepted = data.friendships.filter((f) => f.status === "accepted");
  const incoming = data.friendships.filter((f) => f.status === "pending" && f.direction === "incoming");
  const outgoing = data.friendships.filter((f) => f.status === "pending" && f.direction === "outgoing");
  const myTurn = nudges(data.summaries);
  // Review fix: the friend-requests section disappears with its last request,
  // and its own live region would go with it (so "You and Sam are now friends"
  // was never read). This region always stays on the page.
  const { announce, region } = useAnnounce();

  return (
    <div className="space-y-5">
      {region}
      <header>
        <h1 className="text-2xl font-semibold">Friends</h1>

      </header>

      {/* The gentle nudge. In-app only: no notifications. */}
      {myTurn.length > 0 && (
        <section className={`${card} border-accent`} aria-labelledby="your-turn">
          <h2 id="your-turn" className="font-semibold">
            Your turn
          </h2>
          <ul className="mt-1 space-y-1 text-sm">
            {myTurn.map(({ view }) => (
              <li key={view.id}>{nudgeText(friendName(view.friend), view.habit_name)}</li>
            ))}
          </ul>
          <Link href="/checkin" className={`mt-3 ${buttonPrimary}`}>
            Open my check-in
          </Link>
        </section>
      )}

      <SharedStreaksSection data={data} friends={accepted} reload={reload} />

      <AddFriend reload={reload} />

      {incoming.length > 0 && <IncomingRequests requests={incoming} reload={reload} announce={announce} />}

      <FriendList friends={accepted} outgoing={outgoing} reload={reload} />

      <DemoFriendCard hasSam={accepted.some((f) => f.friend.id === DEMO_FRIEND.id)} reload={reload} />

      <p className="text-xs text-muted">Friends only see your name and the habits you share. Never your mood or journal.</p>
    </div>
  );
}

function AddFriend({ reload }: { reload: () => void }) {
  const [username, setUsername] = useState("");
  const [sent, setSent] = useState<string | null>(null);
  const { busy, error, run } = useAction(reload);
  // "Request sent to sam" is read out once (the line below used to appear
  // together with its text, which screen readers often skip).
  const { announce, region } = useAnnounce();

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSent(null);
    const ok = await run(async () => {
      const r = await getFriendsStore().sendFriendRequest(username);
      // "accepted" right away: they had already asked you (or it's demo Sam).
      const text = r.status === "accepted" ? `You and ${r.friend.username} are now friends.` : `Request sent to ${r.friend.username}.`;
      setSent(text);
      announce(text);
    });
    if (ok) setUsername("");
    // Not found, or a typo: back to the box, which now says it's invalid.
    else document.getElementById("friend-username")?.focus();
  }

  return (
    <section className={card} aria-labelledby="add-friend">
      {region}
      <h2 id="add-friend" className="font-semibold">
        Add a friend
      </h2>
      <form onSubmit={handleSubmit} className="mt-2 space-y-3">
        <label className={label}>
          Their username
          <input
            id="friend-username"
            className={input}
            autoComplete="off"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "add-friend-error" : undefined}
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            placeholder="e.g. sam_demo"
          />
        </label>
        <button type="submit" disabled={busy} className={buttonPrimary}>
          Send request
        </button>
      </form>
      {error && (
        // No role="alert": the focus goes to the box, which reads this error
        // through aria-describedby (with both, it was read twice).
        <p id="add-friend-error" className="mt-2 text-sm text-danger">
          {error}
        </p>
      )}
      {sent && (
        <p className="mt-2 text-sm text-muted">
          {sent}
        </p>
      )}
    </section>
  );
}

function IncomingRequests({ requests, reload, announce }: { requests: FriendshipView[]; reload: () => void; announce: (text: string) => void }) {
  // The page's announce, not this section's own (see Friends above).
  const { busy, error, run } = useAction(reload, announce);
  const friends = getFriendsStore();
  // The row (and its buttons) disappears once answered. The focus goes to
  // this list's heading, or to "Your friends" when it was the last request.
  const focus = requests.length > 1 ? "requests" : "friend-list";
  return (
    <section className={card} aria-labelledby="requests">
      <h2 id="requests" tabIndex={-1} className="font-semibold">
        Friend requests
      </h2>
      <ul className="mt-2 divide-y divide-line">
        {requests.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center gap-2 py-2">
            <span className="min-w-0 flex-1 truncate">
              <strong>{friendName(r.friend)}</strong> <span className="text-sm text-muted">@{r.friend.username}</span>
            </span>
            {/* aria-label: "Accept Sam", not "Accept" once per request. */}
            <button
              type="button"
              disabled={busy}
              aria-label={`Accept ${friendName(r.friend)}`}
              onClick={() => run(() => friends.respondToFriendRequest(r.id, true), { said: `You and ${friendName(r.friend)} are now friends.`, focus })}
              className={smallButton}
            >
              Accept
            </button>
            <button
              type="button"
              disabled={busy}
              aria-label={`Decline ${friendName(r.friend)}`}
              onClick={() => run(() => friends.respondToFriendRequest(r.id, false), { said: `Declined ${friendName(r.friend)}'s request.`, focus })}
              className={smallButton}
            >
              Decline
            </button>
          </li>
        ))}
      </ul>
      {error && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      )}
    </section>
  );
}

function FriendList({ friends, outgoing, reload }: { friends: FriendshipView[]; outgoing: FriendshipView[]; reload: () => void }) {
  const { busy, error, run, region } = useAction(reload);
  const store = getFriendsStore();

  function remove(f: FriendshipView) {
    // A real "are you sure?": unfriending also ends your shared streaks.
    if (!window.confirm(`Remove ${friendName(f.friend)}? Your shared streaks with them end too.`)) return;
    run(() => store.removeFriendship(f.id), { said: `Removed ${friendName(f.friend)}.`, focus: "friend-list" });
  }

  return (
    <section className={card} aria-labelledby="friend-list">
      {region}
      <h2 id="friend-list" tabIndex={-1} className="font-semibold">
        Your friends
      </h2>
      {friends.length === 0 && outgoing.length === 0 && (
        <EmptyNote picture="cups">No friends yet. Add someone by their username above to share a streak.</EmptyNote>
      )}
      <ul className="mt-2 divide-y divide-line">
        {friends.map((f) => (
          <li key={f.id} className="flex items-center gap-2 py-2">
            <span className="min-w-0 flex-1 truncate">
              <strong>{friendName(f.friend)}</strong> <span className="text-sm text-muted">@{f.friend.username}</span>
            </span>
            <button type="button" disabled={busy} aria-label={`Remove ${friendName(f.friend)}`} onClick={() => remove(f)} className={smallButton}>
              Remove
            </button>
          </li>
        ))}
        {outgoing.map((f) => (
          <li key={f.id} className="flex items-center gap-2 py-2">
            <span className="min-w-0 flex-1 truncate text-muted">@{f.friend.username}: waiting for them to accept</span>
            <button
              type="button"
              disabled={busy}
              aria-label={`Cancel your request to @${f.friend.username}`}
              onClick={() => run(() => store.removeFriendship(f.id), { said: `Request to @${f.friend.username} cancelled.`, focus: "friend-list" })}
              className={smallButton}
            >
              Cancel
            </button>
          </li>
        ))}
      </ul>
      {error && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      )}
    </section>
  );
}

/** Demo mode only: a pretend friend, so you can try all this in one browser. */
function DemoFriendCard({ hasSam, reload }: { hasSam: boolean; reload: () => void }) {
  const tools = getDemoFriendTools();
  const { busy, error, run, region } = useAction(reload);
  if (!tools) return null; // Supabase mode: real friends only

  return (
    <section className={`${card} border-dashed`} aria-labelledby="demo-friend">
      {region}
      <h2 id="demo-friend" className="font-semibold">
        Demo mode: a pretend friend
      </h2>
      <p className="mt-1 text-sm text-muted">
        <strong>Sam</strong> is a pretend friend who says yes to everything.
      </p>
      <div className="mt-3 space-y-2">
        {/* One button whose words change (not two buttons swapped): it stays the
            same element, so it keeps the keyboard focus after the first press.
            Review fix: aria-disabled, not disabled. A truly disabled button
            drops the focus to the page while it waits; this one keeps it and
            simply ignores presses while busy. */}
        <button
          type="button"
          aria-disabled={busy || undefined}
          onClick={() => {
            if (busy) return;
            return hasSam
              ? run(() => tools.demoFriendChecksInToday(), { said: "Sam checked in today." })
              : run(() => tools.addDemoFriend(), { said: "Sam is now your friend." });
          }}
          className={`${buttonSecondary} aria-disabled:opacity-50`}
        >
          {hasSam ? "Sam checks in today" : "Add Sam, a demo friend"}
        </button>
      </div>
      <p className="mt-2 text-xs text-muted">
        To see Sam&apos;s side, log out and log in as <code>{DEMO_FRIEND.email}</code> / <code>{DEMO_FRIEND.password}</code>.
      </p>
      {error && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      )}
    </section>
  );
}
