import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

interface PasswordInputProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: 'current-password' | 'new-password';
  placeholder?: string;
  className: string;
}

/** A password field with a button that shows or hides what was typed. */
export function PasswordInput({
  id,
  value,
  onChange,
  autoComplete,
  placeholder,
  className,
}: PasswordInputProps) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;

  return (
    <div className="relative">
      <input
        id={id}
        type={visible ? 'text' : 'password'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        autoCapitalize="off"
        spellCheck={false}
        className={`${className} pr-10`}
        required
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        aria-pressed={visible}
        aria-controls={id}
        className="absolute inset-y-0 right-0 flex items-center px-3 text-[#7B7058] hover:text-[#111111] cursor-pointer rounded-r-full"
      >
        <Icon className="w-4 h-4" aria-hidden="true" />
      </button>
    </div>
  );
}
