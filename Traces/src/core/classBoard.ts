// SPDX-License-Identifier: AGPL-3.0-or-later
import type { StoredSummary } from '../types';

/**
 * Organitza els resums desats de la classe per cursos i tasques per al tauler:
 * tasques d'un curs, graella alumne × tasca i calendari d'activitat.
 */

export interface BoardTask {
  key: string;
  title: string;
  rows: StoredSummary[];
  /** Darrera anàlisi de la tasca (per ordenar-les). */
  latest: number;
  /** Primera edició de la tasca (per ordenar les columnes del curs). */
  firstEdit: number;
}

export interface BoardCourse {
  /** Identificador de Classroom ('' = treballs sense curs conegut). */
  key: string;
  name: string;
  tasks: BoardTask[];
  latest: number;
}

export interface CourseStudent {
  key: string;
  name: string;
  byTask: Map<string, StoredSummary>;
}

const DAY_MS = 86_400_000;

export function studentKey(name: string): string {
  return name.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

function taskKeyOf(s: StoredSummary): string {
  return s.courseId && s.taskId ? `t:${s.courseId}:${s.taskId}` : `g:${s.courseId ?? ''}:${s.group}`;
}

function mostCommon(values: string[]): string {
  const count = new Map<string, number>();
  for (const v of values) if (v) count.set(v, (count.get(v) ?? 0) + 1);
  let best = '';
  let bestN = 0;
  for (const [v, n] of count) {
    if (n > bestN) {
      best = v;
      bestN = n;
    }
  }
  return best;
}

/** Cursos amb les seves tasques, del més recent al més antic. */
export function buildBoard(all: Record<string, StoredSummary>): BoardCourse[] {
  const courses = new Map<string, Map<string, StoredSummary[]>>();
  for (const s of Object.values(all)) {
    const ck = s.courseId ?? '';
    const tasks = courses.get(ck) ?? new Map<string, StoredSummary[]>();
    const tk = taskKeyOf(s);
    tasks.set(tk, [...(tasks.get(tk) ?? []), s]);
    courses.set(ck, tasks);
  }

  const list: BoardCourse[] = [];
  for (const [ck, taskMap] of courses) {
    const tasks: BoardTask[] = [];
    const names: string[] = [];
    for (const [tk, rows] of taskMap) {
      for (const r of rows) if (r.courseName) names.push(r.courseName);
      const edits = rows.map((r) => r.firstEdit).filter((v): v is number => typeof v === 'number');
      tasks.push({
        key: tk,
        title: mostCommon(rows.map((r) => r.group)) || rows[0].title,
        rows,
        latest: Math.max(...rows.map((r) => r.analyzedAt)),
        firstEdit: edits.length ? Math.min(...edits) : Math.min(...rows.map((r) => r.analyzedAt)),
      });
    }
    tasks.sort((a, b) => b.latest - a.latest);
    list.push({ key: ck, name: mostCommon(names), tasks, latest: Math.max(...tasks.map((t) => t.latest)) });
  }
  // Els cursos de Classroom primer (el més recent a dalt); els treballs solts, al final
  return list.sort((a, b) => (a.key === '' ? 1 : 0) - (b.key === '' ? 1 : 0) || b.latest - a.latest);
}

/** Tasques del curs en ordre cronològic (columnes de la graella). */
export function courseColumns(course: BoardCourse): BoardTask[] {
  return [...course.tasks].sort((a, b) => a.firstEdit - b.firstEdit);
}

function nameQuality(name: string): number {
  return (name.match(/\p{Lu}/gu)?.length ?? 0) * 2 + (name.match(/[^\x20-\x7e]/g)?.length ?? 0);
}

/** Percentatge mínim del text final per comptar com a membre d'un treball en grup. */
export const GROUP_MIN_PCT = 10;

/** Noms de les persones que han fet el treball: l'autor principal i, en grup, qui hi ha aportat prou text. */
export function participants(r: StoredSummary): string[] {
  const main = studentKey(r.mainAuthor);
  const others = (r.authorShares ?? [])
    .filter((x) => x.pct >= GROUP_MIN_PCT && studentKey(x.name) !== main)
    .map((x) => x.name);
  return [r.mainAuthor, ...others];
}

/**
 * Alumnes del curs amb el treball de cada tasca. En els treballs en grup hi surten tots els membres.
 * Si n'hi ha més d'un, es prefereix el treball propi (autor principal) i després el més recent.
 */
export function courseStudents(course: BoardCourse, locale?: string): CourseStudent[] {
  const map = new Map<string, CourseStudent>();
  for (const task of course.tasks) {
    for (const r of task.rows) {
      for (const name of participants(r)) {
        const key = studentKey(name);
        const st = map.get(key) ?? { key, name, byTask: new Map<string, StoredSummary>() };
        // Si el nom apareix escrit de maneres diferents, es mostra la més ben escrita (majúscules i accents)
        if (nameQuality(name) > nameQuality(st.name)) st.name = name;
        const prev = st.byTask.get(task.key);
        const isMain = (x: StoredSummary) => studentKey(x.mainAuthor) === key;
        if (!prev || (isMain(r) && !isMain(prev)) || (isMain(r) === isMain(prev) && prev.analyzedAt < r.analyzedAt)) {
          st.byTask.set(task.key, r);
        }
        map.set(key, st);
      }
    }
  }
  return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name, locale));
}

/** Dies (mitjanit local) des del primer dia treballat fins a l'últim, com a màxim `maxDays`. */
export function activityDays(rows: StoredSummary[], extra: number[] = [], maxDays = 42): number[] {
  const stamps: number[] = [...extra];
  for (const r of rows) for (const k of Object.keys(r.dayMinutes ?? {})) stamps.push(Number(k));
  const valid = stamps.filter((v) => Number.isFinite(v) && v > 0);
  if (!valid.length) return [];
  const startOf = (ts: number) => {
    const d = new Date(ts);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  };
  const last = startOf(Math.max(...valid));
  let first = startOf(Math.min(...valid));
  const days: number[] = [];
  // Es compta per dates i no per mil·lisegons, per no fallar els dies de canvi d'hora
  const cursor = new Date(last);
  while (days.length < maxDays) {
    const ts = cursor.getTime();
    days.unshift(ts);
    if (ts <= first) break;
    cursor.setDate(cursor.getDate() - 1);
  }
  first = days[0];
  return days.filter((d) => d >= first && d <= last + DAY_MS);
}

/** Mediana d'una llista de nombres (0 si és buida). */
export function median(values: number[]): number {
  if (!values.length) return 0;
  const v = [...values].sort((x, y) => x - y);
  const mid = Math.floor(v.length / 2);
  return v.length % 2 ? v[mid] : Math.round((v[mid - 1] + v[mid]) / 2);
}
