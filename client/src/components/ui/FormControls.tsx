'use client';

import React, { useId } from 'react';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
  icon?: React.ReactNode;
}

export function Input({
  label,
  error,
  hint,
  icon,
  id,
  className = '',
  ...rest
}: InputProps) {
  const autoId = useId();
  const fieldId = id || autoId;

  return (
    <div className="space-y-1.5">
      {label && (
        <label
          htmlFor={fieldId}
          className="block text-[11px] font-bold uppercase tracking-wider text-muted"
        >
          {label}
        </label>
      )}
      <div className="relative">
        {icon && (
          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted pointer-events-none">
            {icon}
          </span>
        )}
        <input
          id={fieldId}
          aria-invalid={error ? true : undefined}
          className={`w-full ${
            icon ? 'pl-10 pr-3.5' : 'px-3.5'
          } py-2.5 rounded-xl bg-surface/75 border ${
            error
              ? 'border-danger focus:ring-danger/40'
              : 'border-border/20 focus:border-cyan/70 focus:ring-cyan/30'
          } text-sm text-text placeholder:text-muted/65 transition focus:outline-none focus:ring-2 ${className}`}
          {...rest}
        />
      </div>
      {error && <p className="text-[11px] font-medium text-danger">{error}</p>}
      {!error && hint && <p className="text-[11px] text-muted">{hint}</p>}
    </div>
  );
}

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  children: React.ReactNode;
}

export function Select({
  label,
  error,
  id,
  className = '',
  children,
  ...rest
}: SelectProps) {
  const autoId = useId();
  const fieldId = id || autoId;

  return (
    <div className="space-y-1.5">
      {label && (
        <label
          htmlFor={fieldId}
          className="block text-[11px] font-bold uppercase tracking-wider text-muted"
        >
          {label}
        </label>
      )}
      <select
        id={fieldId}
        aria-invalid={error ? true : undefined}
        className={`w-full px-3.5 py-2.5 rounded-xl bg-surface/80 border ${
          error
            ? 'border-danger focus:ring-danger/40'
            : 'border-border/20 focus:border-cyan/70 focus:ring-cyan/30'
        } text-sm font-medium text-text transition focus:outline-none focus:ring-2 ${className}`}
        {...rest}
      >
        {children}
      </select>
      {error && <p className="text-[11px] font-medium text-danger">{error}</p>}
    </div>
  );
}

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export function Textarea({
  label,
  error,
  hint,
  id,
  className = '',
  ...rest
}: TextareaProps) {
  const autoId = useId();
  const fieldId = id || autoId;

  return (
    <div className="space-y-1.5">
      {label && (
        <label
          htmlFor={fieldId}
          className="block text-[11px] font-bold uppercase tracking-wider text-muted"
        >
          {label}
        </label>
      )}
      <textarea
        id={fieldId}
        aria-invalid={error ? true : undefined}
        className={`w-full p-3 rounded-xl bg-surface/75 border ${
          error
            ? 'border-danger focus:ring-danger/40'
            : 'border-border/20 focus:border-cyan/70 focus:ring-cyan/30'
        } text-sm text-text placeholder:text-muted/65 transition focus:outline-none focus:ring-2 ${className}`}
        {...rest}
      />
      {error && <p className="text-[11px] font-medium text-danger">{error}</p>}
      {!error && hint && <p className="text-[11px] text-muted">{hint}</p>}
    </div>
  );
}
