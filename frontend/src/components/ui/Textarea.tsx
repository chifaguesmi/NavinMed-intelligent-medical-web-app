import React from 'react';

interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
}

export default function Textarea({
  label,
  error,
  className,
  ...props
}: TextareaProps) {
  return (
    <div className="flex flex-col">
      {label && (
        <label className="label-navin mb-2">
          {label}
        </label>
      )}
      <textarea
        className={`textarea-navin ${error ? 'border-red-500' : ''} ${className || ''}`}
        {...props}
      />
      {error && <span className="text-red-500 text-sm mt-1">{error}</span>}
    </div>
  );
}
