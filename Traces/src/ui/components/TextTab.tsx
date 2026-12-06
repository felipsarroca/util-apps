// SPDX-License-Identifier: AGPL-3.0-or-later
import { useEffect, useMemo, useRef, useState } from 'react';
import type { BulkInsertion, DocumentAnalysis, ParagraphBlock, RetentionStatus } from '../../types';
import { formatDateTime } from '../../core/exporters';
import { Icon } from './Icon';
import { t, tn, type MsgKey } from '../../i18n';

interface TextTabProps {
  analysis: DocumentAnalysis;
  focusedOpId: number | null;
  showAdvanced: boolean;
  onFocusOp: (opId: number | null) => void;
  onChangeThreshold: (chars: number) => void;
  /** Obre la reproducció a pantalla completa (només documents). Rep la posició (0-1). */
  onOpenFullReplay?: (ratio: number) => void;
}

const statusLabel = (s: RetentionStatus) => t(`status_${s}` as MsgKey);

function groupHeader(p: ParagraphBlock, prev: ParagraphBlock | undefined): string | null {
  if (p.slideNumber !== undefined) {
    const changed = !prev || prev.slideNumber !== p.slideNumber || Boolean(prev.isNotes) !== Boolean(p.isNotes);
    return changed ? t(p.isNotes ? 'slide_notes' : 'slide_n', { n: p.slideNumber }) : null;
  }
  if (p.tabName) return !prev || prev.tabName !== p.tabName ? p.tabName : null;
  return null;
}

export function TextTab({
  analysis: a,
  focusedOpId,
  showAdvanced,
  onFocusOp,
  onChangeThreshold,
  onOpenFullReplay,
}: TextTabProps) {
  const [mode, setMode] = useState<'mapa' | 'reproductor'>('mapa');
  const [listOpen, setListOpen] = useState(true);
  const [expanded, setExpanded] = useState<number | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const paraRefs = useRef<Record<number, HTMLDivElement | null>>({});

  // Reproductor
  const steps = a.replayCheckpoints;
  const [stepIdx, setStepIdx] = useState(Math.max(0, steps.length - 1));
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<1 | 4 | 12>(4);

  useEffect(() => {
    setStepIdx(Math.max(0, steps.length - 1));
    setPlaying(false);
  }, [a.docId, steps.length]);

  useEffect(() => {
    if (focusedOpId === null) return;
    setMode('mapa');
    setExpanded(focusedOpId);
    const ins = a.bulkInsertions.find((b) => b.opId === focusedOpId);
    const para = ins?.paragraphNumber;
    if (para) {
      window.setTimeout(() => paraRefs.current[para]?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60);
    }
  }, [focusedOpId, a.bulkInsertions]);

  useEffect(() => {
    if (!playing) return;
    const maxIdx = steps.length - 1;
    if (stepIdx >= maxIdx) {
      setPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => setStepIdx((p) => Math.min(maxIdx, p + 1)), Math.max(45, Math.round(380 / speed)));
    return () => window.clearTimeout(timer);
  }, [playing, speed, stepIdx, steps.length]);

  const bulkSteps = useMemo(() => steps.map((s, i) => (s.isBulkStep ? i : -1)).filter((i) => i >= 0), [steps]);
  const nextBulk = bulkSteps.find((i) => i > stepIdx);

  const copySnippet = async (ins: BulkInsertion) => {
    try {
      await navigator.clipboard.writeText(ins.originalText.trim().split('\n')[0].slice(0, 90));
      setCopiedId(ins.opId);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Sense porta-retalls
    }
  };

  /* ── Fulls de càlcul: llista d'enganxats ── */
  if (a.kind === 'spreadsheet') {
    const pastes = a.sheet?.pastes ?? [];
    return (
      <div className="tab-stack">
        <section className="panel-card">
          <div className="card-head">
            <h2>
              {t('pasted_data_title')} ({pastes.length})
            </h2>
          </div>
          {pastes.length === 0 ? (
            <div className="empty-mini">{t('no_sheet_pastes')}</div>
          ) : (
            <div className="paste-list">
              {pastes.map((p) => (
                <div key={p.opId} className="paste-row">
                  <div className="paste-top">
                    <strong className="tabular">
                      {p.sheetName} · {p.rangeLabel}
                    </strong>
                    <span className="tabular">
                      {tn('cells', p.cells)}
                      {p.formulas > 0 ? ` · ${tn('formulas', p.formulas)}` : ''}
                    </span>
                  </div>
                  <div className="ins-sub-meta">
                    <span className="author-inline">
                      <span className="author-dot" style={{ backgroundColor: p.authorColor }} />
                      {p.authorName}
                    </span>
                    <span className="tabular">{formatDateTime(p.timestamp)}</span>
                  </div>
                  {p.preview && <p className="ins-snippet">{p.preview}</p>}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    );
  }

  return (
    <div className="tab-stack">
      <div className="submode-switch" role="tablist" aria-label={t('text_view')}>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'mapa'}
          className={`submode-btn ${mode === 'mapa' ? 'submode-active' : ''}`}
          onClick={() => {
            setPlaying(false);
            setMode('mapa');
          }}
        >
          <Icon name="eye" size={13} /> {t('text_origin')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'reproductor'}
          className={`submode-btn ${mode === 'reproductor' ? 'submode-active' : ''}`}
          onClick={() => setMode('reproductor')}
        >
          <Icon name="play" size={13} /> {t('replay')}
        </button>
      </div>

      {mode === 'mapa' ? (
        <>
          {/* Fragments enganxats */}
          <section className="panel-card">
            <button type="button" className="card-head card-toggle" onClick={() => setListOpen((o) => !o)} aria-expanded={listOpen}>
              <h2>
                {t('pasted_fragments')} <span className="tab-count tabular">{a.bulkInsertions.length}</span>
              </h2>
              <Icon name={listOpen ? 'chevron-down' : 'chevron-right'} size={14} />
            </button>

            {listOpen && showAdvanced && (
              <div className="chip-group threshold-row" role="group" aria-label={t('min_size_aria')}>
                <span className="filter-label">{t('min_size')}</span>
                {[25, 50, 100, 500].map((n) => (
                  <button
                    key={n}
                    type="button"
                    className={`chip tabular ${a.settings.bulkThresholdChars === n ? 'chip-active' : ''}`}
                    onClick={() => onChangeThreshold(n)}
                  >
                    {n}
                  </button>
                ))}
              </div>
            )}

            {listOpen &&
              (a.bulkInsertions.length === 0 ? (
                <div className="empty-mini">
                  <Icon name="check-circle" size={14} /> {t('no_pasted', { n: a.settings.bulkThresholdChars })}
                </div>
              ) : (
                <div className="insertion-list">
                  {a.bulkInsertions.map((ins) => {
                    const open = expanded === ins.opId;
                    const pct = Math.round(ins.retentionRatio * 100);
                    return (
                      <article key={ins.opId} className={`insertion-card ${focusedOpId === ins.opId ? 'insertion-highlighted' : ''}`}>
                        <button
                          type="button"
                          className="insertion-summary"
                          onClick={() => {
                            setExpanded(open ? null : ins.opId);
                            onFocusOp(open ? null : ins.opId);
                          }}
                          aria-expanded={open}
                        >
                          <div className="ins-main-meta">
                            <span className={`status-pill status-${ins.status}`} title={t('kept_pct', { p: pct })}>
                              {statusLabel(ins.status)}
                            </span>
                            <strong className="ins-size tabular">{t('words_short', { n: ins.wordCount })}</strong>
                            {ins.slideNumber ? (
                              <span className="para-badge tabular">{t('slide_short', { n: ins.slideNumber })}</span>
                            ) : ins.paragraphNumber ? (
                              <span className="para-badge tabular">P{ins.paragraphNumber}</span>
                            ) : null}
                            <span className="ins-when tabular">{formatDateTime(ins.timestamp)}</span>
                          </div>
                          {!open && <p className="ins-snippet">{ins.previewSnippet}</p>}
                        </button>
                        {open && (
                          <div className="insertion-detail">
                            <div className="ins-full-text">{ins.originalText}</div>
                            <div className="ins-actions">
                              <span className="author-inline">
                                <span className="author-dot" style={{ backgroundColor: ins.authorColor }} />
                                {ins.authorName}
                              </span>
                              <button
                                type="button"
                                className="btn btn-soft btn-xs"
                                onClick={() => void copySnippet(ins)}
                                title={t('copy_start_title')}
                              >
                                <Icon name={copiedId === ins.opId ? 'check-circle' : 'copy'} size={13} />
                                {copiedId === ins.opId ? t('copied') : t('copy_start')}
                              </button>
                            </div>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              ))}
          </section>

          {/* Mapa del text final */}
          <div className="map-legend-bar">
            <span>
              <i className="swatch swatch-progressive" /> {t('legend_written')}
            </span>
            <span>
              <i className="swatch swatch-bulk" /> {t('legend_pasted')}
            </span>
            {a.movedInsertionsCount > 0 && (
              <span>
                <i className="swatch swatch-moved" /> {t('legend_moved')}
              </span>
            )}
            {a.templatePct > 0 && (
              <span>
                <i className="swatch swatch-template" /> {t('legend_template')}
              </span>
            )}
          </div>

          {a.paragraphs.length === 0 ? (
            <div className="empty-card">{t('no_visible_text')}</div>
          ) : (
            <div className="doc-map-sheet">
              {a.paragraphs.map((para, i) => {
                const header = groupHeader(para, a.paragraphs[i - 1]);
                return (
                  <div key={para.paragraphNumber}>
                    {header && <div className="map-group-head">{header}</div>}
                    <div
                      ref={(el) => {
                        paraRefs.current[para.paragraphNumber] = el;
                      }}
                      className="map-paragraph"
                    >
                      <span className="para-gutter tabular">P{para.paragraphNumber}</span>
                      <p className="para-content">
                        {para.segments.map((seg, sIdx) => {
                          if (seg.origin === 'bulk' && seg.bulkOpId) {
                            return (
                              <mark
                                key={sIdx}
                                className={`seg-bulk-mark ${focusedOpId === seg.bulkOpId ? 'seg-bulk-focused' : ''}`}
                                title={t('pasted_by', { name: seg.authorName, d: formatDateTime(seg.timestamp) })}
                                onClick={() => {
                                  setListOpen(true);
                                  setExpanded(seg.bulkOpId!);
                                  onFocusOp(seg.bulkOpId!);
                                }}
                              >
                                {seg.text}
                              </mark>
                            );
                          }
                          if (seg.origin === 'template') {
                            return (
                              <span key={sIdx} className="seg-template-span" title={t('template_text_title')}>
                                {seg.text}
                              </span>
                            );
                          }
                          return (
                            <span
                              key={sIdx}
                              className={seg.moved ? 'seg-moved-span' : 'seg-prog-span'}
                              title={seg.moved ? t('moved_by', { name: seg.authorName }) : t('written_by', { name: seg.authorName })}
                            >
                              {seg.text}
                            </span>
                          );
                        })}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      ) : (
        <div className="replay-box">
          {steps.length === 0 ? (
            <div className="empty-card">{t('no_steps')}</div>
          ) : (
            <>
              <div className="replay-controls">
                <button
                  type="button"
                  className="btn btn-primary btn-sm replay-play-btn"
                  onClick={() => {
                    if (!playing && stepIdx >= steps.length - 1) setStepIdx(0);
                    setPlaying((p) => !p);
                  }}
                  aria-label={playing ? t('pause') : t('replay')}
                >
                  <Icon name={playing ? 'pause' : 'play'} size={14} />
                </button>
                <input
                  type="range"
                  min={0}
                  max={Math.max(0, steps.length - 1)}
                  value={stepIdx}
                  onChange={(e) => {
                    setPlaying(false);
                    setStepIdx(Number(e.target.value));
                  }}
                  className="replay-slider"
                  aria-label={t('step_aria')}
                />
                <div className="speed-group" role="group" aria-label={t('speed')}>
                  {([1, 4, 12] as const).map((sp) => (
                    <button
                      key={sp}
                      type="button"
                      className={`chip tabular ${speed === sp ? 'chip-active' : ''}`}
                      onClick={() => setSpeed(sp)}
                    >
                      {sp}×
                    </button>
                  ))}
                </div>
              </div>

              {(bulkSteps.length > 0 || onOpenFullReplay) && (
                <div className="replay-extra">
                  {bulkSteps.length > 0 && (
                    <button
                      type="button"
                      className="btn btn-soft btn-xs next-bulk-btn"
                      disabled={nextBulk === undefined}
                      onClick={() => {
                        setPlaying(false);
                        if (nextBulk !== undefined) setStepIdx(nextBulk);
                      }}
                    >
                      <Icon name="skip-forward" size={13} />
                      {nextBulk === undefined ? t('no_more_pasted') : t('next_pasted')}
                    </button>
                  )}
                  {onOpenFullReplay && (
                    <button
                      type="button"
                      className="btn btn-soft btn-xs full-replay-btn"
                      title={t('full_replay_title')}
                      onClick={() => {
                        setPlaying(false);
                        onOpenFullReplay(steps.length > 1 && stepIdx < steps.length - 1 ? stepIdx / (steps.length - 1) : 0);
                      }}
                    >
                      <Icon name="maximize" size={13} />
                      {t('full_replay')}
                    </button>
                  )}
                </div>
              )}

              {steps[stepIdx] && (
                <div className={`replay-meta-strip ${steps[stepIdx].isBulkStep ? 'replay-meta-bulk' : ''}`}>
                  <div className="replay-meta-top tabular">
                    <strong>
                      {stepIdx + 1}/{steps.length}
                    </strong>
                    <span>{formatDateTime(steps[stepIdx].timestamp)}</span>
                    <span>{t('words_short', { n: steps[stepIdx].wordCount })}</span>
                  </div>
                  <div className="replay-meta-bottom">
                    <span>{steps[stepIdx].authorName}</span>
                    <span className="replay-delta">{steps[stepIdx].deltaSummary}</span>
                  </div>
                </div>
              )}

              <div className="replay-paper">
                {steps[stepIdx]?.text ? (
                  steps[stepIdx].text.split('\n').map((line, idx) => <p key={idx}>{line || ' '}</p>)
                ) : (
                  <p className="text-muted">{t('blank')}</p>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
