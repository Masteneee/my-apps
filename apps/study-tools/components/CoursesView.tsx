"use client";
// Home: my courses, and a form to add one.

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { Course } from "@/lib/study";
import { TodayPlan } from "./TodayPlan";
import { buttonPrimary, card, input, label } from "./ui";
import { useStudy } from "./useStudy";

export function CoursesView() {
  const { ready, store } = useStudy();
  const [courses, setCourses] = useState<Course[] | null>(null);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);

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

  if (!ready || courses === null) return <p className="text-muted">Chargement...</p>;

  return (
    <div className="space-y-6">
      {store && <TodayPlan store={store} courses={courses} />}
      <h1 className="text-2xl font-semibold">Mes cours</h1>
      {courses.length === 0 ? (
        <p className="text-muted">Aucun cours pour l&apos;instant. Ajoute ton premier ci-dessous.</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {courses.map((course) => (
            <li key={course.id}>
              <Link href={`/cours/${course.id}`} className={`${card} block hover:border-accent`}>
                <span className="block font-semibold">{course.name}</span>
                {course.code && <span className="text-sm text-muted">{course.code}</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={add} className={`${card} space-y-3`}>
        <h2 className="font-semibold">Ajouter un cours</h2>
        <div>
          <label htmlFor="course-name" className={label}>Nom</label>
          <input id="course-name" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder="Calcul intégral" className={input} />
        </div>
        <div>
          <label htmlFor="course-code" className={label}>Code <span className="font-normal text-muted">(facultatif)</span></label>
          <input id="course-code" maxLength={20} value={code} onChange={(e) => setCode(e.target.value)} placeholder="201-NYB-05" className={input} />
        </div>
        {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
        <button type="submit" className={buttonPrimary}>Ajouter</button>
      </form>
    </div>
  );
}
