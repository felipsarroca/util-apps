// SPDX-License-Identifier: AGPL-3.0-or-later
import type { WorkDay } from '../../types';
import { formatDuration } from '../../core/exporters';
import { intlLocale, t, tn } from '../../i18n';

interface DayStripProps {
  days: WorkDay[];
  deadline?: number | null;
}

const DAY_MS = 24 * 3600_000;

function startOfDay(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function longDate(ts: number): string {
  return new Date(ts).toLocaleDateString(intlLocale(), { weekday: 'long', day: 'numeric', month: 'long' });
}

function dayLabel(ts: number): string {
  const d = new Date(ts);
  return `${d.getDate()}/${d.getMonth() + 1}`;
}

/** Franja de dies: una columna per dia, alçada segons el temps actiu. */
export function DayStrip({ days, deadline }: DayStripProps) {
  if (days.length === 0) return null;

  const byDay = new Map(days.map((d) => [d.dayStart, d]));
  let first = days[0].dayStart;
  let last = days[days.length - 1].dayStart;
  const deadlineDay = deadline ? startOfDay(deadline) : null;
  if (deadlineDay !== null) {
    if (deadlineDay > last && (deadlineDay - first) / DAY_MS <= 30) last = deadlineDay;
    if (deadlineDay < first && (last - deadlineDay) / DAY_MS <= 30) first = deadlineDay;
  }

  // Calendari continu si és curt; si no, només els dies amb activitat
  const span = Math.round((last - first) / DAY_MS) + 1;
  const slots: number[] = [];
  if (span <= 24) {
    for (let t = first; t <= last + 1000; t = startOfDay(t + DAY_MS + 3 * 3600_000)) slots.push(t);
  } else {
    slots.push(...days.map((d) => d.dayStart));
  }

  const max = Math.max(60, ...days.map((d) => d.activeSeconds));

  return (
    <div className="day-strip" role="img" aria-label={t('days_aria', { n: days.length })}>
      {slots.map((ts) => {
        const d = byDay.get(ts);
        const h = d ? Math.max(10, Math.round((d.activeSeconds / max) * 100)) : 0;
        const isDeadline = deadlineDay === ts;
        const late = deadline && d && ts > deadlineDay!;
        return (
          <div
            key={ts}
            className={`day-col ${isDeadline ? 'day-deadline' : ''}`}
            title={
              d
                ? `${longDate(ts)}: ${formatDuration(d.activeSeconds)}, ${tn('sessions', d.sessions)}${
                    d.bulkCount ? `, ${t('day_pasted', { n: d.bulkCount })}` : ''
                  }`
                : `${longDate(ts)}: ${t('day_no_activity')}`
            }
          >
            <div className="day-bar-area">
              {d && (
                <div
                  className={`day-bar ${d.bulkCount ? 'day-bar-bulk' : ''} ${late ? 'day-bar-late' : ''}`}
                  style={{ height: `${h}%` }}
                />
              )}
            </div>
            <span className="day-label tabular">{dayLabel(ts)}</span>
          </div>
        );
      })}
    </div>
  );
}
