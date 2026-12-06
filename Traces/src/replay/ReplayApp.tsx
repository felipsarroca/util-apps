// SPDX-License-Identifier: AGPL-3.0-or-later
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { DocumentAnalysis, RawDocumentHistory, ReplayRun } from '../types';
import { analyzeDocumentHistory } from '../core/metrics';
import { TEMPLATE_USER } from '../core/parser';
import { formatDateTime } from '../core/exporters';
import { loadReplayHandoff } from '../core/replayHandoff';
import { Icon } from '../ui/components/Icon';
import { loadStoredLang, t } from '../i18n';

/** Mides d'un full DIN A4 a 96 ppp amb els marges de Google Docs (2,54 cm). */
const PAGE_W = 794;
const PAGE_H = 1123;
const MARGIN = 96;
const CONTENT_H = PAGE_H - 2 * MARGIN;
/** Passos de la reproducció a pantalla completa (més que al panell, perquè sigui fluida). */
const CHECKPOINTS = 400;
const SPEEDS = [1, 4, 12] as const;
const ZOOM_MIN = 0.5;
const ZOOM_MAX = 2;

type Speed = (typeof SPEEDS)[number];

interface Paragraph {
  runs: ReplayRun[];
  isHeader: boolean;
}

/** Converteix els trossos d'un pas en paràgrafs (salt de línia = paràgraf nou). */
function toParagraphs(runs: ReplayRun[]): Paragraph[] {
  const paras: Paragraph[] = [{ runs: [], isHeader: false }];
  for (const run of runs) {
    // Caràcters de control de Docs que no es veuen (es conserva el salt de línia suau)
    const parts = run.t.replace(/[\u0000-\u0009\u000c-\u001f]/g, '').split('\n');
    parts.forEach((part, i) => {
      if (i > 0) paras.push({ runs: [], isHeader: false });
      if (!part) return;
      const current = paras[paras.length - 1];
      current.runs.push({ ...run, t: part });
      if (run.h) current.isHeader = true;
    });
  }
  return paras;
}

function readSessionId(): string {
  return new URLSearchParams(window.location.search).get('id') || '';
}

export function ReplayApp() {
  const [analysis, setAnalysis] = useState<DocumentAnalysis | null>(null);
  const [status, setStatus] = useState<{ kind: 'loading' | 'missing' | 'error'; msg?: string } | null>({ kind: 'loading' });
  const [stepIdx, setStepIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<Speed>(4);
  const [colorsOn, setColorsOn] = useState(true);
  const [markPasted, setMarkPasted] = useState(true);
  const [follow, setFollow] = useState(true);
  const [zoomMode, setZoomMode] = useState<'fit' | number>('fit');
  const [stageWidth, setStageWidth] = useState(() => window.innerWidth);
  const [pageStarts, setPageStarts] = useState<number[]>([0]);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const measureRef = useRef<HTMLDivElement | null>(null);

  /* ── Càrrega ── */
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      await loadStoredLang();
      document.title = `Traces · ${t('rp_title')}`;
      const handoff = await loadReplayHandoff(readSessionId());
      if (!handoff) {
        if (!cancelled) setStatus({ kind: 'missing' });
        return;
      }
      let history: RawDocumentHistory | undefined = handoff.history;
      if (!history && handoff.target) {
        const resp = await chrome.runtime
          .sendMessage({ type: 'TRACES_BG_FETCH_HISTORY', ...handoff.target })
          .catch((err: unknown) => ({ ok: false, message: String(err) }));
        if (!resp?.ok) {
          if (!cancelled) setStatus({ kind: 'error', msg: resp?.message || '' });
          return;
        }
        history = resp.history as RawDocumentHistory;
      }
      if (!history) {
        if (!cancelled) setStatus({ kind: 'missing' });
        return;
      }
      // Es deixa pintar el missatge de càrrega abans del càlcul
      await new Promise((r) => setTimeout(r, 30));
      try {
        const a = analyzeDocumentHistory(
          history,
          { bulkThresholdChars: handoff.bulkThresholdChars },
          { checkpoints: CHECKPOINTS, withRuns: true }
        );
        if (cancelled) return;
        const steps = a.replayCheckpoints.length;
        const writers = a.authors.filter((au) => au.userId !== TEMPLATE_USER).length;
        setColorsOn(writers > 1);
        setAnalysis(a);
        setStepIdx(handoff.startRatio > 0 && handoff.startRatio < 1 ? Math.round(handoff.startRatio * (steps - 1)) : 0);
        document.title = `${a.title} · Traces`;
        setStatus(null);
      } catch (err) {
        if (!cancelled) setStatus({ kind: 'error', msg: err instanceof Error ? err.message : String(err) });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const steps = analysis?.replayCheckpoints ?? [];
  const step = steps[stepIdx];
  const maxIdx = Math.max(0, steps.length - 1);

  const authorColor = useMemo(() => {
    const map = new Map<string, string>();
    for (const au of analysis?.authors ?? []) map.set(au.userId, au.color);
    return map;
  }, [analysis]);

  const legendAuthors = useMemo(
    () => (analysis?.authors ?? []).filter((au) => au.userId !== TEMPLATE_USER),
    [analysis]
  );

  /* ── Reproducció ── */
  useEffect(() => {
    if (!playing) return;
    if (stepIdx >= maxIdx) {
      setPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => setStepIdx((p) => Math.min(maxIdx, p + 1)), Math.max(30, Math.round(480 / speed)));
    return () => window.clearTimeout(timer);
  }, [playing, speed, stepIdx, maxIdx]);

  const togglePlay = useCallback(() => {
    if (!playing && stepIdx >= maxIdx) setStepIdx(0);
    setPlaying((p) => !p);
  }, [playing, stepIdx, maxIdx]);

  const goTo = useCallback(
    (i: number) => {
      setPlaying(false);
      setStepIdx(Math.max(0, Math.min(maxIdx, i)));
    },
    [maxIdx]
  );

  const bulkSteps = useMemo(() => steps.map((s, i) => (s.isBulkStep ? i : -1)).filter((i) => i >= 0), [steps]);
  const nextBulk = bulkSteps.find((i) => i > stepIdx);

  /* ── Teclat ── */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' && (e.target as HTMLInputElement).type !== 'range') return;
      if (e.key === ' ' || e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        goTo(stepIdx + 1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goTo(stepIdx - 1);
      } else if (e.key === 'Home') {
        goTo(0);
      } else if (e.key === 'End') {
        goTo(maxIdx);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [togglePlay, goTo, stepIdx, maxIdx]);

  /* ── Escala del full ── */
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const update = () => setStageWidth(el.clientWidth);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [analysis]);

  // Amplada de la finestra, sense passar de 120 % perquè el text no quedi desmesurat
  const fitZoom = Math.max(0.35, Math.min(1.2, (stageWidth - 40) / PAGE_W));
  // En pantalles estretes (mòbil) el full A4 seria illegible: el text ocupa l'amplada disponible
  const fluid = zoomMode === 'fit' && (stageWidth - 40) / PAGE_W < 0.62;
  const zoom = fluid ? 1 : zoomMode === 'fit' ? fitZoom : zoomMode;
  const changeZoom = (delta: number) =>
    setZoomMode(Math.round(Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, zoom + delta)) * 10) / 10);

  /* ── Paginació aproximada: es mesuren els paràgrafs i es reparteixen en fulls ── */
  const paragraphs = useMemo(() => toParagraphs(step?.runs ?? []), [step]);

  useLayoutEffect(() => {
    const box = measureRef.current;
    if (!box) return;
    const nodes = Array.from(box.children) as HTMLElement[];
    const starts = [0];
    let used = 0;
    nodes.forEach((node, i) => {
      const h = node.offsetHeight;
      if (i > 0 && used + h > CONTENT_H && used > 0) {
        starts.push(i);
        used = 0;
      }
      used += h;
    });
    setPageStarts((prev) => (prev.length === starts.length && prev.every((v, k) => v === starts[k]) ? prev : starts));
  }, [paragraphs]);

  /* ── Segueix el darrer canvi ── */
  useEffect(() => {
    if (!follow || !analysis) return;
    const fresh = stageRef.current?.querySelector<HTMLElement>('.rp-fresh');
    if (!fresh) return;
    const r = fresh.getBoundingClientRect();
    const stage = stageRef.current!.getBoundingClientRect();
    if (r.top < stage.top + 40 || r.bottom > stage.bottom - 40) {
      fresh.scrollIntoView({ block: 'center', behavior: playing && speed > 1 ? 'auto' : 'smooth' });
    }
  }, [stepIdx, follow, analysis, pageStarts, playing, speed]);

  const renderRun = (run: ReplayRun, key: number) => {
    const classes = ['rp-run', `rp-${run.k}`];
    if (run.f) classes.push('rp-fresh');
    if (run.h) classes.push('rp-header');
    if (markPasted && run.k === 'bulk') classes.push('rp-bulk-mark');
    const style =
      colorsOn && run.k !== 'tpl' && !run.h ? { color: authorColor.get(run.a) ?? undefined } : undefined;
    const lines = run.t.split('\u000b');
    return (
      <span key={key} className={classes.join(' ')} style={style}>
        {lines.map((line, i) => (
          <span key={i}>
            {i > 0 && <br />}
            {line}
          </span>
        ))}
      </span>
    );
  };

  const renderParagraph = (p: Paragraph, key: number) => (
    <p key={key} className={p.isHeader ? 'rp-p rp-p-header' : 'rp-p'}>
      {p.runs.length ? p.runs.map(renderRun) : ' '}
    </p>
  );

  const pages = useMemo(() => {
    if (fluid) return [paragraphs];
    const list: Paragraph[][] = [];
    for (let k = 0; k < pageStarts.length; k++) {
      list.push(paragraphs.slice(pageStarts[k], pageStarts[k + 1] ?? paragraphs.length));
    }
    return list.filter((pg, i) => i === 0 || pg.length > 0);
  }, [paragraphs, pageStarts, fluid]);

  if (status) {
    return (
      <div className="rp-status">
        <img src="icons/icon48.png" width={48} height={48} alt="" />
        {status.kind === 'loading' && (
          <>
            <div className="rp-spinner" aria-hidden="true" />
            <p>{t('rp_loading')}</p>
          </>
        )}
        {status.kind === 'missing' && <p>{t('rp_missing')}</p>}
        {status.kind === 'error' && <p>{t('rp_error', { msg: status.msg || '' })}</p>}
      </div>
    );
  }

  if (!analysis || steps.length === 0) {
    return (
      <div className="rp-status">
        <p>{t('no_steps')}</p>
      </div>
    );
  }

  const isEmpty = paragraphs.every((p) => p.runs.length === 0);

  return (
    <div className="rp-shell">
      <header className="rp-bar">
        <div className="rp-bar-row">
          <div className="rp-brand">
            <img src="icons/icon32.png" width={22} height={22} alt="" />
            <span className="rp-doc-title" title={analysis.title}>
              {analysis.title}
            </span>
          </div>

          <div className="rp-transport">
            <button type="button" className="rp-icon-btn" onClick={() => goTo(stepIdx - 1)} aria-label={t('rp_prev')} title={t('rp_prev')}>
              <Icon name="chevron-right" size={16} className="rp-flip" />
            </button>
            <button
              type="button"
              className="rp-play"
              onClick={togglePlay}
              aria-label={playing ? t('pause') : t('replay')}
              title={playing ? t('pause') : t('replay')}
            >
              <Icon name={playing ? 'pause' : 'play'} size={18} />
            </button>
            <button type="button" className="rp-icon-btn" onClick={() => goTo(stepIdx + 1)} aria-label={t('rp_next')} title={t('rp_next')}>
              <Icon name="chevron-right" size={16} />
            </button>
            <input
              type="range"
              className="rp-slider"
              min={0}
              max={maxIdx}
              value={stepIdx}
              onChange={(e) => goTo(Number(e.target.value))}
              aria-label={t('step_aria')}
            />
            <div className="rp-speed" role="group" aria-label={t('speed')}>
              {SPEEDS.map((sp) => (
                <button
                  key={sp}
                  type="button"
                  className={`rp-chip tabular ${speed === sp ? 'rp-chip-on' : ''}`}
                  onClick={() => setSpeed(sp)}
                  aria-pressed={speed === sp}
                >
                  {sp}×
                </button>
              ))}
            </div>
          </div>

          <div className="rp-zoom" role="group">
            <button type="button" className="rp-icon-btn" onClick={() => changeZoom(-0.1)} aria-label={t('rp_zoom_out')} title={t('rp_zoom_out')}>
              −
            </button>
            <button
              type="button"
              className={`rp-chip tabular ${zoomMode === 'fit' ? 'rp-chip-on' : ''}`}
              onClick={() => setZoomMode('fit')}
              title={t('rp_zoom_fit')}
            >
              {Math.round(zoom * 100)}%
            </button>
            <button type="button" className="rp-icon-btn" onClick={() => changeZoom(0.1)} aria-label={t('rp_zoom_in')} title={t('rp_zoom_in')}>
              +
            </button>
          </div>
        </div>

        <div className={`rp-bar-row rp-meta ${step?.isBulkStep ? 'rp-meta-bulk' : ''}`}>
          <span className="tabular rp-step-count">{t('rp_step', { a: stepIdx + 1, b: steps.length })}</span>
          <span className="tabular">{step ? formatDateTime(step.timestamp) : ''}</span>
          {step && (
            <span className="rp-author">
              <span className="rp-dot" style={{ background: authorColor.get(step.userId) ?? '#94a3b8' }} />
              {step.authorName}
            </span>
          )}
          <span className="tabular">{step ? t('words_short', { n: step.wordCount }) : ''}</span>
          <span className="rp-delta">{step?.deltaSummary}</span>
          {bulkSteps.length > 0 && (
            <button
              type="button"
              className="rp-next-bulk"
              disabled={nextBulk === undefined}
              onClick={() => nextBulk !== undefined && goTo(nextBulk)}
            >
              <Icon name="skip-forward" size={13} />
              {nextBulk === undefined ? t('no_more_pasted') : t('next_pasted')}
            </button>
          )}
        </div>

        <div className="rp-bar-row rp-legend">
          {legendAuthors.map((au) => (
            <span key={au.userId} className="rp-author">
              <span className="rp-dot" style={{ background: colorsOn ? au.color : '#0f172a' }} />
              {au.name}
            </span>
          ))}
          <span className="rp-key">
            <span className="rp-swatch rp-swatch-fresh" />
            {t('rp_new')}
          </span>
          {markPasted && (
            <span className="rp-key">
              <span className="rp-swatch rp-swatch-bulk" />
              {t('legend_pasted')}
            </span>
          )}
          <span className="rp-toggles">
            <label>
              <input type="checkbox" checked={colorsOn} onChange={(e) => setColorsOn(e.target.checked)} />
              {t('rp_colors')}
            </label>
            <label>
              <input type="checkbox" checked={markPasted} onChange={(e) => setMarkPasted(e.target.checked)} />
              {t('rp_mark_pasted')}
            </label>
            <label>
              <input type="checkbox" checked={follow} onChange={(e) => setFollow(e.target.checked)} />
              {t('rp_follow')}
            </label>
          </span>
        </div>
      </header>

      <main className="rp-stage" ref={stageRef}>
        <div className={fluid ? 'rp-pages rp-fluid' : 'rp-pages'} style={fluid ? undefined : { zoom }}>
          {pages.map((pg, i) => (
            <article key={i} className="rp-page" aria-label={`${i + 1}`}>
              <div className="rp-page-content">
                {i === 0 && isEmpty ? <p className="rp-p rp-blank">{t('blank')}</p> : pg.map(renderParagraph)}
              </div>
              {!fluid && <span className="rp-page-num tabular">{i + 1}</span>}
            </article>
          ))}
          <p className="rp-note">
            {t('rp_pages_approx')} {t('rp_keys')}
          </p>
        </div>
      </main>

      {/* Mesura invisible dels paràgrafs a mida real, per decidir els salts de pàgina */}
      <div className="rp-measure" ref={measureRef} aria-hidden="true">
        {paragraphs.map(renderParagraph)}
      </div>

      <footer className="rp-footer">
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
