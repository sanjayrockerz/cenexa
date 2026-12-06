"use client";

import { useEffect, useState, type InputHTMLAttributes } from "react";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "value" | "onChange"> & {
  value: number;
  onValueChange: (value: number) => void;
  integerOnly?: boolean;
};

/** Keeps an editable text buffer so clearing a controlled number never writes 0 back per keystroke. */
export function NumericInput({ value, onValueChange, integerOnly = false, ...props }: Props) {
  const [draft, setDraft] = useState(String(value ?? ""));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) setDraft(String(value ?? ""));
  }, [value, focused]);

  return (
    <input
      {...props}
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
        const validPattern = integerOnly ? /^\d*$/ : /^\d*(?:\.\d*)?$/;
        if (!validPattern.test(raw)) return;
        const normalized = raw.replace(/^0+(?=\d)/, "");
        setDraft(normalized);
        if (normalized !== "" && normalized !== ".") {
          const parsed = Number(normalized);
          const min = props.min === undefined ? undefined : Number(props.min);
          const max = props.max === undefined ? undefined : Number(props.max);
          const rangeError = Number.isFinite(parsed) && min !== undefined && parsed < min
            ? `Enter a value of at least ${min}.`
            : Number.isFinite(parsed) && max !== undefined && parsed > max
              ? `Enter a value no greater than ${max}.`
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
