import type { SVGProps } from 'react';

type Props = SVGProps<SVGSVGElement> & { size?: number };

export default function KanbanIcon({ size = 16, ...props }: Props) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <rect x="4" y="4" width="16" height="6" rx="1" />
      <rect x="4" y="14" width="10" height="6" rx="1" />
    </svg>
  );
}
