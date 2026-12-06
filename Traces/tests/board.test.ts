// SPDX-License-Identifier: AGPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import { activityDays, buildBoard, courseColumns, courseStudents, median, studentKey } from '../src/core/classBoard';
import type { StoredSummary } from '../src/types';

const day = (y: number, m: number, d: number) => new Date(y, m - 1, d).getTime();

function summary(p: Partial<StoredSummary> & { docId: string; mainAuthor: string; group: string }): StoredSummary {
  return {
    title: `${p.mainAuthor} - ${p.group}`,
    kind: 'document',
    authors: 1,
    activeSeconds: 1800,
    sessions: 2,
    days: 2,
    words: 400,
    progressivePct: 90,
    bulkPct: 10,
    bulkCount: 0,
    deletionPct: 5,
    lastDaySharePct: 50,
    firstEdit: day(2026, 11, 2),
    lastEdit: day(2026, 11, 4),
    coverage: 'complete',
    analyzedAt: 1,
    ...p,
  } as StoredSummary;
}

describe('Traces — Tauler de la classe', () => {
  const all: Record<string, StoredSummary> = {
    a1: summary({ docId: 'a1', mainAuthor: 'Àlex Puig', group: 'Revolució', courseId: 'C1', courseName: '4t A', taskId: 'T1', analyzedAt: 10, firstEdit: day(2026, 10, 1) }),
    b1: summary({ docId: 'b1', mainAuthor: 'Bruna Soler', group: 'Revolució', courseId: 'C1', courseName: '4t A', taskId: 'T1', analyzedAt: 11, firstEdit: day(2026, 10, 2) }),
    a2: summary({ docId: 'a2', mainAuthor: 'alex puig', group: 'Imperialisme', courseId: 'C1', courseName: '4t A', taskId: 'T2', analyzedAt: 30, firstEdit: day(2026, 11, 1) }),
    solt: summary({ docId: 'solt', mainAuthor: 'Carla Vives', group: 'Redacció', analyzedAt: 99 }),
  };

  it('agrupa per curs i tasca, amb els cursos de Classroom primer', () => {
    const board = buildBoard(all);
    expect(board.map((c) => c.key)).toEqual(['C1', '']);
    expect(board[0].name).toBe('4t A');
    expect(board[0].tasks.map((t) => t.title)).toEqual(['Imperialisme', 'Revolució']);
    expect(board[0].tasks[1].rows).toHaveLength(2);
  });

  it('ordena les columnes del curs per data i reconeix el mateix alumne', () => {
    const course = buildBoard(all)[0];
    expect(courseColumns(course).map((t) => t.title)).toEqual(['Revolució', 'Imperialisme']);
    const students = courseStudents(course, 'ca');
    expect(students.map((s) => s.name)).toEqual(['Àlex Puig', 'Bruna Soler']);
    expect(students[0].byTask.size).toBe(2);
    expect(studentKey(' ÀLEX   Puig ')).toBe('alex puig');
  });

  it('calcula els dies del calendari i la mediana', () => {
    const rows = [
      summary({ docId: 'x', mainAuthor: 'X', group: 'G', dayMinutes: { [day(2026, 11, 2)]: 30, [day(2026, 11, 5)]: 10 } }),
    ];
    const days = activityDays(rows, [day(2026, 11, 6)]);
    expect(days).toHaveLength(5);
    expect(days[0]).toBe(day(2026, 11, 2));
    expect(days[4]).toBe(day(2026, 11, 6));
    expect(median([5, 1, 3])).toBe(3);
    expect(median([1, 2, 3, 4])).toBe(3);
    expect(median([])).toBe(0);
  });
});

describe('Traces — Treballs en grup al tauler', () => {
  it('posa tots els membres del grup a la graella i prefereix el treball propi', () => {
    const all: Record<string, StoredSummary> = {
      g: summary({
        docId: 'g', mainAuthor: 'Martí Vila', group: 'Projecte', courseId: 'C1', taskId: 'T1', analyzedAt: 5,
        authors: 3, authorShares: [{ name: 'Martí Vila', pct: 85 }, { name: 'Nora Bensaid', pct: 12 }, { name: 'Pau Roca', pct: 3 }],
      }),
      p: summary({ docId: 'p', mainAuthor: 'Pau Roca', group: 'Projecte', courseId: 'C1', taskId: 'T1', analyzedAt: 1 }),
    };
    const course = buildBoard(all)[0];
    const students = courseStudents(course, 'ca');
    expect(students.map((s) => s.name)).toEqual(['Martí Vila', 'Nora Bensaid', 'Pau Roca']);
    const key = course.tasks[0].key;
    expect(students[1].byTask.get(key)?.docId).toBe('g');
    expect(students[2].byTask.get(key)?.docId).toBe('p');
  });
});
