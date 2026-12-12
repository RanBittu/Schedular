import React, { useLayoutEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/utils/cn';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
}

export function Button({
  className,
  variant = 'primary',
  size = 'md',
  children,
  ...props
}: ButtonProps) {
  const variants = {
    primary:
      'bg-[#3A422E] text-[#FEFAE0] hover:bg-[#2B2D26] dark:bg-accent-primary dark:text-bg-main dark:hover:bg-accent-hover shadow-sm',
    secondary:
      'bg-[#D4A373] text-[#2B2D26] font-semibold hover:bg-[#C79360] dark:bg-accent-secondary dark:text-bg-main dark:hover:bg-[#D2DCBA] shadow-sm',
    outline:
      'bg-white border border-[#E5DEC9] text-[#2B2D26] hover:bg-[#FAEDCD]/60 dark:bg-bg-card dark:border-border-subtle dark:text-text-primary dark:hover:bg-bg-elevated',
    ghost:
      'bg-transparent text-[#6B705C] hover:bg-[#E9EDC9]/70 hover:text-[#2B2D26] dark:text-text-secondary dark:hover:bg-bg-elevated dark:hover:text-text-primary',
    danger:
      'bg-[#C86D51]/15 text-[#9C4228] hover:bg-[#C86D51]/25 dark:bg-danger-bg dark:text-danger-text dark:hover:bg-[#442926]',
  };

  const sizes = {
    sm: 'px-3 py-1.5 text-xs rounded-full gap-1.5',
    md: 'px-4 py-2 text-sm rounded-full gap-2',
    lg: 'px-5 py-2.5 text-sm rounded-full gap-2',
  };

  return (
    <button
      className={cn(
        'inline-flex min-h-11 min-w-11 items-center justify-center font-medium transition-all duration-150 disabled:opacity-50 disabled:pointer-events-none',
        variant === 'outline' && 'mobile-glass-control',
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function Card({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'mobile-glass-card bg-bg-card rounded-[20px] border border-[#EDE6D0] shadow-card transition-shadow dark:bg-bg-card dark:border-border-subtle',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: 'sage' | 'olive' | 'bronze' | 'terracotta' | 'neutral';
}

export function Badge({ className, tone = 'olive', children, ...props }: BadgeProps) {
  const tones = {
    sage: 'bg-[#CCD5AE]/70 text-[#2B2D26] dark:bg-success-bg dark:text-success-text',
    olive: 'bg-[#E9EDC9] text-[#3A422E] dark:bg-success-bg dark:text-accent-secondary',
    bronze: 'bg-[#FAEDCD] text-[#7D552D] dark:bg-holiday-bg dark:text-holiday-text',
    terracotta: 'bg-[#F8E2DA] text-[#9C4228] dark:bg-danger-bg dark:text-danger-text',
    neutral: 'bg-[#F3EFE0] text-[#6B705C] dark:bg-neutral-bg dark:text-neutral-text',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold tracking-tight',
        tones[tone],
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
}

interface SubjectBadgeProps {
  subject: string;
  badgeStyle: { bg: string; text: string; dot: string };
  className?: string;
}

export function SubjectBadge({ subject, badgeStyle, className }: SubjectBadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex min-w-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold',
        badgeStyle.bg,
        badgeStyle.text,
        className
      )}
    >
      <span
        className="h-1.5 w-1.5 shrink-0 rounded-full"
        style={{ backgroundColor: badgeStyle.dot }}
      />
      <span className="min-w-0 break-words">{subject || 'Uncategorized'}</span>
    </span>
  );
}

export function RequiredMark() {
  return <span aria-hidden="true" className="ml-1 font-bold text-red-700 dark:text-red-400">*</span>;
}

export function Input({
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        'min-h-11 w-full min-w-0 rounded-xl border border-[#E5DEC9] bg-white px-3.5 py-2 text-base text-[#2B2D26] sm:text-sm placeholder:text-[#6B705C]/70 focus:border-[#D4A373] focus:outline-none focus:ring-2 focus:ring-[#CCD5AE]/50 dark:bg-bg-elevated dark:border-border-subtle dark:text-text-primary dark:placeholder:text-neutral-text dark:focus:border-accent-primary dark:focus:ring-[var(--accent-primary-tint)]',
        className
      )}
      {...props}
    />
  );
}

export function Select({
  className,
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        'min-h-11 w-full min-w-0 rounded-xl border border-[#E5DEC9] bg-white px-3.5 py-2 text-base text-[#2B2D26] sm:text-sm focus:border-[#D4A373] focus:outline-none focus:ring-2 focus:ring-[#CCD5AE]/50 dark:bg-bg-elevated dark:border-border-subtle dark:text-text-primary dark:focus:border-accent-primary dark:focus:ring-[var(--accent-primary-tint)]',
        className
      )}
      {...props}
    >
      {children}
    </select>
  );
}

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidthClass?: string;
  closeDisabled?: boolean;
  footer?: React.ReactNode;
  children: React.ReactNode;
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  maxWidthClass = 'max-w-lg',
  closeDisabled = false,
  footer,
  children,
}: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!open || !dialog) return;
    if (!dialog.open) dialog.showModal();
    return () => { if (dialog.open) dialog.close(); };
  }, [open]);

  if (!open) return null;

  return (
    <dialog ref={dialogRef} aria-label={title}
      className="mobile-glass-dialog fixed inset-0 m-0 h-full max-h-none w-full max-w-none bg-transparent p-0 text-text-primary backdrop:bg-[#2B2D26]/45 backdrop:backdrop-blur-sm dark:backdrop:bg-bg-main/80"
      onCancel={(event) => { event.preventDefault(); if (!closeDisabled) onClose(); }}
    >
      <div className="mobile-dialog-overlay flex h-full items-center justify-center p-2 sm:p-4"
        onClick={(event) => { if (!closeDisabled && event.target === event.currentTarget) onClose(); }}>
        <div className={cn(
          'mobile-dialog-panel flex max-h-[90dvh] w-full min-w-0 flex-col overflow-hidden rounded-[22px] border border-[#E5DEC9] bg-[#FEFAE0] shadow-2xl dark:border-border-subtle dark:bg-bg-card',
          maxWidthClass
        )}>
          <div className="mobile-dialog-header flex shrink-0 items-start justify-between gap-2 border-b border-[#E9E2CC] bg-[#FAEDCD]/65 px-4 py-3 dark:border-border-subtle dark:bg-bg-elevated sm:px-6 sm:py-4">
            <div className="min-w-0 [overflow-wrap:anywhere]">
              <h3 className="mobile-dialog-title text-lg font-bold text-[#2B2D26] dark:text-text-primary">{title}</h3>
              {subtitle && (
                <p className="text-xs text-[#6B705C] dark:text-text-secondary mt-0.5">{subtitle}</p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={closeDisabled}
              className="mobile-dialog-close grid size-11 shrink-0 place-items-center rounded-full text-[#6B705C] transition-colors hover:bg-[#E9EDC9] hover:text-[#2B2D26] disabled:opacity-50 dark:text-text-secondary dark:hover:bg-border-subtle dark:hover:text-text-primary"
              aria-label="Close modal"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="min-h-0 min-w-0 overflow-y-auto overscroll-contain p-3 sm:p-6">{children}</div>
          {footer && <div className="shrink-0 border-t border-border-subtle bg-bg-elevated px-3 py-2 sm:px-6">
            {footer}
          </div>}
        </div>
      </div>
    </dialog>
  );
}
