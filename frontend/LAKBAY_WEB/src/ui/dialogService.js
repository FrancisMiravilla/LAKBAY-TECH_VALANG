// In-app replacements for window.alert / confirm / prompt.
// Call them from anywhere; <DialogHost /> (mounted in main.jsx) renders them.
//
//   await showAlert('Saved.', { tone: 'success' })
//   if (!(await showConfirm('Delete this?', { tone: 'danger', confirmText: 'Delete' }))) return
//   const reason = await showPrompt('Reason?', { defaultValue: '' })   // null when cancelled
//
// tone: 'info' (default) | 'success' | 'warning' | 'danger'

let queue = [];
let nextId = 1;
const listeners = new Set();

const emit = () => listeners.forEach((fn) => fn());

export function subscribeDialogs(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export const getDialogQueue = () => queue;

function open(kind, message, options = {}) {
  return new Promise((resolve) => {
    queue = [...queue, { id: nextId++, kind, message: String(message ?? ''), ...options, resolve }];
    emit();
  });
}

export function closeDialog(id, value) {
  const dialog = queue.find((d) => d.id === id);
  if (!dialog) return;
  queue = queue.filter((d) => d.id !== id);
  emit();
  dialog.resolve(value);
}

export const showAlert = (message, options) => open('alert', message, options);
export const showConfirm = (message, options) => open('confirm', message, options);
export const showPrompt = (message, options) => open('prompt', message, options);
