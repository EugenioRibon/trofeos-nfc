"use client";

import { useRef, useTransition } from "react";
import { CheckboxField } from "@/components/ui/Field";
import styles from "./ConsentToggle.module.css";

interface Props {
  awardId: string;
  checked: boolean;
  label: string;
  hint: string;
  action: (awardId: string, data: FormData) => Promise<void>;
}

/** Casilla de consentimiento que se guarda al marcarla o desmarcarla. */
export function ConsentToggle({ awardId, checked, label, hint, action }: Props) {
  const formRef = useRef<HTMLFormElement>(null);
  const [pending, start] = useTransition();
  return (
    <form
      ref={formRef}
      action={(data) => start(() => action(awardId, data))}
      className={pending ? styles.pending : undefined}
    >
      <CheckboxField
        id="consentGiven"
        name="consentGiven"
        label={label}
        hint={hint}
        defaultChecked={checked}
        disabled={pending}
        onChange={() => formRef.current?.requestSubmit()}
      />
    </form>
  );
}
