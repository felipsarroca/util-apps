// SPDX-License-Identifier: AGPL-3.0-or-later
import { useEffect, useMemo, useState } from 'react';
import type { StoredSummary } from '../types';
import { CLASS_STORAGE_KEY, loadClassSummaries, loadDueMaps } from '../core/classStore';
import {
  activityDays,
  buildBoard,
  courseColumns,
  courseStudents,
  median,
  type BoardCourse,
  type BoardTask,
} from '../core/classBoard';
import { findDueDateInText, parseLooseDate } from '../core/dates';
import { exportClassCsv, formatDuration, formatShortDate, shareTitle } from '../core/exporters';
import { Icon } from '../ui/components/Icon';
import { Rich } from '../ui/rich';
import { intlLocale, loadStoredLang, t, tn, type MsgKey } from '../i18n';

type View = 'task' | 'course';
type Metric = 'time' | 'written' | 'pasted';
type SortKey =
  | 'mainAuthor'
  | 'activeSeconds'
  | 'days'
  | 'sessions'
  | 'words'
  | 'progressivePct'
  | 'bulkPct'
  | 'lastDaySharePct'
  | 'lastEdit';

/** Rampa seqüencial blava (de poc a molt) i rampa taronja per al text enganxat. */
const BLUE = ['#cce3fd', '#9dc8f7', '#6aabf1', '#338ced', '#1b64be', '#0e3d7e'];
const BLUE_LIGHT = ['#e8f1fd', '#cce3fd', '#b6d5f8', '#9dc8f7', '#84b9f3'];
const ORANGE_LIGHT = ['#fef3e6', '#fde3c4', '#fcd09c', '#f9b874', '#f59e4c'];
const EMPTY_CELL = '#f1f5f9';
/** Llindars de minuts per dia del calendari d'activitat. */
const HEAT_STEPS = [1, 15, 30, 60, 120, 180];
const DAY_MS = 86_400_000;

function heatColor(min: number): string {
  if (!min) return EMPTY_CELL;
  let i = 0;
  while (i < HEAT_STEPS.length - 1 && min >= HEAT_STEPS[i + 1]) i++;
  return BLUE[i];
}

function lightRamp(ramp: string[], value: number, max: number): string {
  if (max <= 0) return ramp[0];
  const i = Math.min(ramp.length - 1, Math.floor((value / max) * ramp.length));
  return ramp[Math.max(0, i)];
}

function openUrl(url?: string) {
  if (url) window.open(url, '_blank', 'noopener');
}

function dueOf(rows: StoredSummary[], maps: { auto: Record<string, { text: string }>; manual: Record<string, number> }): number | null {
  const found = new Map<number, number>();
  for (const r of rows) {
    const manual = maps.manual[r.docId];
    const text = maps.auto[r.docId]?.text;
    const ts = manual ?? (text ? findDueDateInText(text) ?? parseLooseDate(text) : null);
    if (ts) found.set(ts, (found.get(ts) ?? 0) + 1);
  }
  let best: number | null = null;
  let n = 0;
  for (const [ts, c] of found) {
    if (c > n) {
      best = ts;
      n = c;
    }
  }
  return best;
}

export function DashboardApp() {
  const [all, setAll] = useState<Record<string, StoredSummary> | null>(null);
  const [dueMaps, setDueMaps] = useState<{ auto: Record<string, { text: string }>; manual: Record<string, number> }>({
    auto: {},
    manual: {},
  });
  const [, setLangReady] = useState(false);
  const [view, setView] = useState<View>('task');
  const [courseKey, setCourseKey] = useState<string | null>(null);
  const [taskKey, setTaskKey] = useState<string | null>(null);
  const [metric, setMetric] = useState<Metric>('time');
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: 'mainAuthor', dir: 1 });

  useEffect(() => {
    const refresh = () => {
      void loadClassSummaries().then(setAll);
      void loadDueMaps().then(setDueMaps);
    };
    void loadStoredLang().then(() => {
      document.title = `${t('board_title')} · Traces`;
      setLangReady(true);
    });
    refresh();
    if (typeof chrome === 'undefined' || !chrome.storage?.onChanged) return;
    const onChange = (changes: Record<string, unknown>, area: string) => {
      if (area === 'local' && Object.keys(changes).some((k) => k === CLASS_STORAGE_KEY || k.startsWith('traces_due'))) refresh();
    };
    chrome.storage.onChanged.addListener(onChange);
    return () => chrome.storage.onChanged.removeListener(onChange);
  }, []);

  const courses = useMemo(() => buildBoard(all ?? {}), [all]);
  const course: BoardCourse | undefined = courses.find((c) => c.key === courseKey) ?? courses[0];
  const task: BoardTask | undefined = course?.tasks.find((tk) => tk.key === taskKey) ?? course?.tasks[0];
  const courseLabel = (c: BoardCourse) => (c.key === '' ? t('board_no_course') : c.name || t('board_course_unnamed'));

  if (all === null) return <div className="db-status" />;

  return (
    <div className="db-shell">
      <header className="db-bar">
        <div className="db-brand">
          <img src="icons/icon32.png" width={24} height={24} alt="" />
          <h1>{t('board_title')}</h1>
        </div>
        {courses.length > 0 && (
          <div className="db-controls">
            <label className="db-field">
              <span>{t('board_course')}</span>
              <select
                value={course?.key ?? ''}
                onChange={(e) => {
                  setCourseKey(e.target.value);
                  setTaskKey(null);
                }}
              >
                {courses.map((c) => (
                  <option key={c.key || '-'} value={c.key}>
                    {courseLabel(c)}
                  </option>
                ))}
              </select>
            </label>
            <div className="db-seg" role="tablist">
              {(['task', 'course'] as View[]).map((v) => (
                <button
                  key={v}
                  type="button"
                  role="tab"
                  aria-selected={view === v}
                  className={view === v ? 'db-seg-on' : ''}
                  onClick={() => setView(v)}
                >
                  {t(v === 'task' ? 'board_view_task' : 'board_view_course')}
                </button>
              ))}
            </div>
            {view === 'task' && course && (
              <label className="db-field db-field-grow">
                <span>{t('task')}</span>
                <select value={task?.key ?? ''} onChange={(e) => setTaskKey(e.target.value)}>
                  {course.tasks.map((tk) => (
                    <option key={tk.key} value={tk.key}>
                      {tk.title}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        )}
      </header>

      <main className="db-main">
        {!course ? (
          <div className="db-card db-empty">
            <Icon name="table" size={26} />
            <p>
              <Rich text={t('class_empty')} />
            </p>
          </div>
        ) : view === 'task' && task ? (
          <TaskView task={task} due={dueOf(task.rows, dueMaps)} sort={sort} onSort={setSort} />
        ) : (
          <CourseView course={course} metric={metric} onMetric={setMetric} />
        )}
        <p className="db-privacy">{t('class_privacy')}</p>
      </main>

      <footer className="db-footer">
        <a href="https://ja.cat/felipsarroca" target="_blank" rel="noopener noreferrer">
          Felip Sarroca
        </a>
        {' · '}
        <a href="https://github.com/felipsarroca/util-apps/blob/main/Traces/LICENSE" target="_blank" rel="noopener noreferrer">
          AGPLv3
        </a>
        {' · '}
        <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/deed.ca" target="_blank" rel="noopener noreferrer">
          CC BY-NC-SA 4.0
        </a>
        {' · '}
        <a href="https://github.com/felipsarroca/util-apps/issues/new?template=traces.yml" target="_blank" rel="noopener noreferrer">
          {t('link_suggestions')}
        </a>
      </footer>
    </div>
  );
}

/* ───────────────────────── Vista d'una tasca ───────────────────────── */

function TaskView({
  task,
  due,
  sort,
  onSort,
}: {
  task: BoardTask;
  due: number | null;
  sort: { key: SortKey; dir: 1 | -1 };
  onSort: (s: { key: SortKey; dir: 1 | -1 }) => void;
}) {
  const rows = task.rows;
  const medTime = median(rows.map((r) => r.activeSeconds));
  const textRows = rows.filter((r) => r.kind !== 'spreadsheet');
  const manyPasted = textRows.filter((r) => r.bulkPct >= 55).length;
  const lastDay = rows.filter((r) => r.lastDaySharePct >= 80).length;

  return (
    <>
      <section className="db-kpis" aria-label={task.title}>
        <Kpi label={t('board_kpi_works')} value={String(rows.length)} />
        <Kpi label={t('board_kpi_time')} value={formatDuration(medTime)} />
        <Kpi label={t('board_kpi_pasted')} value={textRows.length ? String(manyPasted) : '—'} tone={manyPasted ? 'warn' : undefined} />
        <Kpi label={t('board_kpi_last_day')} value={String(lastDay)} tone={lastDay ? 'warn' : undefined} />
      </section>

      <div className="db-grid">
        <Heatmap rows={rows} due={due} />
        {textRows.length > 0 && <Scatter rows={textRows} />}
      </div>

      <DetailTable rows={rows} task={task} sort={sort} onSort={onSort} />
    </>
  );
}

function Kpi({ label, value, tone }: { label: string; value: string; tone?: 'warn' }) {
  return (
    <div className={`db-kpi ${tone === 'warn' ? 'db-kpi-warn' : ''}`}>
      <span className="db-kpi-value tabular">{value}</span>
      <span className="db-kpi-label">{label}</span>
    </div>
  );
}

function Heatmap({ rows, due }: { rows: StoredSummary[]; due: number | null }) {
  const dueDay = due ? new Date(new Date(due).setHours(0, 0, 0, 0)).getTime() : null;
  const days = activityDays(rows, dueDay ? [dueDay] : []);
  const sorted = [...rows].sort((a, b) => a.mainAuthor.localeCompare(b.mainAuthor, intlLocale()));
  const hasData = rows.some((r) => r.dayMinutes && Object.keys(r.dayMinutes).length > 0);
  const weekday = (ts: number) => new Date(ts).toLocaleDateString(intlLocale(), { weekday: 'narrow' });

  return (
    <section className="db-card db-heat-card">
      <div className="db-card-head">
        <h2>{t('board_heat_title')}</h2>
        <p>{t('board_heat_sub')}</p>
      </div>
      {!hasData || days.length === 0 ? (
        <p className="db-muted">{t('board_heat_none')}</p>
      ) : (
        <>
          <div className="db-scroll">
            <table className="db-heat">
              <thead>
                <tr>
                  <th className="db-sticky" />
                  {days.map((d) => {
                    const date = new Date(d);
                    const wk = date.getDay() === 0 || date.getDay() === 6;
                    const isDue = dueDay !== null && Math.abs(d - dueDay) < DAY_MS / 2;
                    return (
                      <th
                        key={d}
                        className={`db-day ${wk ? 'db-weekend' : ''} ${isDue ? 'db-due-head' : ''}`}
                        title={`${formatShortDate(d)}${isDue ? ` · ${t('board_due')}` : ''}`}
                      >
                        <span className="db-day-w">{weekday(d)}</span>
                        <span className="tabular">{date.getDate()}</span>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {sorted.map((r) => (
                  <tr key={r.docId}>
                    <th className="db-sticky db-name" scope="row">
                      <button type="button" className="db-link" onClick={() => openUrl(r.url)} title={r.title}>
                        {r.mainAuthor}
                      </button>
                    </th>
                    {days.map((d) => {
                      const min = r.dayMinutes?.[String(d)] ?? 0;
                      const isDue = dueDay !== null && Math.abs(d - dueDay) < DAY_MS / 2;
                      return (
                        <td key={d} className={isDue ? 'db-due-col' : ''}>
                          <span
                            className="db-cell"
                            style={{ background: heatColor(min) }}
                            title={`${r.mainAuthor} · ${formatShortDate(d)} · ${min ? t('board_minutes', { n: min }) : '0'}`}
                          />
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="db-legend">
            <span>{t('board_less')}</span>
            {[EMPTY_CELL, ...BLUE].map((c, i) => (
              <span
                key={c}
                className="db-cell db-cell-legend"
                style={{ background: c }}
                title={i === 0 ? '0' : i < HEAT_STEPS.length ? `≥ ${HEAT_STEPS[i - 1]} min` : `≥ ${HEAT_STEPS[HEAT_STEPS.length - 1]} min`}
              />
            ))}
            <span>{t('board_more')}</span>
            {dueDay !== null && (
              <span className="db-legend-due">
                <span className="db-due-swatch" /> {t('board_due')}
              </span>
            )}
          </div>
        </>
      )}
    </section>
  );
}

function niceMax(v: number): number {
  const steps = [30, 60, 90, 120, 180, 240, 360, 480, 600, 900, 1200];
  return steps.find((s) => s >= v) ?? Math.ceil(v / 600) * 600;
}

function Scatter({ rows }: { rows: StoredSummary[] }) {
  const W = 560;
  const H = 300;
  const pad = { l: 46, r: 16, t: 14, b: 40 };
  const minutes = rows.map((r) => r.activeSeconds / 60);
  const xMax = niceMax(Math.max(10, ...minutes));
  const med = median(minutes);
  const x = (m: number) => pad.l + (Math.min(m, xMax) / xMax) * (W - pad.l - pad.r);
  const y = (p: number) => pad.t + (1 - p / 100) * (H - pad.t - pad.b);
  const xTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(f * xMax));
  const firstName = (n: string) => n.split(/\s+/)[0];
  // Etiquetes directes només als treballs que criden l'atenció (com a màxim sis), sense trepitjar-se
  const labels = new Map<string, { x: number; y: number; anchor: 'start' | 'end' | 'middle' }>();
  {
    const boxes: Array<{ x0: number; y0: number; x1: number; y1: number }> = rows.map((r) => {
      const cx = x(r.activeSeconds / 60);
      const cy = y(r.bulkPct);
      return { x0: cx - 6, y0: cy - 6, x1: cx + 6, y1: cy + 6 };
    });
    const hits = (b: { x0: number; y0: number; x1: number; y1: number }) =>
      b.x0 < pad.l || b.x1 > W - pad.r || b.y0 < pad.t || b.y1 > H - pad.b ||
      boxes.some((o) => b.x0 < o.x1 && b.x1 > o.x0 && b.y0 < o.y1 && b.y1 > o.y0);
    const candidates = rows
      .filter((r) => r.bulkPct >= 55 || (med > 0 && r.activeSeconds / 60 < med / 3))
      .sort((a, b) => b.bulkPct - a.bulkPct)
      .slice(0, 6);
    for (const r of candidates) {
      const cx = x(r.activeSeconds / 60);
      const cy = y(r.bulkPct);
      const w = firstName(r.mainAuthor).length * 6.3 + 2;
      const options = [
        { x: cx + 9, y: cy + 4, anchor: 'start' as const, b: { x0: cx + 8, y0: cy - 7, x1: cx + 9 + w, y1: cy + 6 } },
        { x: cx - 9, y: cy + 4, anchor: 'end' as const, b: { x0: cx - 9 - w, y0: cy - 7, x1: cx - 8, y1: cy + 6 } },
        { x: cx, y: cy - 10, anchor: 'middle' as const, b: { x0: cx - w / 2, y0: cy - 21, x1: cx + w / 2, y1: cy - 8 } },
        { x: cx, y: cy + 19, anchor: 'middle' as const, b: { x0: cx - w / 2, y0: cy + 8, x1: cx + w / 2, y1: cy + 21 } },
      ];
      const ok = options.find((o) => !hits(o.b));
      if (ok) {
        labels.set(r.docId, { x: ok.x, y: ok.y, anchor: ok.anchor });
        boxes.push(ok.b);
      }
    }
  }

  return (
    <section className="db-card">
      <div className="db-card-head">
        <h2>{t('board_scatter_title')}</h2>
        <p>{t('board_scatter_sub')}</p>
      </div>
      <svg className="db-scatter" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={t('board_scatter_title')}>
        <rect x={pad.l} y={pad.t} width={(x(med) - pad.l)} height={y(55) - pad.t} className="db-zone" />
        {[0, 25, 50, 75, 100].map((p) => (
          <g key={p}>
            <line x1={pad.l} x2={W - pad.r} y1={y(p)} y2={y(p)} className="db-gridline" />
            <text x={pad.l - 8} y={y(p) + 4} className="db-tick" textAnchor="end">
              {p}
            </text>
          </g>
        ))}
        {xTicks.map((m) => (
          <text key={m} x={x(m)} y={H - pad.b + 16} className="db-tick" textAnchor="middle">
            {m}
          </text>
        ))}
        <line x1={x(med)} x2={x(med)} y1={pad.t} y2={H - pad.b} className="db-medline" />
        <text x={x(med) + 4} y={pad.t + 10} className="db-tick">
          {t('board_median')}
        </text>
        <text x={(W + pad.l) / 2} y={H - 6} className="db-axis" textAnchor="middle">
          {t('board_axis_time')}
        </text>
        <text x={12} y={(H - pad.b + pad.t) / 2} className="db-axis" textAnchor="middle" transform={`rotate(-90 12 ${(H - pad.b + pad.t) / 2})`}>
          {t('board_axis_pasted')}
        </text>
        {rows.map((r) => {
          const cx = x(r.activeSeconds / 60);
          const cy = y(r.bulkPct);
          return (
            <g key={r.docId} className="db-dot" onClick={() => openUrl(r.url)}>
              <title>{`${r.mainAuthor} · ${formatDuration(r.activeSeconds)} · ${r.bulkPct} %`}</title>
              <circle cx={cx} cy={cy} r={12} className="db-dot-hit" />
              <circle cx={cx} cy={cy} r={5.5} className="db-dot-mark" />
              {labels.has(r.docId) && (
                <text x={labels.get(r.docId)!.x} y={labels.get(r.docId)!.y} textAnchor={labels.get(r.docId)!.anchor} className="db-dot-label">
                  {firstName(r.mainAuthor)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </section>
  );
}

const COLUMNS: { key: SortKey; label: MsgKey }[] = [
  { key: 'mainAuthor', label: 'col_student' },
  { key: 'activeSeconds', label: 'col_time' },
  { key: 'days', label: 'col_days' },
  { key: 'sessions', label: 'col_sessions' },
  { key: 'words', label: 'col_words' },
  { key: 'progressivePct', label: 'col_written' },
  { key: 'bulkPct', label: 'col_pasted' },
  { key: 'lastDaySharePct', label: 'col_last_day' },
  { key: 'lastEdit', label: 'col_last_edit' },
];

function DetailTable({
  rows,
  task,
  sort,
  onSort,
}: {
  rows: StoredSummary[];
  task: BoardTask;
  sort: { key: SortKey; dir: 1 | -1 };
  onSort: (s: { key: SortKey; dir: 1 | -1 }) => void;
}) {
  const sorted = useMemo(
    () =>
      [...rows].sort((a, b) => {
        const va = a[sort.key] ?? 0;
        const vb = b[sort.key] ?? 0;
        if (typeof va === 'string' && typeof vb === 'string') return va.localeCompare(vb, intlLocale()) * sort.dir;
        return ((va as number) - (vb as number)) * sort.dir;
      }),
    [rows, sort]
  );
  const medTime = median(rows.map((r) => r.activeSeconds));

  return (
    <section className="db-card">
      <div className="db-card-head db-card-head-row">
        <h2>{t('board_table_title')}</h2>
        <button type="button" className="db-btn" onClick={() => exportClassCsv(sorted, task.title)}>
          <Icon name="download" size={14} /> CSV
        </button>
      </div>
      <div className="db-scroll">
        <table className="db-table">
          <thead>
            <tr>
              {COLUMNS.map((c) => (
                <th key={c.key} aria-sort={sort.key === c.key ? (sort.dir === 1 ? 'ascending' : 'descending') : undefined}>
                  <button
                    type="button"
                    onClick={() =>
                      onSort({
                        key: c.key,
                        dir: sort.key === c.key ? ((-sort.dir) as 1 | -1) : c.key === 'mainAuthor' ? 1 : -1,
                      })
                    }
                  >
                    {t(c.label)}
                    {sort.key === c.key ? (sort.dir === 1 ? ' ▲' : ' ▼') : ''}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sorted.map((r) => (
              <tr key={r.docId}>
                <td className="db-name">
                  <button type="button" className="db-link" onClick={() => openUrl(r.url)} title={r.title}>
                    {r.mainAuthor}
                  </button>
                  {r.authors > 1 && (
                    <span className="db-muted db-group" title={shareTitle(r)}>
                      {' '}
                      <Icon name="users" size={12} /> +{r.authors - 1}
                    </span>
                  )}
                </td>
                <td className={`tabular ${medTime && r.activeSeconds < medTime / 3 ? 'db-flag' : ''}`}>
                  {formatDuration(r.activeSeconds)}
                </td>
                <td className="tabular">{r.days}</td>
                <td className="tabular">{r.sessions}</td>
                <td className="tabular">{r.kind === 'spreadsheet' ? '—' : r.words}</td>
                <td className="tabular">{r.kind === 'spreadsheet' ? '—' : `${r.progressivePct} %`}</td>
                <td className={`tabular ${r.bulkPct >= 55 ? 'db-flag' : r.bulkPct >= 20 ? 'db-mild' : ''}`}>
                  {r.kind === 'spreadsheet' ? r.bulkCount : `${r.bulkPct} %`}
                </td>
                <td className={`tabular ${r.lastDaySharePct >= 80 ? 'db-mild' : ''}`}>{r.lastDaySharePct} %</td>
                <td className="tabular">{r.lastEdit ? formatShortDate(r.lastEdit) : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="db-muted db-foot">
        {tn('works', rows.length)} · {formatShortDate(task.latest)}
      </p>
    </section>
  );
}

/* ───────────────────────── Vista de tot el curs ───────────────────────── */

function CourseView({ course, metric, onMetric }: { course: BoardCourse; metric: Metric; onMetric: (m: Metric) => void }) {
  const columns = useMemo(() => courseColumns(course), [course]);
  const students = useMemo(() => courseStudents(course, intlLocale()), [course]);
  const maxMin = Math.max(1, ...course.tasks.flatMap((tk) => tk.rows.map((r) => r.activeSeconds / 60)));

  const cell = (r: StoredSummary | undefined) => {
    if (!r) return { text: '·', bg: undefined as string | undefined, cls: 'db-mx-missing' };
    if (metric === 'time') return { text: formatDuration(r.activeSeconds), bg: lightRamp(BLUE_LIGHT, r.activeSeconds / 60, maxMin), cls: '' };
    if (r.kind === 'spreadsheet') return { text: '—', bg: EMPTY_CELL, cls: '' };
    if (metric === 'written') return { text: `${r.progressivePct} %`, bg: lightRamp(BLUE_LIGHT, r.progressivePct, 100), cls: '' };
    return { text: `${r.bulkPct} %`, bg: lightRamp(ORANGE_LIGHT, r.bulkPct, 100), cls: r.bulkPct >= 55 ? 'db-mx-strong' : '' };
  };

  return (
    <section className="db-card">
      <div className="db-card-head db-card-head-row">
        <div>
          <h2>{t('board_matrix_title')}</h2>
          <p>{t('board_matrix_sub')}</p>
        </div>
        <div className="db-seg" role="group" aria-label={t('board_metric')}>
          {(['time', 'written', 'pasted'] as Metric[]).map((m) => (
            <button key={m} type="button" className={metric === m ? 'db-seg-on' : ''} aria-pressed={metric === m} onClick={() => onMetric(m)}>
              {t(`board_metric_${m}` as MsgKey)}
            </button>
          ))}
        </div>
      </div>

      {course.key === '' && (
        <p className="db-hint">
          <Rich text={t('board_course_hint')} />
        </p>
      )}

      <div className="db-scroll">
        <table className="db-matrix">
          <thead>
            <tr>
              <th className="db-sticky" />
              {columns.map((tk) => (
                <th key={tk.key} className="db-mx-head" title={tk.title}>
                  <span>{tk.title}</span>
                </th>
              ))}
              <th className="db-mx-head db-mx-total">{t('board_tasks')}</th>
              <th className="db-mx-head db-mx-total">{t('board_total')}</th>
            </tr>
          </thead>
          <tbody>
            {students.map((st) => {
              const done = columns.filter((tk) => st.byTask.has(tk.key));
              const total = done.reduce((acc, tk) => acc + (st.byTask.get(tk.key)?.activeSeconds ?? 0), 0);
              return (
                <tr key={st.key}>
                  <th className="db-sticky db-name" scope="row">
                    {st.name}
                  </th>
                  {columns.map((tk) => {
                    const r = st.byTask.get(tk.key);
                    const c = cell(r);
                    return (
                      <td key={tk.key}>
                        <button
                          type="button"
                          className={`db-mx-cell tabular ${c.cls}`}
                          style={c.bg ? { background: c.bg } : undefined}
                          disabled={!r?.url}
                          onClick={() => openUrl(r?.url)}
                          title={
                            r
                              ? `${st.name} · ${tk.title}\n${formatDuration(r.activeSeconds)} · ${t('col_written')} ${r.progressivePct} % · ${t('col_pasted')} ${r.bulkPct} %${r.authors > 1 ? `\n${shareTitle(r)}` : ''}`
                              : `${st.name} · ${tk.title}\n${t('board_missing')}`
                          }
                        >
                          {c.text}
                          {r && r.authors > 1 && <Icon name="users" size={11} className="db-mx-group" />}
                        </button>
                      </td>
                    );
                  })}
                  <td className="tabular db-mx-sum">
                    {done.length}/{columns.length}
                  </td>
                  <td className="tabular db-mx-sum">{total ? formatDuration(total) : '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="db-legend">
        <span className="db-mx-cell db-mx-missing db-mx-legend">·</span> {t('board_missing')}
        <span className="db-legend-due">
          <Icon name="users" size={12} /> {t('group_work')}
        </span>
      </div>
    </section>
  );
}
