import React, { useEffect, useRef, useState } from 'react';
import { VariableValue } from '../../../types';
import { coerceVariableValue } from '../../../services/variableEngine';
import { formatDelimitedList, parseDelimitedList } from '../../../services/editorInputService';

interface DelimitedTextInputProps {
  values: string[] | undefined;
  onChange: (nextValues: string[]) => void;
  delimiter?: string;
  joiner?: string;
  placeholder?: string;
  className?: string;
  ariaLabel?: string;
  testId?: string;
}

/**
 * Controlled input for comma- or pipe-separated string lists.
 * Keeps raw draft text while focused so typing delimiters or spaces never disappears,
 * while immediately emitting the parsed string[] to parent state.
 */
export const DelimitedTextInput: React.FC<DelimitedTextInputProps> = ({
  values,
  onChange,
  delimiter = ',',
  joiner,
  placeholder,
  className,
  ariaLabel,
  testId,
}) => {
  const effectiveJoiner = joiner ?? (delimiter === ',' ? ', ' : ` ${delimiter} `);
  const formattedProp = formatDelimitedList(values, effectiveJoiner);
  const [draft, setDraft] = useState<string>(formattedProp);
  const isFocusedRef = useRef(false);

  useEffect(() => {
    if (!isFocusedRef.current) {
      setDraft(formattedProp);
    }
  }, [formattedProp]);

  return (
    <input
      type="text"
      aria-label={ariaLabel}
      data-testid={testId}
      value={draft}
      placeholder={placeholder}
      className={className}
      onFocus={() => {
        isFocusedRef.current = true;
      }}
      onChange={(e) => {
        const raw = e.target.value;
        setDraft(raw);
        onChange(parseDelimitedList(raw, delimiter));
      }}
      onBlur={() => {
        isFocusedRef.current = false;
        const parsed = parseDelimitedList(draft, delimiter);
        setDraft(formatDelimitedList(parsed, effectiveJoiner));
        onChange(parsed);
      }}
    />
  );
};

interface CoercedValueInputProps {
  value: any;
  onChange: (nextValue: VariableValue) => void;
  coerce?: boolean;
  placeholder?: string;
  className?: string;
  ariaLabel?: string;
  testId?: string;
}

const formatCoercedValue = (val: any): string => {
  if (val === undefined || val === null) return '';
  if (typeof val === 'object') return JSON.stringify(val);
  return String(val);
};

/**
 * Text input that coerces numbers/booleans via coerceVariableValue without stripping
 * in-progress characters (spaces, trailing decimals, minus sign) while the user types.
 */
export const CoercedValueInput: React.FC<CoercedValueInputProps> = ({
  value,
  onChange,
  coerce = true,
  placeholder,
  className,
  ariaLabel,
  testId,
}) => {
  const formattedProp = formatCoercedValue(value);
  const [draft, setDraft] = useState<string>(formattedProp);
  const isFocusedRef = useRef(false);

  useEffect(() => {
    if (!isFocusedRef.current) {
      setDraft(formattedProp);
    }
  }, [formattedProp]);

  return (
    <input
      type="text"
      aria-label={ariaLabel}
      data-testid={testId}
      value={draft}
      placeholder={placeholder}
      className={className}
      onFocus={() => {
        isFocusedRef.current = true;
      }}
      onChange={(e) => {
        const raw = e.target.value;
        setDraft(raw);
        onChange(coerce ? coerceVariableValue(raw) : raw);
      }}
      onBlur={() => {
        isFocusedRef.current = false;
        const finalVal = coerce ? coerceVariableValue(draft) : draft;
        setDraft(formatCoercedValue(finalVal));
        onChange(finalVal);
      }}
    />
  );
};
