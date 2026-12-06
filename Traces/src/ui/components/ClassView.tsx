// SPDX-License-Identifier: AGPL-3.0-or-later
import { useEffect, useMemo, useState } from 'react';
import type { StoredSummary } from '../../types';
import { loadClassSummaries, removeClassSummaries } from '../../core/classStore';
import { exportClassCsv, formatDuration, formatShortDate, shareTitle } from '../../core/exporters';
import { Icon } from './Icon';
import { intlLocale, t, tn, type MsgKey } from '../../i18n';
import { Rich } from '../rich';
import { openExtensionPage } from '../../core/replayHandoff';

type SortKey = 'mainAuthor' | 'activeSeconds' | 'days' | 'progressivePct' | 'bulkPct' | 'lastDaySharePct';

const COLUMNS: { key: SortKey; label: MsgKey }[] = [
  { key: 'mainAuthor', label: 'col_student' },
  { key: 'activeSeconds', label: 'col_time' },
  { key: 'days', label: 'col_days' },
  { key: 'progressivePct', label: 'col_written' },
  { key: 'bulkPct', label: 'col_pasted' },
  { key: 'lastDaySharePct', label: 'col_last_day' },
];

interface ClassViewProps {
  onClose: () => void;
}

export function ClassView({ onClose }: ClassViewProps) {
  const [all, setAll] = useState<Record<string, StoredSummary>>({});
  const [group, setGroup] = useState<string>('');
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: 'mainAuthor', dir: 1 });
  const [confirmClear, setConfirmClear] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [onlyGroups, setOnlyGroups] = useState(false);

  useEffect(() => {
    const refresh = () => void loadClassSummaries().then(setAll);
    refresh();
    if (typeof chrome === 'undefined' || !chrome.runtime?.onMessage) return;
    const listener = (msg: { type?: string; done?: number; total?: number }) => {
      if (msg?.type !== 'TRACES_CLASS_UPDATED') return;
      refresh();
      if (typeof msg.done === 'number' && typeof msg.total === 'number') {
        setProgress(msg.done < msg.total ? { done: msg.done, total: msg.total } : null);
        // Amb el primer resultat, es mostra la tasca que s'està analitzant
        if (msg.done === 1) setGroup('');
      }
    };
    chrome.runtime.onMessage.addListener(listener);
    return () => chrome.runtime.onMessage.removeListener(listener);
  }, []);

  // Tasques ordenades per l'anàlisi més recent
  const groups = useMemo(() => {
    const latest = new Map<string, number>();
    for (const s of Object.values(all)) latest.set(s.group, Math.max(latest.get(s.group) ?? 0, s.analyzedAt));
    return Array.from(latest.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([g]) => g);
  }, [all]);

  const activeGroup = group && groups.includes(group) ? group : groups[0] ?? '';

  const groupCount = useMemo(
    () => Object.values(all).filter((s) => s.group === activeGroup && s.authors > 1).length,
    [all, activeGroup]
  );
  const showOnlyGroups = onlyGroups && groupCount > 0;

  const rows = useMemo(() => {
    const list = Object.values(all).filter((s) => s.group === activeGroup && (!showOnlyGroups || s.authors > 1));
    return list.sort((a, b) => {
      const va = a[sort.key];
      const vb = b[sort.key];
      if (typeof va === 'string' && typeof vb === 'string') return va.localeCompare(vb, intlLocale()) * sort.dir;
      return ((va as number) - (vb as number)) * sort.dir;
    });
  }, [all, activeGroup, sort, showOnlyGroups]);

  const median = (vals: number[]) => {
    if (!vals.length) return 0;
    const v = [...vals].sort((x, y) => x - y);
    return v[Math.floor(v.length / 2)];
  };
  const medTime = median(rows.map((r) => r.activeSeconds));

  return (
    <div className="tab-stack class-view">
      <div className="class-head">
        <button type="button" className="icon-btn" onClick={onClose} aria-label={t('back_to_analysis')} title={t('back')}>
          <Icon name="chevron-right" size={15} className="flip" />
        </button>
        <h2>{t('class_title')}</h2>
        <button
          type="button"
          className="icon-btn"
          onClick={() => void openExtensionPage('classe.html')}
          aria-label={t('board_open')}
          title={t('board_open')}
        >
          <Icon name="maximize" size={15} />
        </button>
        {groups.length > 0 && (
          <select value={activeGroup} onChange={(e) => setGroup(e.target.value)} aria-label={t('task')}>
            {groups.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        )}
      </div>

      {progress && (
        <div className="class-progress" role="status">
          <span className="tabular">{t('class_progress', { a: progress.done, b: progress.total })}</span>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${Math.round((progress.done / progress.total) * 100)}%` }} />
          </div>
        </div>
      )}

      {groupCount > 0 && (
        <label className="checkbox-row class-filter">
          <input type="checkbox" checked={showOnlyGroups} onChange={(e) => setOnlyGroups(e.target.checked)} />
          <span>{t('group_filter', { n: groupCount })}</span>
        </label>
      )}

      {rows.length === 0 ? (
        <div className="empty-card">
          <Icon name="table" size={22} />
          <p>
            <Rich text={t('class_empty')} />
          </p>
        </div>
      ) : (
        <>
          <div className="class-table-wrap">
            <table className="class-table">
              <thead>
                <tr>
                  {COLUMNS.map((c) => (
                    <th key={c.key} title={t(`${c.label}_title` as MsgKey)}>
                      <button
                        type="button"
                        onClick={() =>
                          setSort((s) => ({ key: c.key, dir: s.key === c.key ? ((-s.dir) as 1 | -1) : c.key === 'mainAuthor' ? 1 : -1 }))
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
                {rows.map((r) => (
                  <tr key={r.docId}>
                    <td className="cell-name">
                      {r.url ? (
                        <a href={r.url} target="_blank" rel="noopener noreferrer" title={r.title}>
                          {r.mainAuthor}
                        </a>
                      ) : (
                        <span title={r.title}>{r.mainAuthor}</span>
                      )}
                      {r.authors > 1 && (
                        <span className="cell-extra" title={shareTitle(r)}>
                          {' '}
                          <Icon name="users" size={11} /> +{r.authors - 1}
                        </span>
                      )}
                    </td>
                    <td className={`tabular ${medTime && r.activeSeconds < medTime / 3 ? 'cell-low' : ''}`}>
                      {formatDuration(r.activeSeconds)}
                    </td>
                    <td className="tabular">{r.days}</td>
                    <td className="tabular">{r.kind === 'spreadsheet' ? '—' : `${r.progressivePct} %`}</td>
                    <td className={`tabular ${r.bulkPct >= 55 ? 'cell-high' : r.bulkPct >= 20 ? 'cell-mid' : ''}`}>
                      {r.kind === 'spreadsheet' ? r.bulkCount : `${r.bulkPct} %`}
                    </td>
                    <td className={`tabular ${r.days > 1 && r.lastDaySharePct >= 80 ? 'cell-mid' : ''}`}>
                      {r.lastDaySharePct} %
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="class-foot">
            <span className="tabular text-muted">
              {tn('works', rows.length)} · {t('class_median', { d: formatDuration(medTime) })} · {formatShortDate(Math.max(...rows.map((r) => r.analyzedAt)))}
            </span>
            <div className="class-actions">
              <button type="button" className="btn btn-soft btn-xs" onClick={() => exportClassCsv(rows, activeGroup)}>
                <Icon name="download" size={13} /> CSV
              </button>
              {confirmClear ? (
                <button
                  type="button"
                  className="btn btn-soft btn-xs text-amber"
                  onClick={async () => {
                    await removeClassSummaries(rows.map((r) => r.docId));
                    setConfirmClear(false);
                    setAll(await loadClassSummaries());
                  }}
                >
                  <Icon name="trash" size={13} /> {t('confirm')}
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-soft btn-xs"
                  onClick={() => setConfirmClear(true)}
                  title={t('clear_task')}
                >
                  <Icon name="trash" size={13} />
                </button>
              )}
            </div>
          </div>
          <p className="pedagogical-hint">{t('class_privacy')}</p>
        </>
      )}
    </div>
  );
}
