/**
 * Reusable mobile/phone input with a country code prefix selector.
 * Stores value as `${dialCode} ${digits}` (e.g., "+91 9876543210") so existing
 * string state, storage, and display stay 100% compatible.
 */
import { type ChangeEvent } from 'react';

export const COUNTRY_CODES = [
  { code: '+91', label: 'IN +91' },
  { code: '+1', label: 'US +1' },
  { code: '+44', label: 'UK +44' },
  { code: '+971', label: 'AE +971' },
  { code: '+65', label: 'SG +65' },
  { code: '+61', label: 'AU +61' },
  { code: '+49', label: 'DE +49' },
  { code: '+81', label: 'JP +81' },
] as const;

export function splitPhoneValue(raw: string): { dialCode: string; localNumber: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { dialCode: '+91', localNumber: '' };

  for (const c of COUNTRY_CODES) {
    if (trimmed.startsWith(c.code)) {
      return {
        dialCode: c.code,
        localNumber: trimmed.slice(c.code.length).replace(/^\s+/, '').replace(/\D/g, ''),
      };
    }
  }
  return { dialCode: '+91', localNumber: trimmed.replace(/\D/g, '') };
}

export function isValidPhoneNumber(raw: string): boolean {
  const { dialCode, localNumber } = splitPhoneValue(raw);
  if (!localNumber) return false;
  if (dialCode === '+91') {
    return localNumber.length === 10 || (localNumber.length === 12 && localNumber.startsWith('91'));
  }
  return localNumber.length >= 7 && localNumber.length <= 15;
}

interface PhoneInputProps {
  id: string;
  value: string;
  onChange: (nextValue: string) => void;
  placeholder?: string;
  autoComplete?: string;
  invalid?: boolean;
  className?: string;
}

export function PhoneInput({
  id,
  value,
  onChange,
  placeholder = '9876543210',
  autoComplete = 'tel-national',
  invalid = false,
  className = '',
}: PhoneInputProps) {
  const { dialCode, localNumber } = splitPhoneValue(value);

  const handleCodeChange = (e: ChangeEvent<HTMLSelectElement>) => {
    const nextCode = e.target.value;
    onChange(localNumber ? `${nextCode} ${localNumber}` : `${nextCode} `);
  };

  const handleDigitsChange = (e: ChangeEvent<HTMLInputElement>) => {
    const digits = e.target.value.replace(/\D/g, '').slice(0, dialCode === '+91' ? 10 : 15);
    onChange(digits ? `${dialCode} ${digits}` : '');
  };

  return (
    <div
      className={`flex w-full overflow-hidden rounded-xl border bg-[#F7F9FC] transition-colors focus-within:bg-white focus-within:ring-2 ${
        invalid
          ? 'border-[#B91C1C] focus-within:border-[#B91C1C] focus-within:ring-[#B91C1C]/25'
          : 'border-[#CBD8EA] focus-within:border-[#0367D9] focus-within:ring-[#0367D9]/25'
      } ${className}`}
    >
      <label htmlFor={`${id}-code`} className="sr-only">
        Country code
      </label>
      <select
        id={`${id}-code`}
        value={dialCode}
        onChange={handleCodeChange}
        className="font-mono-spec shrink-0 border-r border-[#CBD8EA] bg-[#EEF3FA] px-2 py-2.5 text-[13px] font-semibold text-[#062758] focus-visible:outline-none"
      >
        {COUNTRY_CODES.map((c) => (
          <option key={c.code} value={c.code}>
            {c.label}
          </option>
        ))}
      </select>
      <input
        id={id}
        type="tel"
        inputMode="numeric"
        autoComplete={autoComplete}
        value={localNumber}
        onChange={handleDigitsChange}
        placeholder={placeholder}
        aria-invalid={invalid || undefined}
        className="font-mono-spec min-w-0 flex-1 bg-transparent px-3 py-2.5 text-[14px] text-[#011B42] placeholder:text-[#647B9C] focus-visible:outline-none"
      />
    </div>
  );
}
