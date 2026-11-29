import React from 'react';

interface Props { checked: boolean; disabled?: boolean; onChange: (next: boolean) => void }

export const ConsentToggle: React.FC<Props> = ({ checked, disabled, onChange }) => (
  <div className="flex items-start justify-between gap-4 rounded-lg border p-4">
    <div>
      <p className="font-medium">Share my profile with companies</p>
      <p className="mt-1 text-sm text-muted-foreground">
        Off by default. When on, your resume is visible to companies as an anonymous card (skills and domain only — no name, email, phone or file name).
        Your contact details are only shared if you accept a contact request. You can turn this off at any time.
      </p>
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label="Share my profile with companies"
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 ${checked ? 'bg-primary' : 'bg-input'}`}
    >
      <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-background shadow transition-all ${checked ? 'left-[22px]' : 'left-0.5'}`} />
    </button>
  </div>
);
