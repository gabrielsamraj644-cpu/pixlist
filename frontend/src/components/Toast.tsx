import { motion, AnimatePresence } from "framer-motion";
import { type ReactNode, useState, useEffect, useCallback } from "react";
import { AlertCircle, CheckCircle2, Info } from "lucide-react";

type ToastVariant = "success" | "error" | "info";

interface ToastItem {
  id: string;
  message: string;
  variant: ToastVariant;
}

let nextId = 0;
const createId = () => `toast-${++nextId}`;

/**
 * Toast context-free helper: call toast(message, variant) from anywhere
 * inside the app after <ToastProvider> is mounted.
 */
type ToastFn = (message: string, variant: ToastVariant) => void;

let toastFn: ToastFn = () => {
  /* no-op before provider mounts */
};

export const setToastFn = (fn: ToastFn) => {
  toastFn = fn;
};

/** Show a toast. Safe to call even before the provider mounts. */
export const toast = (message: string, variant: ToastVariant = "success") => {
  toastFn(message, variant);
};

interface ToastViewProps {
  message: string;
  variant: ToastVariant;
  onDone: () => void;
}

function ToastView({ message, variant, onDone }: ToastViewProps) {
  return (
    <motion.div
      className="toast"
      role="status"
      aria-live="polite"
      initial={{ opacity: 0, y: 10, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 6, scale: 0.97 }}
      transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
      onClick={onDone}
    >
      <span className="toast-pill">
        {variant === "success" ? (
          <CheckCircle2
            className="toast-icon is-success"
            size={14}
            strokeWidth={2.2}
            aria-hidden
          />
        ) : variant === "error" ? (
          <AlertCircle
            className="toast-icon is-error"
            size={14}
            strokeWidth={2.2}
            aria-hidden
          />
        ) : (
          <Info
            className="toast-icon is-info"
            size={14}
            strokeWidth={2.2}
            aria-hidden
          />
        )}
        {message}
      </span>
    </motion.div>
  );
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const remove = useCallback((id: string) => {
    setItems((previous) => previous.filter((item) => item.id !== id));
  }, []);

  const add = useCallback((message: string, variant: ToastVariant) => {
    const id = createId();
    setItems((previous) => [...previous, { id, message, variant }]);
  }, []);

  useEffect(() => {
    setToastFn(add);
    return () => setToastFn(() => {});
  }, [add]);

  useEffect(() => {
    const timers = items.map((item) =>
      window.setTimeout(() => remove(item.id), 3000),
    );
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [items, remove]);

  return (
    <>
      {children}
      <div className="toast-stack" aria-live="polite" aria-relevant="additions">
        <AnimatePresence mode="popLayout">
          {items.map((item) => (
            <ToastView
              key={item.id}
              message={item.message}
              variant={item.variant}
              onDone={() => remove(item.id)}
            />
          ))}
        </AnimatePresence>
      </div>
    </>
  );
}
