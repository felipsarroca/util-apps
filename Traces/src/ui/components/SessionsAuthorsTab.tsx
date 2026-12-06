// SPDX-License-Identifier: AGPL-3.0-or-later
import type { DocumentAnalysis, ExcludedAuthor } from '../../types';
import { formatDuration, formatShortDate, formatShortTime } from '../../core/exporters';
import { Icon } from './Icon';
import { intlLocale, t, tn } from '../../i18n';

interface SessionsAuthorsTabProps {
  analysis: DocumentAnalysis;
  /** Treu una persona del recompte d'autors (p. ex. el docent). */
  onExcludeAuthor?: (author: ExcludedAuthor) => void;
  onIncludeAuthor?: (id: string) => void;
}

export function SessionsAuthorsTab({ analysis, onExcludeAuthor, onIncludeAuthor }: SessionsAuthorsTabProps) {
  const pctOf = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);
  const excluded = analysis.excludedPresent ?? [];
  const maxSessionSec = Math.max(
    60,
    ...analysis.sessions.map((s) => s.durationSeconds)
  );

  return (
    <div className="tab-stack">
      {/* Authors section */}
      <section className="panel-card">
        <div className="card-head">
          <h2>{t('authors_title', { n: analysis.authors.length })}</h2>
        </div>

        <div className="authors-list">
          {analysis.authors.map((author) => (
            <div key={author.userId} className="author-card">
              <div className="author-head">
                <div className="author-identity">
                  <span
                    className="author-avatar"
                    style={{ backgroundColor: author.color }}
                  >
                    {author.name.slice(0, 1).toUpperCase()}
                  </span>
                  <div>
                    <span className="author-name-row">
                      <strong>{author.name}</strong>
                      {onExcludeAuthor && analysis.authors.length > 1 && (
                      <button
                        type="button"
                        className="link-btn author-exclude"
                        title={t('exclude_title')}
                        onClick={() => onExcludeAuthor({ id: author.userId, name: author.name })}
                      >
                          {t('exclude_btn')}
                        </button>
                      )}
                    </span>
                    <span className="author-sub tabular">
                      {t('active_minutes', { n: author.activeMinutes.toLocaleString(intlLocale()) })} ·{' '}
                      {tn('sessions', author.sessionCount)}
                    </span>
                  </div>
                </div>
                <div className="author-pct tabular" title={t('presence_final')}>
                  <strong>{author.survivingSharePct}{'\u00A0'}%</strong>
                  <span>{t(analysis.kind === 'spreadsheet' ? 'of_final_cells' : 'of_final')}</span>
                </div>
              </div>

              <div className="author-bar-track">
                <div
                  className="author-bar-fill"
                  style={{
                    width: `${author.survivingSharePct}%`,
                    backgroundColor: author.color,
                  }}
                />
              </div>

              <div className="author-metrics tabular">
                {analysis.kind === 'spreadsheet' ? (
                  <>
                    <span>{t('cells_typed', { n: author.cellsTyped ?? 0 })}</span>
                    {(author.cellsPasted ?? 0) > 0 && (
                      <span className="text-amber">{t('cells_pasted', { n: author.cellsPasted ?? 0 })}</span>
                    )}
                    <span>{tn('formulas', author.formulas ?? 0)}</span>
                  </>
                ) : (
                  <>
                    <span>
                      {t('written_chars_pct', {
                        n: author.progressiveCharsInserted,
                        p: pctOf(author.progressiveCharsInserted, author.progressiveCharsInserted + author.bulkCharsInserted),
                      })}
                    </span>
                    {author.bulkCharsInserted > 0 && (
                      <span className="text-amber">
                        {t('pasted_chars_pct', {
                          n: author.bulkCharsInserted,
                          p: pctOf(author.bulkCharsInserted, author.progressiveCharsInserted + author.bulkCharsInserted),
                        })}
                      </span>
                    )}
                    {author.slidesTouched !== undefined && (
                      <span>{tn('slides', author.slidesTouched)}</span>
                    )}
                  </>
                )}
              </div>
            </div>
          ))}
        </div>

        {analysis.authors.length > 1 && (
          <p className="pedagogical-hint">{t('authors_hint')}</p>
        )}

        {excluded.length > 0 && (
          <p className="author-excluded-note">
            <span>{t('excluded_note', { names: excluded.map((x) => x.name).join(', ') })}</span>
            {onIncludeAuthor && (
              <button type="button" className="link-btn" onClick={() => excluded.forEach((x) => onIncludeAuthor(x.id))}>
                {t('include_btn')}
              </button>
            )}
          </p>
        )}
      </section>

      {/* Sessions chronology */}
      <section className="panel-card">
        <div className="card-head">
          <h2>{t('sessions_title', { n: analysis.sessions.length })}</h2>
          <span className="subtle-badge">
            {t('pause_over', { n: analysis.settings.sessionGapMinutes })}
          </span>
        </div>

        <div className="sessions-list">
          {analysis.sessions.map((sess) => {
            const widthPct = Math.max(
              6,
              Math.round((sess.durationSeconds / maxSessionSec) * 100)
            );
            return (
              <div key={sess.index} className="session-row">
                <div className="session-row-top">
                  <div className="session-when tabular">
                    <span className="session-idx">S{sess.index}</span>
                    <strong>{formatShortDate(sess.startTime)}</strong>
                    <span>
                      {formatShortTime(sess.startTime)}–{formatShortTime(sess.endTime)}
                    </span>
                  </div>
                  <div className="session-dur tabular">
                    <Icon name="clock" size={12} />
                    <strong>{formatDuration(sess.durationSeconds)}</strong>
                  </div>
                </div>

                <div className="session-bar-track">
                  <div
                    className={`session-bar-fill ${
                      sess.bulkInsertionsCount > 0 ? 'session-bar-amber' : ''
                    }`}
                    style={{ width: `${widthPct}%` }}
                  />
                </div>

                <div className="session-row-bottom tabular">
                  <span>
                    {t('words_approx', { n: sess.wordsAddedApprox >= 0 ? `+${sess.wordsAddedApprox}` : sess.wordsAddedApprox })}
                  </span>
                  {sess.bulkInsertionsCount > 0 && (
                    <span className="text-amber">
                      {tn('blocks', sess.bulkInsertionsCount)}
                    </span>
                  )}
                  <span className="session-authors">
                    {sess.authors.map((a) => (
                      <span
                        key={a.userId}
                        className="author-dot"
                        style={{ backgroundColor: a.color }}
                        title={a.name}
                      />
                    ))}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
