import { memo } from 'react';

interface DebouncedSearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  className: string;
  ariaLabel?: string;
  onFocus?: () => void;
  onBlur?: () => void;
}

export const DebouncedSearchInput = memo(function DebouncedSearchInput({
  value,
  onChange,
  placeholder,
  className,
  ariaLabel,
  onFocus,
  onBlur,
}: DebouncedSearchInputProps) {
  return (
    <input
      type="text"
      inputMode="search"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      onFocus={onFocus}
      onBlur={onBlur}
      placeholder={placeholder}
      aria-label={ariaLabel}
      className={className}
      autoComplete="off"
      autoCapitalize="off"
      spellCheck={false}
      enterKeyHint="search"
    />
  );
});
