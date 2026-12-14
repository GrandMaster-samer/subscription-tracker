// Small DOM helpers. Text is only ever added as text nodes, never parsed as HTML.
import { t } from './i18n.js';

export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false || k === 'value') continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...children.flat(Infinity).filter((c) => c != null && c !== false));
  if (props.value != null) el.value = props.value; // after the children, so <select> finds its option
  return el;
}

const SVG = 'http://www.w3.org/2000/svg';
export function icon(name) {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS(SVG, 'use');
  use.setAttribute('href', '#i-' + name);
  svg.append(use);
  return svg;
}

// Keeps numbers, phones and names in their own direction inside Arabic or English text.
export const bdi = (text) => h('bdi', {}, text);

export const button = (label, onclick, cls = '', props = {}) =>
  h('button', { type: 'button', class: 'btn ' + cls, onclick, ...props }, label);

let toastTimer;
export function toast(message, action) {
  const box = document.getElementById('toast');
  box.replaceChildren(h('span', {}, message));
  if (action) box.append(button(action.label, () => { box.replaceChildren(); action.run(); }, 'small accent'));
  box.hidePopover?.(); // reopening puts it above an open sheet
  box.showPopover?.();
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => box.replaceChildren(), action ? 10000 : 4000);
}

export function sheet(title, ...content) {
  const dialog = h('dialog', { class: 'sheet', 'aria-labelledby': 'sheet-title' },
    h('div', { class: 'sheet-head' },
      h('h2', { id: 'sheet-title' }, title),
      h('button', { type: 'button', class: 'round', 'aria-label': t('close'), onclick: () => dialog.close() }, icon('close'))),
    ...content);
  dialog.addEventListener('close', () => dialog.remove());
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}

// ---------- forms ----------
export class FieldError extends Error {
  constructor(key, input) { super(key); this.input = input; }
}

export const field = (label, input, cls = '') => h('label', { class: 'field ' + cls }, h('span', {}, label), input);
export const textInput = (value = '', props = {}) => h('input', { type: 'text', autocomplete: 'off', value, ...props });

// Radio buttons drawn as large chips. `options` is [[value, label]].
let groupId = 0;
export function chips(legend, options, value, onchange) {
  const name = 'g' + ++groupId;
  const el = h('fieldset', { class: 'chips' }, h('legend', {}, legend),
    options.map(([v, label]) => h('label', { class: 'chip' },
      h('input', { type: 'radio', name, value: v, checked: v === value, onchange: () => onchange?.(v) }), h('span', {}, label))));
  return { el, get value() { return el.querySelector('input:checked')?.value ?? null; } };
}

export function form(fields, submitLabel, onsubmit) {
  const error = h('p', { class: 'error', role: 'alert' });
  const submit = h('button', { type: 'submit', class: 'btn primary wide' }, submitLabel);
  return h('form', {
    novalidate: true, onsubmit: async (e) => {
      e.preventDefault();
      error.textContent = '';
      submit.disabled = true; // a double tap must not save twice
      try { await onsubmit(); } catch (err) {
        if (!(err instanceof FieldError)) throw err;
        error.textContent = t(err.message);
        err.input?.focus();
      } finally { submit.disabled = false; }
    }
  }, ...fields, error, submit);
}

export function download(text, filename, type) {
  const a = h('a', { href: URL.createObjectURL(new Blob([text], { type })), download: filename });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

export function pickFile(accept, onpick) {
  const input = h('input', { type: 'file', accept, onchange: () => { if (input.files[0]) onpick(input.files[0]); } });
  input.click();
}
