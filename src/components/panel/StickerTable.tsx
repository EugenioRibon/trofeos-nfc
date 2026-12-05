"use client";

import Link from "next/link";
import { useActionState, useState, useTransition } from "react";
import { Badge } from "@/components/ui/Badge";
import { Notice } from "@/components/ui/Notice";
import { Table } from "@/components/ui/Table";
import type { ActionState } from "@/lib/action-result";
import { t } from "@/lib/i18n";
import styles from "./StickerTable.module.css";

export interface StickerRow {
  id: string;
  code: string;
  status: "FREE" | "ASSIGNED" | "DISABLED";
  award: { id: string; title: string; recipientName: string } | null;
  batch: { id: string; label: string | null } | null;
}

export interface AwardOption {
  id: string;
  name: string;
  edition: string | null;
  awards: { id: string; title: string; recipientName: string; status: string }[];
}

interface Props {
  stickers: StickerRow[];
  events: AwardOption[];
  assign: (prev: ActionState, data: FormData) => Promise<ActionState>;
  toggle: (stickerId: string, enable: boolean) => Promise<ActionState>;
}

const TONES = { FREE: "neutral", ASSIGNED: "success", DISABLED: "danger" } as const;

export function StickerTable({ stickers, events, assign, toggle }: Props) {
  const [assignState, assignAction, assignPending] = useActionState(assign, null);
  const [toggleState, setToggleState] = useState<ActionState>(null);
  const [togglePending, startToggle] = useTransition();
  const labels = t.sticker;
  const state = toggleState ?? assignState;

  return (
    <div className={styles.wrap}>
      {state && !state.ok ? <Notice tone="error">{state.message}</Notice> : null}
      {state?.ok && state.message ? <Notice tone="success">{state.message}</Notice> : null}
      <Table>
        <thead>
          <tr>
            <th>{labels.code}</th>
            <th>{labels.filterStatus}</th>
            <th>{labels.award}</th>
            <th>{labels.filterBatch}</th>
            <th>{t.common.actions}</th>
          </tr>
        </thead>
        <tbody>
          {stickers.map((s) => (
            <tr key={s.id}>
              <td>
                <code className={styles.code}>{s.code}</code>
              </td>
              <td>
                <Badge tone={TONES[s.status]}>{t.sticker.status[s.status]}</Badge>
              </td>
              <td>
                {s.status === "DISABLED" ? (
                  <span className={styles.muted}>
                    {s.award ? `${s.award.title} · ${s.award.recipientName}` : "—"}
                  </span>
                ) : (
                  <form action={assignAction} className={styles.assignForm}>
                    <input type="hidden" name="stickerId" value={s.id} />
                    <select
                      name="awardId"
                      className={styles.select}
                      defaultValue={s.award?.id ?? ""}
                      aria-label={labels.award}
                      disabled={assignPending}
                      onChange={(e) => e.currentTarget.form?.requestSubmit()}
                    >
                      <option value="">{s.award ? labels.unassign : labels.assignTo}</option>
                      {events.map((ev) => (
                        <optgroup
                          key={ev.id}
                          label={`${ev.name}${ev.edition ? ` · ${ev.edition}` : ""}`}
                        >
                          {ev.awards.map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.title} · {a.recipientName}
                              {a.status !== "PUBLISHED"
                                ? ` (${t.award.status.DRAFT.toLowerCase()})`
                                : ""}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                  </form>
                )}
              </td>
              <td className={styles.muted}>
                {s.batch?.label ?? (s.batch ? labels.batchUnlabeled : "—")}
              </td>
              <td>
                <div className={styles.actions}>
                  <Link
                    href={`/panel/pegatinas/${s.id}/qr.png`}
                    target="_blank"
                    className={styles.action}
                  >
                    {labels.qr}
                  </Link>
                  <button
                    type="button"
                    className={styles.action}
                    disabled={togglePending}
                    onClick={() =>
                      startToggle(async () =>
                        setToggleState(await toggle(s.id, s.status === "DISABLED")),
                      )
                    }
                  >
                    {s.status === "DISABLED" ? labels.enable : labels.disable}
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </Table>
    </div>
  );
}
