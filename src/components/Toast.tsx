interface ToastProps {
  message: string | null;
}

export function Toast({ message }: ToastProps) {
  if (!message) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-20 left-1/2 -translate-x-1/2 z-[60] rounded-lg border border-[var(--accent-border)] bg-[var(--surface-modal)] px-4 py-2 text-xs font-semibold text-white shadow-xl whitespace-nowrap"
    >
      {message}
    </div>
  );
}
