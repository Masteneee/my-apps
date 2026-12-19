"use client";
// Home: my courses, and a form to add one.

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { Course } from "@/lib/study";
import { loadOverview, type Overview } from "@/lib/study/overview";
import { NO_PROGRESS } from "@/lib/study/progress";
import { useAuth } from "./AuthProvider";
import { EmptyPage } from "./EmptyPage";
import { FirstSteps } from "./FirstSteps";
import { ProgressRing } from "./ProgressRing";
import { SkeletonPage } from "./Skeleton";
import { TodayPlan } from "./TodayPlan";
import { buttonPrimary, card, input, label } from "./ui";
import { useStudy } from "./useStudy";
import { useToday } from "./useToday";

export function CoursesView() {
  const { ready, store } = useStudy();
  const { user } = useAuth();
  const [courses, setCourses] = useState<Course[] | null>(null);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  // Today's plan + each course's progress ring, loaded in one pass.
  const [overview, setOverview] = useState<Overview | null>(null);
  // Changes at midnight if the page is still open: the plan below then reloads.
  const today = useToday();

  const reload = useCallback(async () => {
    if (store) setCourses(await store.listCourses());
  }, [store]);

  // Load once the store is ready. The state is set in .then (after the data
  // arrives), never directly in the effect, as React recommends.
  useEffect(() => {
    if (!store) return;
    let cancelled = false;
    store
      .listCourses()
      .then((list) => !cancelled && setCourses(list))
      .catch((e: Error) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [store]);

  // Every time the list of courses changes (first load, a new course) or the
  // day changes, load the overview again.
  useEffect(() => {
    if (!store || !courses) return;
    let cancelled = false;
    loadOverview(store, courses, today)
      .then((o) => !cancelled && setOverview(o))
      .catch(() => !cancelled && setOverview({ decks: [], progress: {} })); // the list still shows, without rings
    return () => {
      cancelled = true;
    };
  }, [store, courses, today]);

  async function add(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!store) return;
    setError(null);
    try {
      await store.createCourse({ name, code });
      setName("");
      setCode("");
      await reload();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  if (!ready || courses === null) return <SkeletonPage label="Chargement de tes cours" />;

  return (
    <div className="space-y-6">
      {/* Waits for the overview, so the ticks are right from the first frame. */}
      {overview && <FirstSteps userId={user?.id ?? "invite"} courses={courses} overview={overview} />}
      {store && overview && <TodayPlan store={store} courses={courses} decks={overview.decks} today={today} />}
      <h1 className="text-3xl font-bold">Mes cours</h1>
      {courses.length === 0 ? (
        <EmptyPage picture="notebook" title="Ton cahier est vide">
          Ajoute ton premier cours juste en dessous, par exemple « Calcul intégral ». Ensuite, tu y mettras des paquets de cartes.
        </EmptyPage>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {courses.map((course) => (
            <li key={course.id}>
              <Link href={`/cours/${course.id}`} className={`${card} block hover:border-accent`}>
                <span className="block font-display text-lg font-semibold">{course.name}</span>
                {course.code && <span className="text-sm text-muted">{course.code}</span>}
                {/* The ring appears once the overview has loaded; until then a faint empty one. */}
                <span className="mt-3 block">
                  <ProgressRing progress={overview?.progress[course.id] ?? NO_PROGRESS} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {/* id: "Ajoute un cours" in the first steps links here. scroll-mt keeps it clear of the top bar. */}
      <form id="ajouter-cours" onSubmit={add} className={`${card} scroll-mt-24 space-y-3`}>
        <h2 className="font-semibold">Ajouter un cours</h2>
        <div>
          <label htmlFor="course-name" className={label}>Nom</label>
          <input id="course-name" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder="Calcul intégral" className={input} />
        </div>
        <div>
          <label htmlFor="course-code" className={label}>Code <span className="font-normal text-muted">(facultatif)</span></label>
          <input id="course-code" maxLength={20} value={code} onChange={(e) => setCode(e.target.value)} placeholder="201-NYB-05" className={input} />
        </div>
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <button type="submit" className={buttonPrimary}>Ajouter</button>
      </form>
    </div>
  );
}
