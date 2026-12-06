// SPDX-License-Identifier: AGPL-3.0-or-later
import { useState } from 'react';
import type { DocumentAnalysis } from '../../types';
import type { DeadlineStats } from '../../core/metrics';
import { formatDateTime, formatDuration } from '../../core/exporters';
import { EvolutionChart } from './EvolutionChart';
import { DayStrip } from './DayStrip';
import { Icon } from './Icon';
import { t, tn } from '../../i18n';
import { Rich } from '../rich';

export const SUGGESTIONS_URL = 'https://github.com/felipsarroca/util-apps/issues/new?template=traces.yml';

interface SummaryTabProps {
  analysis: DocumentAnalysis;
  deadline: DeadlineStats | null;
  deadlineSource: 'classroom' | 'manual' | null;
  onSetDeadline: (ts: number | null) => void;
  canComment: boolean;
  onComment: () => Promise<boolean>;
  onJumpToText: (opId?: number) => void;
  onJumpToSessions: () => void;
}

type Signal = { tone: 'calm' | 'info' | 'attention'; icon: Parameters<typeof Icon>[0]['name']; label: string; hint: string };

function toLocalInput(ts: number): string {
  const d = new Date(ts - new Date(ts).getTimezoneOffset() * 60_000);
  return d.toISOString().slice(0, 16);
}

function buildSignals(a: DocumentAnalysis): Signal[] {
  const out: Signal[] = [];
  if (a.kind !== 'spreadsheet' && a.revision.fewCorrections) {
    out.push({
      tone: 'attention',
      icon: 'alert-triangle',
      label: t('sig_few_corrections'),
      hint: t('sig_few_corrections_hint', { p: a.revision.deletionPct }),
    });
  } else if (a.kind !== 'spreadsheet' && a.revision.level === 'moltes') {
    out.push({
      tone: 'calm',
      icon: 'check-circle',
      label: t('sig_revised'),
      hint: t('sig_revised_hint', { p: a.revision.deletionPct }),
    });
  }
  if (a.workDays.length === 1 && a.totalActiveSeconds > 20 * 60) {
    out.push({ tone: 'info', icon: 'calendar', label: t('sig_one_day'), hint: t('sig_one_day_hint') });
  } else if (a.workDays.length > 1 && a.lastDaySharePct >= 70) {
    out.push({
      tone: 'info',
      icon: 'calendar',
      label: t('sig_last_day', { p: a.lastDaySharePct }),
      hint: t('sig_last_day_hint'),
    });
  }
  if (a.kind !== 'spreadsheet' && a.ownWordsPerMinute > 35) {
    out.push({
      tone: 'attention',
      icon: 'clock',
      label: t('sig_wpm', { n: a.ownWordsPerMinute }),
      hint: t('sig_wpm_hint'),
    });
  }
  if (a.movedInsertionsCount > 0) {
    out.push({
      tone: 'calm',
      icon: 'move',
      label: tn('moved_fragments', a.movedInsertionsCount),
      hint: t('sig_moved_hint'),
    });
  }
  return out;
}

export function SummaryTab({
  analysis: a,
  deadline,
  deadlineSource,
  onSetDeadline,
  canComment,
  onComment,
  onJumpToText,
  onJumpToSessions,
}: SummaryTabProps) {
  const [showCoverage, setShowCoverage] = useState(false);
  const [editingDeadline, setEditingDeadline] = useState(false);
  const [commentState, setCommentState] = useState<'idle' | 'ok' | 'fail'>('idle');

  const isSheet = a.kind === 'spreadsheet';
  const isSlides = a.kind === 'presentation';
  const signals = buildSignals(a);

  const coverageLabel = a.coverage.formatUnrecognized ? t('cov_format') : a.coverage.label;

  const big = isSheet
    ? [
        { label: t('big_work'), value: formatDuration(a.totalActiveSeconds), tone: '' },
        { label: t('big_cells_typed'), value: String(a.sheet?.cellsTyped ?? 0), tone: 'prog' },
        { label: t('big_cells_pasted'), value: String(a.sheet?.cellsPasted ?? 0), tone: (a.sheet?.cellsPasted ?? 0) > 0 ? 'bulk' : '' },
      ]
    : [
        { label: t('big_work'), value: formatDuration(a.totalActiveSeconds), tone: '' },
        { label: t('big_progressive'), value: `${a.progressivePct} %`, tone: 'prog' },
        { label: t('big_pasted'), value: `${a.bulkPct} %`, tone: a.bulkPct > 0 ? 'bulk' : '' },
      ];

  const meta: string[] = [];
  if (!isSheet) meta.push(tn('words', a.finalWordCount));
  if (isSlides && a.slides) meta.push(tn('slides', a.slides.length));
  if (isSheet && a.sheet) meta.push(tn('formulas', a.sheet.formulasTyped + a.sheet.formulasPasted));
  meta.push(tn('sessions', a.sessionCount));
  meta.push(tn('days', a.workDays.length));

  return (
    <div className="tab-stack">
      {a.coverage.formatUnrecognized && (
        <div className="coverage-banner coverage-limitada" role="alert">
          <Icon name="alert-triangle" size={15} />
          <div>
            <p>
              <Rich text={t('format_changed_banner')} />
            </p>
            <a href={SUGGESTIONS_URL} target="_blank" rel="noopener noreferrer">
              {t('notify_us')}
            </a>
          </div>
        </div>
      )}

      {/* Fitxa d'un cop d'ull */}
      <section className="student-card">
        <div className="student-head">
          <span className="author-avatar" style={{ backgroundColor: a.authors[0]?.color || '#0284C7' }}>
            {(a.mainAuthorName || '?').slice(0, 1).toUpperCase()}
          </span>
          <div className="student-id">
            <strong className="truncate">{a.mainAuthorName || t('unknown_author')}</strong>
            <span className="student-meta tabular">{meta.join(' · ')}</span>
          </div>
          <button
            type="button"
            className={`coverage-seal seal-${a.coverage.formatUnrecognized ? 'limitada' : a.coverage.level}`}
            onClick={() => setShowCoverage((s) => !s)}
            title={t('data_reliability')}
            aria-expanded={showCoverage}
          >
            <Icon name="shield" size={13} />
            {coverageLabel}
          </button>
        </div>

        {showCoverage && (
          <ul className="coverage-notes">
            {(a.coverage.notes.length ? a.coverage.notes : [t('coverage_all_read')]).map(
              (n, i) => (
                <li key={i}>{n}</li>
              )
            )}
          </ul>
        )}

        <div className="big-numbers">
          {big.map((b, i) => (
            <button
              key={b.label}
              type="button"
              className={`big-num ${b.tone ? `big-${b.tone}` : ''}`}
              onClick={i === 0 ? onJumpToSessions : () => onJumpToText()}
            >
              <strong className="tabular">{b.value}</strong>
              <span>{b.label}</span>
            </button>
          ))}
        </div>

        {!isSheet && (
          <div
            className="composition-bar"
            role="img"
            aria-label={t('composition_aria', { p: a.progressivePct, b: a.bulkPct, t: a.templatePct })}
          >
            {a.progressivePct > 0 && <div className="comp-seg comp-progressive" style={{ width: `${a.progressivePct}%` }} />}
            {a.bulkPct > 0 && <div className="comp-seg comp-bulk" style={{ width: `${a.bulkPct}%` }} />}
            {a.templatePct > 0 && <div className="comp-seg comp-template" style={{ width: `${a.templatePct}%` }} />}
          </div>
        )}

        <DayStrip days={a.workDays} deadline={deadline?.deadline ?? null} />

        {a.authors.length > 1 && (
          <div className="author-split">
            <div className="author-split-head">
              <span>
                <Icon name="users" size={13} /> {t('split_title')}
              </span>
              <button type="button" className="link-btn" onClick={onJumpToSessions}>
                {t('split_detail')}
              </button>
            </div>
            <div
              className="author-split-bar"
              role="img"
              aria-label={t('split_aria', {
                list: a.authors.map((x) => `${x.name} ${x.survivingSharePct} %`).join(', '),
              })}
            >
              {a.authors
                .filter((x) => x.survivingSharePct > 0)
                .map((x) => (
                  <div
                    key={x.userId}
                    className="author-split-seg"
                    style={{ flexGrow: x.survivingSharePct, backgroundColor: x.color }}
                    title={`${x.name}: ${x.survivingSharePct} %`}
                  />
                ))}
            </div>
            <ul className="author-split-list">
              {a.authors.map((x) => (
                <li key={x.userId}>
                  <span className="author-dot" style={{ backgroundColor: x.color }} />
                  <span className="truncate">{x.name}</span>
                  <strong className="tabular">{x.survivingSharePct}{' '}%</strong>
                </li>
              ))}
            </ul>
          </div>
        )}

        {signals.length > 0 && (
          <div className="signal-row">
            {signals.map((s) => (
              <span key={s.label} className={`signal signal-${s.tone}`} title={s.hint}>
                <Icon name={s.icon} size={12} />
                {s.label}
              </span>
            ))}
          </div>
        )}
      </section>

      {/* Termini de lliurament */}
      <section className="panel-card deadline-card">
        {editingDeadline ? (
          <div className="deadline-edit">
            <Icon name="calendar" size={14} />
            <input
              type="datetime-local"
              defaultValue={deadline ? toLocalInput(deadline.deadline) : ''}
              onChange={(e) => {
                const ts = e.target.value ? new Date(e.target.value).getTime() : null;
                onSetDeadline(ts);
              }}
              aria-label={t('deadline_date')}
            />
            <button type="button" className="btn btn-soft btn-xs" onClick={() => setEditingDeadline(false)}>
              {t('done')}
            </button>
          </div>
        ) : deadline ? (
          <div className="deadline-row">
            <Icon name="calendar" size={14} />
            <div className="deadline-text">
              <strong className="tabular">{t('deadline_label', { d: formatDateTime(deadline.deadline) })}</strong>
              <span className="tabular">
                {deadline.startedDaysBefore !== null && deadline.startedDaysBefore > 0
                  ? tn('started_days_before', deadline.startedDaysBefore)
                  : t('started_same_day')}
                {' · '}
                {t('last_24h', { p: deadline.last24hPct })}
                {deadline.lateSeconds > 0 && (
                  <span className="text-amber"> · {t('late_work', { d: formatDuration(deadline.lateSeconds) })}</span>
                )}
              </span>
            </div>
            <button
              type="button"
              className="icon-btn"
              onClick={() => setEditingDeadline(true)}
              title={deadlineSource === 'classroom' ? t('deadline_from_classroom') : t('change_date')}
              aria-label={t('change_deadline')}
            >
              <Icon name="settings" size={13} />
            </button>
          </div>
        ) : (
          <button type="button" className="link-btn" onClick={() => setEditingDeadline(true)}>
            <Icon name="calendar" size={13} /> {t('add_deadline')}
          </button>
        )}
      </section>

      {/* Evolució sobre el temps real de treball */}
      <section className="panel-card">
        <div className="card-head">
          <h2>{isSheet ? t('cells_with_content') : t('text_evolution')}</h2>
          {!isSheet && a.ownWordsPerMinute > 0 && (
            <span className="subtle-badge tabular" title={t('own_wpm_title')}>
              {t('own_wpm', { n: a.ownWordsPerMinute })}
            </span>
          )}
        </div>
        <EvolutionChart
          points={a.timeline}
          totalActiveSeconds={a.totalActiveSeconds}
          unitLabel={isSheet ? t('unit_cells') : t('unit_words')}
          onSelectBulkInsertion={(opId) => onJumpToText(opId)}
        />
      </section>

      {isSlides && a.slides && a.slides.length > 0 && (
        <section className="panel-card">
          <div className="card-head">
            <h2>{t('slides_title')}</h2>
            {(a.imagesInserted ?? 0) > 0 && (
              <span className="subtle-badge tabular">
                <Icon name="image" size={11} /> {a.imagesInserted}
              </span>
            )}
          </div>
          <div className="slide-list">
            {a.slides.map((s) => (
              <div key={s.slideId} className="slide-row">
                <span className="slide-num tabular">{s.number}</span>
                <span className="slide-title truncate">{s.title || t('untitled')}</span>
                <span className="slide-meta tabular">
                  {t('words_short', { n: s.words })}
                  {s.images > 0 && (
                    <>
                      {' · '}
                      <Icon name="image" size={11} /> {s.images}
                    </>
                  )}
                  {s.bulkCount > 0 && <span className="text-amber"> · {t('pasted_short', { n: s.bulkCount })}</span>}
                </span>
                <span className="slide-authors">
                  {s.authors.map((au) => (
                    <span
                      key={au.userId}
                      className="author-dot"
                      style={{ backgroundColor: au.color }}
                      title={t('author_chars', { name: au.name, n: au.chars })}
                    />
                  ))}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="summary-actions">
        {canComment && (
          <button
            type="button"
            className={`btn btn-soft btn-sm ${commentState === 'ok' ? 'btn-ok' : ''}`}
            onClick={async () => {
              const ok = await onComment();
              setCommentState(ok ? 'ok' : 'fail');
              setTimeout(() => setCommentState('idle'), 2600);
            }}
            title={t('comment_title')}
          >
            <Icon name={commentState === 'ok' ? 'check-circle' : 'message'} size={14} />
            {commentState === 'ok'
              ? t('comment_ok')
              : commentState === 'fail'
                ? t('comment_fail')
                : t('comment_button')}
          </button>
        )}
      </div>
    </div>
  );
}
