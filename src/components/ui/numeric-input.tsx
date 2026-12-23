"use client";

import { useEffect, useState, type InputHTMLAttributes } from "react";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "value" | "onChange"> & {
  value: number;
  onValueChange: (value: number) => void;
  integerOnly?: boolean;
  fieldSize?: "compact" | "small" | "medium" | "large" | "flexible" | "full";
};

export function normalizeNumericDraft(raw: string, integerOnly = false): string | null {
  const pattern = integerOnly ? /^\d*$/ : /^\d*(?:\.\d*)?$/;
  if (!pattern.test(raw)) return null;
  return raw.replace(/^0+(?=\d)/, "");
}

/** Keeps an editable text buffer so clearing a controlled number never writes 0 back per keystroke. */
export function NumericInput({ value, onValueChange, integerOnly = false, fieldSize, className, ...props }: Props) {
  const [draft, setDraft] = useState(String(value ?? ""));
  const [focused, setFocused] = useState(false);
  const resolvedFieldSize = fieldSize || (integerOnly ? "compact" : "medium");

  useEffect(() => {
    if (!focused) setDraft(String(value ?? ""));
  }, [value, focused]);

  return (
    <input
      {...props}
      className={`admin-field--${resolvedFieldSize} admin-field--numeric ${className || ""}`.trim()}
      type="text"
      inputMode={integerOnly ? "numeric" : "decimal"}
      value={draft}
      onFocus={(event) => {
        setFocused(true);
        props.onFocus?.(event);
      }}
      onBlur={(event) => {
        setFocused(false);
        props.onBlur?.(event);
      }}
      onChange={(event) => {
        const raw = event.target.value;
        const normalized = normalizeNumericDraft(raw, integerOnly);
        if (normalized === null) return;
        setDraft(normalized);
        if (normalized !== "" && normalized !== ".") {
          const parsed = Number(normalized);
          const min = props.min === undefined ? undefined : Number(props.min);
          const max = props.max === undefined ? undefined : Number(props.max);
          const step = props.step === undefined || props.step === "any" ? undefined : Number(props.step);
          const stepBase = min ?? 0;
          const rangeError = Number.isFinite(parsed) && min !== undefined && parsed < min
            ? `Enter a value of at least ${min}.`
            : Number.isFinite(parsed) && max !== undefined && parsed > max
              ? `Enter a value no greater than ${max}.`
              : Number.isFinite(parsed) && step !== undefined && step > 0 && Math.abs((parsed - stepBase) / step - Math.round((parsed - stepBase) / step)) > 1e-8
                ? `Enter a value in increments of ${step}.`
              : "";
          event.currentTarget.setCustomValidity(rangeError);
          if (Number.isFinite(parsed) && !rangeError) onValueChange(parsed);
        } else {
          event.currentTarget.setCustomValidity(raw === "" && props.required ? "Enter a value." : "");
        }
      }}
    />
  );
}
