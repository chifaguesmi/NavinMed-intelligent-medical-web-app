import React from 'react';

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'primary' | 'success' | 'warning' | 'error';
  children: React.ReactNode;
}

export default function Badge({
  variant = 'default',
  className,
  ...props
}: BadgeProps) {
  const baseClass = 'inline-flex items-center rounded-full px-3 py-1 text-sm font-medium';
  
  const variantClass = {
    default: 'badge-navin',
    primary: 'badge-navin-primary',
    success: 'bg-green-100 text-green-800',
    warning: 'bg-yellow-100 text-yellow-800',
    error: 'bg-red-100 text-red-800',
  }[variant];

  return (
    <span className={`${baseClass} ${variantClass} ${className || ''}`} {...props} />
  );
}
