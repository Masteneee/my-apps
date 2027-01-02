"use client";
// The focus page: a timer linked to a course, then stats.
//
// Where things live:
// - The running timer is kept in localStorage, so a page refresh (or closing
//   the tab by accident) doesn't lose it. The clock is always computed from
//   the saved end time, never by counting ticks, so it stays right even if
//   the browser slows the page down in the background.
// - Finished sessions are saved in the study store (database or demo).
// - While a timer runs, the page tells the Shorts blocker extension (if it's
//   installed) with sendFocusSignal, so it can block more sites.

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Course, FocusSession } from "@/lib/study";
import {
  BREAK_MINUTES,
  cleanTimer,
  endSentence,
  finishPlan,
  focusStreak,
  formatClock,
  formatDuration,
  isOver,
  minutesThisWeek,
  msLeft,
  progressFraction,
  sessionFrom,
  startSentence,
  startTimer,
  type FocusTimer,
  type TimerKind,
} from "@/lib/study/focus";
import { sendFocusSignal } from "@/lib/study/focus-signal";
import { useToday } from "./useToday";
import { useAuth } from "./AuthProvider";
import { SlotPlanner } from "./SlotPlanner";
import { buttonPrimary, buttonSecondary, card, input, label, link } from "./ui";
import { useStudy } from "./useStudy";
import { SkeletonPage } from "./Skeleton";
import { EmptyPage } from "./EmptyPage";
import { focusSoon, useAnnounce } from "./useAnnounce";

/** What the page shows after a timer stops. */
type Ended = { kind: TimerKind; minutes: number; completed: boolean };

const HISTORY_DAYS = 400; // enough for the "best streak" without loading forever
const SIGNAL_EVERY_MS = 20_000; // re-tell the extension now and then (it may load after us)

export function FocusView({ initialCourseId }: { initialCourseId: string | null }) {
  const { ready, store } = useStudy();
  const { user } = useAuth();
  const storageKey = user ? `study-tools:focus-timer:${user.id}` : null;

  const [courses, setCourses] = useState<Course[]>([]);
  const [sessions, setSessions] = useState<FocusSession[]>([]);
  const [courseId, setCourseId] = useState<string | null>(initialCourseId);
  const [timer, setTimer] = useState<FocusTimer | null>(null);
  const [now, setNow] = useState(() => Date.now());
  // The date for the week's stats and the streak. Not taken from `now`, which
  // only ticks while a timer runs: an idle page left open past midnight kept
  // yesterday's date.
  const today = useToday();
  const [ended, setEnded] = useState<Ended | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  // Stops a timer from being saved twice (the tick and a click can race).
  const finishing = useRef(false);
  // True when the running timer really is in localStorage (written by start(),
  // or read back from it). False if the browser refused to store it.
  const persisted = useRef(false);
  // Says "Minuterie lancée", "Minuterie terminée" once (the clock itself is silent).
  const { announce, region } = useAnnounce();

  const loadSessions = useCallback(async () => {
    if (!store) return;
    const since = new Date(Date.now() - HISTORY_DAYS * 86_400_000).toISOString();
    setSessions(await store.listFocusSessions(since));
  }, [store]);

  // Saves what was done, forgets the timer, and tells the extension it's over.
  const finish = useCallback(
    async (t: FocusTimer, atMs: number) => {
      if (!store || finishing.current) return;
      finishing.current = true;
      // Page open in two tabs? Both show the same timer and both reach 0:00.
      // The first one saves the session and removes the timer from storage.
      // So if storage is now EMPTY, this tab must NOT save it again: before
      // this check, every session was counted twice. If another tab started a
      // NEW timer instead, this session still counts (see finishPlan).
      const plan = storageKey
        ? finishPlan(safeRead(storageKey), t, persisted.current)
        : { save: true, clear: false };
      const doneElsewhere = !plan.save;
      let session = doneElsewhere ? null : sessionFrom(t, atMs);
      setTimer(null);
      persisted.current = false;
      if (storageKey && plan.clear) safeRemove(storageKey);
      sendFocusSignal(null);
      // Done elsewhere: no message here, the stats below reload with what the other tab saved.
      if (!doneElsewhere) {
        const end = { kind: t.kind, minutes: session?.minutes ?? 0, completed: session?.completed ?? false };
        setEnded(end);
        announce(endSentence(end));
      }
      // The running clock (and its "Arrêter" button) disappears. If the focus
      // was in it, or already lost, it goes to the start box instead.
      const active = document.activeElement;
      if (!active || active === document.body || document.getElementById("running")?.contains(active)) focusSoon("start-box");
      try {
        // The course was deleted while the clock ran: the minutes still count, without a course.
        if (session?.courseId && !(await store.getCourse(session.courseId))) session = { ...session, courseId: null };
        if (session) await store.recordFocusSession(session);
        await loadSessions();
      } catch (e) {
        setError((e as Error).message);
      } finally {
        finishing.current = false;
      }
    },
    [store, storageKey, loadSessions, announce],
  );

  // First load: courses, past sessions, and a timer left running earlier.
  // `cancelled` guards against a late answer: if you leave the page (or the
  // account changes) before the data arrives, the cleanup sets it to true and
  // the old answer is thrown away instead of filling a page that's gone.
  useEffect(() => {
    if (!store || !storageKey) return;
    let cancelled = false;
    (async () => {
      const [list] = await Promise.all([store.listCourses(), loadSessions()]);
      if (cancelled) return;
      setCourses(list);
      // A course in the link (?cours=...) that isn't yours is ignored.
      // The function form (c) => ... reads the CURRENT value, not the one from when
      // this effect started.
      setCourseId((c) => (c && list.some((x) => x.id === c) ? c : null));
      const saved = cleanTimer(safeRead(storageKey), Date.now());
      if (saved) persisted.current = true; // it came from storage
      if (saved && isOver(saved, Date.now())) await finish(saved, saved.endsAt);
      else if (saved) {
        setTimer(saved);
        setCourseId(saved.courseId);
      }
      setLoaded(true);
    })().catch((e: Error) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [store, storageKey, loadSessions, finish]);

  // While a timer runs: tick every second, end it at zero, show the time in
  // the tab title, and keep the extension informed.
  useEffect(() => {
    if (!timer) return;
    sendFocusSignal(timer.endsAt);
    const title = document.title;
    let lastSignal = Date.now();
    const id = window.setInterval(() => {
      const t = Date.now();
      setNow(t);
      document.title = `${formatClock(msLeft(timer, t))} · Concentration`;
      if (t - lastSignal > SIGNAL_EVERY_MS) {
        sendFocusSignal(timer.endsAt);
        lastSignal = t;
      }
      if (isOver(timer, t)) finish(timer, timer.endsAt);
    }, 1000);
    // Cleanup: runs when the timer stops or changes (timer is in the dependency
    // list), so the old ticking is stopped and the tab gets its normal title back.
    return () => {
      window.clearInterval(id);
      document.title = title;
    };
  }, [timer, finish]);

  function start(kind: TimerKind) {
    if (!storageKey) return;
    const t = startTimer(kind, courseId, Date.now());
    persisted.current = safeWrite(storageKey, t);
    setError(null);
    setEnded(null);
    setNow(t.startedAt);
    setTimer(t);
    announce(startSentence(kind));
    // The start buttons disappear: the focus goes to the running clock.
    focusSoon("running");
  }

  if (!ready || !loaded) return <SkeletonPage label="Chargement de la minuterie" />;

  const courseName = (id: string | null) => (id === null ? "Sans cours" : courses.find((c) => c.id === id)?.name ?? "Cours supprimé");

  return (
    <div className="space-y-6">
      {region}
      <div>
        <Link href="/" className={`${link} text-sm`}>← Mes cours</Link>
        <h1 className="mt-2 text-2xl font-semibold">Concentration</h1>
      </div>

      {timer ? (
        <Running timer={timer} now={now} courseName={courseName(timer.courseId)} onStop={() => finish(timer, Date.now())} />
      ) : (
        // id + tabIndex -1: the focus comes here when a timer ends.
        <section id="start-box" tabIndex={-1} className={`${card} space-y-4`} aria-labelledby="start-title">
          <h2 id="start-title" className="sr-only">Commencer</h2>
          {ended && <EndedMessage ended={ended} onStart={start} />}
          <div>
            <label htmlFor="focus-course" className={label}>Sur quel cours ?</label>
            <select
              id="focus-course"
              className={input}
              value={courseId ?? ""}
              onChange={(e) => setCourseId(e.target.value === "" ? null : e.target.value)}
            >
              <option value="">Aucun cours en particulier</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          {!ended && (
            <p className="text-sm text-muted">Cinq minutes, c&apos;est tout.</p>
          )}
          <button type="button" className={buttonPrimary} onClick={() => start("start5")}>Juste 5 minutes</button>
          <button type="button" className={buttonSecondary} onClick={() => start("pomodoro")}>Pomodoro · 25 minutes</button>
        </section>
      )}

      {error && <p role="alert" className="text-sm text-danger">{error}</p>}

      <Stats sessions={sessions} today={today} courseName={courseName} />

      {store && <SlotPlanner store={store} courses={courses} />}
    </div>
  );
}

function Running(props: { timer: FocusTimer; now: number; courseName: string; onStop: () => void }) {
  const left = msLeft(props.timer, props.now);
  return (
    // tabIndex -1: the focus comes here when a timer starts. Its name is the
    // clock (aria-labelledby), so the time left is read when it gets the focus.
    <section id="running" tabIndex={-1} className={`${card} space-y-4 text-center`} aria-labelledby="clock">
      <p className="text-sm text-muted">{props.courseName}</p>
      {/* Very large digits in Bitter (font-display), readable from across the desk.
          tabular-nums: every digit has the same width, so the clock doesn't wobble.
          leading-none: no extra space above and below such big text. */}
      <p id="clock" className="font-display text-7xl leading-none font-semibold tabular-nums sm:text-8xl" aria-live="off">{formatClock(left)}</p>
      {/* The red margin line, used as a progress line: it fills as the time passes.
          Decoration only (the digits say the same), so screen readers skip it. */}
      <div className="timer-bar" aria-hidden="true">
        <span style={{ transform: `scaleX(${progressFraction(props.timer, props.now)})` }} />
      </div>
      <p className="text-sm text-muted">Téléphone loin, un seul onglet. Le temps s&apos;enregistre tout seul.</p>
      <button type="button" className={buttonSecondary} onClick={props.onStop}>Arrêter</button>
    </section>
  );
}

// What this box says is also read out once by announce(endSentence(...)) in
// finish(), so it has no role="status" of its own (it would be read twice).
function EndedMessage({ ended, onStart }: { ended: Ended; onStart: (kind: TimerKind) => void }) {
  // After "Juste 5 minutes": the whole point is to offer to keep going.
  if (ended.completed && ended.kind === "start5") {
    return (
      <div className="space-y-3">
        <p className="font-semibold">5 minutes de faites. Le plus dur est passé.</p>
        <p className="text-sm text-muted">Tu continues 20 minutes ? Ça fait un pomodoro complet.</p>
        <button type="button" className={buttonPrimary} onClick={() => onStart("more20")}>Continuer 20 minutes</button>
      </div>
    );
  }
  if (ended.completed) {
    return (
      <div className="space-y-1">
        <p className="font-semibold">Bravo, {ended.minutes} minutes de concentration.</p>
        <p className="text-sm text-muted">Prends une pause de {BREAK_MINUTES} minutes : lève-toi, bois de l&apos;eau. Ensuite, on repart si tu veux.</p>
      </div>
    );
  }
  return (
    <p className="text-sm">
      {ended.minutes > 0
        ? `${ended.minutes} minute${ended.minutes === 1 ? "" : "s"} de faite${ended.minutes === 1 ? "" : "s"}. C'est compté.`
        : "Moins d'une minute : rien d'enregistré. Pas grave, ça arrive."}
    </p>
  );
}

function Stats({ sessions, today, courseName }: { sessions: FocusSession[]; today: string; courseName: (id: string | null) => string }) {
  const streak = focusStreak(sessions, today);
  const week = minutesThisWeek(sessions, today);
  const biggest = week[0]?.minutes ?? 0;
  const total = week.reduce((sum, w) => sum + w.minutes, 0);
  return (
    <section className={`${card} space-y-4`} aria-labelledby="stats-title">
      <h2 id="stats-title" className="font-semibold">Ta semaine</h2>
      <p>
        {streak.current > 0 ? (
          <>
            <span className="font-semibold tabular-nums">{streak.current} jour{streak.current === 1 ? "" : "s"} de suite</span>
            {!streak.today && <span className="text-muted"> · une session aujourd&apos;hui garde la série</span>}
          </>
        ) : (
          <span className="text-muted">Pas de série en cours.</span>
        )}
        {streak.best > 1 && <span className="block text-sm text-muted">Record : {streak.best} jours</span>}
      </p>
      {week.length === 0 ? (
        <EmptyPage picture="clock" title="Rien encore cette semaine">
          Lance « Juste 5 minutes » : commencer, c&apos;est le plus dur. Le reste suit souvent.
        </EmptyPage>
      ) : (
        <>
          <ul className="space-y-2">
            {week.map((w) => (
              <li key={w.courseId ?? "none"}>
                <div className="flex justify-between gap-3 text-sm">
                  <span className="truncate">{courseName(w.courseId)}</span>
                  <span className="shrink-0 tabular-nums">{formatDuration(w.minutes)}</span>
                </div>
                {/* The bar's width compares each course to the biggest one this week. */}
                <div className="mt-1 h-2 rounded-full bg-accent-soft">
                  <div className="h-2 rounded-full bg-accent" style={{ width: `${Math.max(4, (w.minutes / biggest) * 100)}%` }} />
                </div>
              </li>
            ))}
          </ul>
          <p className="text-sm text-muted">Total : {formatDuration(total)}</p>
        </>
      )}
    </section>
  );
}

// localStorage can throw (private mode, storage full, blocked by settings):
// a broken storage must never break the page, so every access is wrapped.
function safeRead(key: string): unknown {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
/** Returns false if the browser refused to save it. */
function safeWrite(key: string, value: unknown): boolean {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    // The timer still works for this visit; it just won't survive a refresh.
    return false;
  }
}
function safeRemove(key: string) {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // nothing to do
  }
}
