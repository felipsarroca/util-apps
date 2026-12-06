// SPDX-License-Identifier: AGPL-3.0-or-later
import type { AnalysisSettings } from '../../types';
import { Icon } from './Icon';
import { LANGUAGES, t } from '../../i18n';

interface SettingsDrawerProps {
  settings: AnalysisSettings;
  isEmbedded: boolean;
  onUpdate: (partial: Partial<AnalysisSettings>) => void;
  onClose: () => void;
}

export function SettingsDrawer({ settings, isEmbedded, onUpdate, onClose }: SettingsDrawerProps) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="drawer-sheet" role="dialog" aria-label={t('options')} onClick={(e) => e.stopPropagation()}>
        <div className="drawer-head">
          <h2>{t('options')}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label={t('close_options')}>
            <Icon name="x" size={16} />
          </button>
        </div>

        <div className="drawer-body">
          <div className="setting-group">
            <label htmlFor="traces-lang">{t('language')}</label>
            <select
              id="traces-lang"
              className="lang-select"
              value={settings.lang || 'auto'}
              onChange={(e) => onUpdate({ lang: e.target.value })}
            >
              <option value="auto">{t('language_auto')}</option>
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code} lang={l.code}>
                  {l.name}
                </option>
              ))}
            </select>
          </div>

          <div className="setting-group">
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={settings.autoAnalyzeOnSwitch}
                onChange={(e) => onUpdate({ autoAnalyzeOnSwitch: e.target.checked })}
              />
              <span>{t('opt_auto_analyze')}</span>
            </label>
          </div>

          <div className="setting-group">
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={settings.pushDocument}
                onChange={(e) => {
                  onUpdate({ pushDocument: e.target.checked });
                  if (isEmbedded) window.parent.postMessage({ type: 'TRACES_SET_PUSH', value: e.target.checked }, '*');
                }}
              />
              <span>{t('opt_push')}</span>
            </label>
          </div>

          <div className="setting-group">
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={settings.showAdvanced}
                onChange={(e) => onUpdate({ showAdvanced: e.target.checked })}
              />
              <span>{t('opt_advanced')}</span>
            </label>
          </div>

          {settings.excludedAuthors.length > 0 && (
            <div className="setting-group">
              <label>{t('opt_excluded')}</label>
              <span className="text-muted">{t('opt_excluded_hint')}</span>
              <ul className="excluded-list">
                {settings.excludedAuthors.map((x) => (
                  <li key={x.id}>
                    <span className="truncate">{x.name}</span>
                    <button
                      type="button"
                      className="link-btn"
                      onClick={() => onUpdate({ excludedAuthors: settings.excludedAuthors.filter((y) => y.id !== x.id) })}
                    >
                      {t('include_btn')}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {settings.showAdvanced && (
            <>
              <div className="setting-group">
                <label>{t('opt_session_gap')}</label>
                <div className="chip-group">
                  {[3, 5, 10, 15].map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      className={`chip tabular ${settings.sessionGapMinutes === mins ? 'chip-active' : ''}`}
                      onClick={() => onUpdate({ sessionGapMinutes: mins })}
                    >
                      {t('minutes_short', { n: mins })}
                    </button>
                  ))}
                </div>
              </div>

              <div className="setting-group">
                <label>{t('opt_min_paste')}</label>
                <div className="chip-group">
                  {[25, 50, 100, 500, 1000].map((chars) => (
                    <button
                      key={chars}
                      type="button"
                      className={`chip tabular ${settings.bulkThresholdChars === chars ? 'chip-active' : ''}`}
                      onClick={() => onUpdate({ bulkThresholdChars: chars })}
                    >
                      {t('chars_short', { n: chars })}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
