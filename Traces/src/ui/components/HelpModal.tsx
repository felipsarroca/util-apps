// SPDX-License-Identifier: AGPL-3.0-or-later
import { Icon } from './Icon';
import { SUGGESTIONS_URL } from './SummaryTab';
import { t } from '../../i18n';
import { Rich } from '../rich';

const SITE = 'https://felipsarroca.github.io/util-apps/Traces/';

interface HelpModalProps {
  version: string;
  onClose: () => void;
}

export function HelpModal({ version, onClose }: HelpModalProps) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="drawer-sheet" role="dialog" aria-label={t('help')} onClick={(e) => e.stopPropagation()}>
        <div className="drawer-head">
          <h2>{t('help_title')}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label={t('close_help')}>
            <Icon name="x" size={16} />
          </button>
        </div>

        <div className="drawer-body help-copy">
          <h3>
            <Icon name="play" size={14} /> {t('help_use_title')}
          </h3>
          <ul className="help-list">
            {(['help_use_one', 'help_use_class', 'help_use_drive', 'help_use_results'] as const).map((k) => (
              <li key={k}>
                <Rich text={t(k)} />
              </li>
            ))}
          </ul>

          <h3>
            <Icon name="help" size={14} /> {t('help_reading_title')}
          </h3>
          <ul className="help-list">
            {(['help_work', 'help_progressive', 'help_pasted', 'help_moved', 'help_few_corrections'] as const).map((k) => (
              <li key={k}>
                <Rich text={t(k)} />
              </li>
            ))}
          </ul>

          <p className="help-callout">
            <Icon name="alert-triangle" size={14} /> {t('help_callout')}
          </p>

          <h3>
            <Icon name="shield" size={14} /> {t('privacy')}
          </h3>
          <p>{t('help_privacy_text')}</p>
          <div className="help-links">
            <a href={`${SITE}privadesa.html`} target="_blank" rel="noopener noreferrer">
              <Icon name="external" size={12} /> {t('link_privacy')}
            </a>
            <a href={SUGGESTIONS_URL} target="_blank" rel="noopener noreferrer">
              <Icon name="message" size={12} /> {t('link_suggestions')}
            </a>
            <a href={`${SITE}#actualitzar`} target="_blank" rel="noopener noreferrer">
              <Icon name="refresh" size={12} /> {t('link_update')}
            </a>
          </div>
          <p className="help-version tabular">{version === '0.0.0' ? t('version_demo') : t('version', { v: version })}</p>
        </div>
      </div>
    </div>
  );
}
