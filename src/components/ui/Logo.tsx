import type { SVGProps } from 'react';

export function DevStudioLogo(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      {...props}
    >
      <rect width="32" height="32" rx="8" fill="#161923" />
      <rect
        x="0.75"
        y="0.75"
        width="30.5"
        height="30.5"
        rx="7.25"
        stroke="#2E3344"
        strokeWidth="1.5"
      />
      <rect x="6.5" y="6.5" width="8.5" height="8.5" rx="2" fill="#6366F1" />
      <rect
        x="17"
        y="6.5"
        width="8.5"
        height="8.5"
        rx="2"
        stroke="#818CF8"
        strokeWidth="1.75"
      />
      <rect
        x="6.5"
        y="17"
        width="8.5"
        height="8.5"
        rx="2"
        stroke="#4B5268"
        strokeWidth="1.75"
      />
      <path
        d="M17 21.25H25.5M21.25 17V25.5"
        stroke="#A5B4FC"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}
