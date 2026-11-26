'use client';

import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from 'react';
import type { HTMLAttributes, InputHTMLAttributes, ReactNode, Ref, SelectHTMLAttributes } from 'react';

type FieldProps = { label: string; hint?: string; error?: string; id?: string };

export function TextInput({ label, hint, error, id, className = '', ref, ...props }: FieldProps & InputHTMLAttributes<HTMLInputElement> & { ref?: Ref<HTMLInputElement> }) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const hintId = hint ? `${inputId}-hint` : undefined;
  const errorId = error ? `${inputId}-error` : undefined;
  return <div className="ds-field">
    <label className="ds-label" htmlFor={inputId}>{label}</label>
    <input {...props} ref={ref} id={inputId} className={`ds-input ${error ? 'ds-input-error' : ''} ${className}`.trim()}
      aria-invalid={error ? true : props['aria-invalid']}
      aria-describedby={[hintId, errorId, props['aria-describedby']].filter(Boolean).join(' ') || undefined} />
    {hint && <span className="ds-hint" id={hintId}>{hint}</span>}
    {error && <span className="ds-error" id={errorId}>{error}</span>}
  </div>;
}

export function Dropdown({ label, hint, error, id, className = '', children, ...props }: FieldProps & SelectHTMLAttributes<HTMLSelectElement>) {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  const hintId = hint ? `${selectId}-hint` : undefined;
  const errorId = error ? `${selectId}-error` : undefined;
  return <div className="ds-field">
    <label className="ds-label" htmlFor={selectId}>{label}</label>
    <span className="ds-select-wrap">
      <select {...props} id={selectId} className={`ds-select ${error ? 'ds-input-error' : ''} ${className}`.trim()}
        aria-invalid={error ? true : props['aria-invalid']}
        aria-describedby={[hintId, errorId, props['aria-describedby']].filter(Boolean).join(' ') || undefined}>{children}</select>
      <span className="ds-select-chevron" aria-hidden="true">⌄</span>
    </span>
    {hint && <span className="ds-hint" id={hintId}>{hint}</span>}
    {error && <span className="ds-error" id={errorId}>{error}</span>}
  </div>;
}

export function Card({ className = '', children, ...props }: HTMLAttributes<HTMLElement> & { children: ReactNode }) {
  return <article className={`ds-card ${className}`.trim()} {...props}>{children}</article>;
}

export function Modal({ open, title, onOpenChange, children, className = '' }: {
  open: boolean; title: string; onOpenChange: (open: boolean) => void; children: ReactNode; className?: string;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);
  return <dialog ref={dialogRef} className={`ds-modal ${className}`.trim()} aria-labelledby={titleId}
    onCancel={(event) => { event.preventDefault(); onOpenChange(false); }}
    onClose={() => { if (open) onOpenChange(false); }}>
    <div className="ds-modal-heading">
      <h2 id={titleId}>{title}</h2>
      <button className="ds-modal-close" type="button" onClick={() => onOpenChange(false)} aria-label="بستن پنجره">×</button>
    </div>
    <div className="ds-modal-content">{children}</div>
  </dialog>;
}

type ToastKind = 'success' | 'error' | 'info';
type Toast = { id: number; message: string; kind: ToastKind };
type ToastContextValue = { notify: (message: string, kind?: ToastKind) => void };
const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(0);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());
  const dismiss = useCallback((id: number) => {
    const timer = timers.current.get(id);
    if (timer) clearTimeout(timer);
    timers.current.delete(id);
    setToasts((items) => items.filter((item) => item.id !== id));
  }, []);
  const notify = useCallback((message: string, kind: ToastKind = 'info') => {
    const id = ++nextId.current;
    setToasts((items) => [...items.slice(-3), { id, message, kind }]);
    timers.current.set(id, setTimeout(() => dismiss(id), 5000));
  }, [dismiss]);
  useEffect(() => () => {
    for (const timer of timers.current.values()) clearTimeout(timer);
    timers.current.clear();
  }, []);
  return <ToastContext.Provider value={{ notify }}>
    {children}
    <div className="ds-toast-region" aria-label="اعلان‌ها">
      {toasts.map((toast) => <div className={`ds-toast ds-toast-${toast.kind}`} key={toast.id}
        role={toast.kind === 'error' ? 'alert' : 'status'}>
        <span>{toast.message}</span>
        <button type="button" onClick={() => dismiss(toast.id)} aria-label="بستن اعلان">×</button>
      </div>)}
    </div>
  </ToastContext.Provider>;
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used within ToastProvider');
  return context;
}
