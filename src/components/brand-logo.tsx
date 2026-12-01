import React from 'react';

export function BrandLogo({
  variant = 'single',
  size = 'md',
}: {
  variant?: 'single' | 'crossed';
  size?: 'sm' | 'md';
}) {
  const iconSize = size === 'sm' ? 'h-6 w-6' : 'h-7 w-7';
  const textSize = size === 'sm' ? 'text-base' : 'text-xl';

  return (
    <span className="inline-flex items-center gap-2.5">
      {variant === 'crossed' ? (
        <svg
          viewBox="0 0 32 32"
          fill="none"
          aria-hidden="true"
          className={`${iconSize} text-[#134E2E] dark:text-[#4ADE80]`}
        >
          <path
            d="M7 6L21.5 23.5C22.6 24.8 24.4 24.8 25.5 23.8C26.4 23 26.5 21.7 25.8 20.8"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M25 6L10.5 23.5C9.4 24.8 7.6 24.8 6.5 23.8C5.6 23 5.5 21.7 6.2 20.8"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="16" cy="25.5" r="2.2" fill="currentColor" />
        </svg>
      ) : (
        <svg
          viewBox="0 0 32 32"
          fill="none"
          aria-hidden="true"
          className={`${iconSize} text-[#134E2E] dark:text-[#4ADE80]`}
        >
          <path
            d="M20 5L11.2 23.2C10.2 25.2 7.8 26 6.2 25C4.8 24.1 4.6 22.1 5.7 20.6"
            stroke="currentColor"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="17.5" cy="24.2" r="2.4" fill="currentColor" />
        </svg>
      )}
      <span
        className={`${textSize} font-bold tracking-tight text-[#0F172A] dark:text-[#F1F5F9]`}
      >
        3T Hockey
      </span>
    </span>
  );
}
