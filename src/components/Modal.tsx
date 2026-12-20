import React from 'react';
import { Icon } from './Icon';

interface ModalProps {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
}

export function Modal({ open, title, subtitle, onClose, children }: ModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-light-primary/50 flex items-center justify-center p-gutter-md"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="bg-light-surface border border-light-outline-variant rounded-md shadow-lg max-w-lg w-full p-gutter-lg flex flex-col gap-gutter-md max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-gutter-md">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">{title}</h2>
            {subtitle && (
              <p className="font-body text-body-sm text-light-on-surface-variant mt-1">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="text-light-on-surface-variant hover:text-light-on-surface p-1 rounded-sm"
          >
            <Icon name="close" size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
