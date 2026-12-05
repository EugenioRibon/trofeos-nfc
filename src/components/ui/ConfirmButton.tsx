"use client";

import { useRef, type ReactNode } from "react";
import { Button, type ButtonProps } from "./Button";
import styles from "./ConfirmButton.module.css";

interface ConfirmButtonProps extends Omit<ButtonProps, "onClick" | "type"> {
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  /** Acción de servidor del formulario que envuelve al botón. */
  onConfirm: () => void | Promise<void>;
  children: ReactNode;
}

/** Botón que pide confirmación en un <dialog> antes de ejecutar la acción. */
export function ConfirmButton({
  message,
  confirmLabel,
  cancelLabel,
  onConfirm,
  children,
  ...rest
}: ConfirmButtonProps) {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <Button type="button" onClick={() => ref.current?.showModal()} {...rest}>
        {children}
      </Button>
      <dialog ref={ref} className={styles.dialog}>
        <p className={styles.message}>{message}</p>
        <div className={styles.actions}>
          <Button type="button" variant="ghost" onClick={() => ref.current?.close()}>
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant="primary"
            onClick={async () => {
              ref.current?.close();
              await onConfirm();
            }}
          >
            {confirmLabel}
          </Button>
        </div>
      </dialog>
    </>
  );
}
