import { Icon } from './Icon';

interface ToastProps {
  message: string;
  tone: 'success' | 'info' | 'warning';
  onDismiss: () => void;
}

export function Toast({ message, tone, onDismiss }: ToastProps) {
  const iconName = tone === 'warning' ? 'warning' : tone === 'info' ? 'info' : 'check_circle';
  const iconColor =
    tone === 'warning' ? 'text-warning' : tone === 'info' ? 'text-dark-secondary' : 'text-success';

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-6 right-6 z-50 px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary shadow-md font-label text-label-md flex items-center gap-gutter-sm max-w-md"
    >
      <Icon name={iconName} size={18} className={iconColor} />
      <span className="flex-1">{message}</span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="text-light-on-primary/70 hover:text-light-on-primary"
      >
        <Icon name="close" size={16} />
      </button>
    </div>
  );
}
