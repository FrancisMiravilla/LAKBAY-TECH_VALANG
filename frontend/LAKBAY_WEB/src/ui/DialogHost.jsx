import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, CheckCircle2, Info, Trash2, X } from 'lucide-react';
import { closeDialog, getDialogQueue, subscribeDialogs } from './dialogService';
import './dialogs.css';

const TONES = {
  info: { icon: Info, title: 'Notice' },
  success: { icon: CheckCircle2, title: 'Done' },
  warning: { icon: AlertTriangle, title: 'Please check' },
  danger: { icon: Trash2, title: 'Are you sure?' },
};

// Shows the oldest queued dialog; the rest wait their turn.
export default function DialogHost() {
  const queue = useSyncExternalStore(subscribeDialogs, getDialogQueue);
  const dialog = queue[0];
  if (!dialog) return null;
  return createPortal(<Dialog key={dialog.id} dialog={dialog} />, document.body);
}

function Dialog({ dialog }) {
  const { id, kind, message } = dialog;
  const tone = TONES[dialog.tone] ? dialog.tone : (kind === 'confirm' ? 'warning' : 'info');
  const { icon: Icon, title: defaultTitle } = TONES[tone];
  const title = dialog.title || (kind === 'prompt' ? 'Enter a value' : defaultTitle);
  const [value, setValue] = useState(dialog.defaultValue ?? '');
  const confirmRef = useRef(null);
  const inputRef = useRef(null);

  const cancelValue = kind === 'confirm' ? false : kind === 'prompt' ? null : undefined;
  const cancel = () => closeDialog(id, cancelValue);
  const accept = () => closeDialog(id, kind === 'confirm' ? true : kind === 'prompt' ? value : undefined);

  useEffect(() => {
    const focusTarget = kind === 'prompt' ? inputRef.current : confirmRef.current;
    focusTarget?.focus();
    if (kind === 'prompt') inputRef.current?.select();
    // Capture phase + stopImmediatePropagation: Esc closes only this dialog,
    // not a modal underneath that also listens for Escape.
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        closeDialog(id, kind === 'confirm' ? false : kind === 'prompt' ? null : undefined);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [id, kind]);

  const confirmText = dialog.confirmText || (kind === 'alert' ? 'OK' : kind === 'prompt' ? 'Submit' : 'Confirm');
  const cancelText = dialog.cancelText || 'Cancel';

  return (
    <div className="ld-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) cancel(); }}>
      <div
        className={`ld-dialog ld-dialog--${tone}`}
        role={kind === 'alert' ? 'alertdialog' : 'dialog'}
        aria-modal="true"
        aria-labelledby={`ld-title-${id}`}
        aria-describedby={`ld-msg-${id}`}
      >
        <button type="button" className="ld-x" onClick={cancel} aria-label="Close">
          <X size={16} />
        </button>
        <div className="ld-icon"><Icon size={22} /></div>
        <h2 id={`ld-title-${id}`} className="ld-title">{title}</h2>
        <p id={`ld-msg-${id}`} className="ld-message">{message}</p>

        <form
          onSubmit={(e) => { e.preventDefault(); accept(); }}
          className="ld-form"
        >
          {kind === 'prompt' && (
            <textarea
              ref={inputRef}
              className="ld-input"
              rows={3}
              value={value}
              placeholder={dialog.placeholder || ''}
              onChange={(e) => setValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); accept(); }
              }}
            />
          )}
          <div className="ld-actions">
            {kind !== 'alert' && (
              <button type="button" className="ld-btn ld-btn--ghost" onClick={cancel}>{cancelText}</button>
            )}
            <button ref={confirmRef} type="submit" className={`ld-btn ld-btn--${tone}`}>{confirmText}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
