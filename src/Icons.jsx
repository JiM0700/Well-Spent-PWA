/**
 * Unified crisp SVG icon set (consistent 1.75 stroke weight, rounded caps/joins).
 */

import React from 'react';

const ICON_PATHS = {
  home: (
    <>
      <rect x="3" y="3" width="7.5" height="7.5" rx="2" />
      <rect x="13.5" y="3" width="7.5" height="7.5" rx="2" />
      <rect x="3" y="13.5" width="7.5" height="7.5" rx="2" />
      <rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2" />
    </>
  ),
  activity: (
    <>
      <path d="M4 6h16M4 12h10M4 18h16" />
      <circle cx="19" cy="12" r="1.4" fill="currentColor" stroke="none" />
    </>
  ),
  trends: (
    <>
      <path d="M4 4v16h16" />
      <path d="m7 15 4-5 4 2.5 5-6.5" />
      <path d="M16 6h4v4" />
    </>
  ),
  bills: (
    <>
      <rect x="5" y="3" width="14" height="18" rx="3" />
      <path d="M9 8h6M9 12h6M9 16h3" />
    </>
  ),
  settings: (
    <>
      <path d="M4 7h16M4 17h16" />
      <circle cx="9" cy="7" r="2.8" />
      <circle cx="15" cy="17" r="2.8" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  search: (
    <>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="m16 16 4.5 4.5" />
    </>
  ),
  arrow: <path d="M5 12h14m-5-5 5 5-5 5" />,
  up: <path d="M6 16 18 4M6 4h12v12" />,
  down: <path d="m6 8 12 12M6 20h12V8" />,
  wallet: (
    <>
      <path d="M20 8V6a2 2 0 0 0-2-2H6a3 3 0 0 0 0 6h14v10H6a3 3 0 0 1-3-3V7" />
      <path d="M20 12h-5v4h5" />
    </>
  ),
  shield: (
    <>
      <path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6l8-3Z" />
      <path d="m8.5 12 2.5 2.5 4.5-5" />
    </>
  ),
  calendar: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="3" />
      <path d="M7 3v4m10-4v4M3 11h18M8 15h2m4 0h2" />
    </>
  ),
  spark: <path d="m12 3 2.3 6.2L20.5 12l-6.2 2.8L12 21l-2.3-6.2L3.5 12l6.2-2.8L12 3Z" />,
  edit: <path d="m14 5 5 5M4 20l5-1L20 8a2 2 0 0 0-5-5L4 14l-1 6Z" />,
  close: <path d="m6 6 12 12M6 18 18 6" />,
  check: <path d="m5 12 4.5 4.5L19 6.5" />,
  coffee: (
    <>
      <path d="M4 8h12v8a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V8Zm12 1h2a3 3 0 0 1 0 6h-2" />
      <path d="M7 3v2m5-2v2" />
    </>
  ),
  transport: (
    <>
      <path d="M5 11 7 5h10l2 6" />
      <rect x="3" y="11" width="18" height="7" rx="2.5" />
      <circle cx="7.5" cy="15" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="16.5" cy="15" r="1.2" fill="currentColor" stroke="none" />
      <path d="M6 18v2m12-2v2" />
    </>
  ),
  bolt: <path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z" />,
  health: <path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6V3Z" />,
  bag: (
    <>
      <path d="M5 8h14l1.5 13h-17L5 8Z" />
      <path d="M8.5 8V6a3.5 3.5 0 0 1 7 0v2" />
    </>
  ),
  house: <path d="m3 10.5 9-7.5 9 7.5M5 9.5V21h14V9.5M10 21v-6h4v6" />,
  chevron: <path d="m9 5 7 7-7 7" />,
  moon: <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />,
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5" />
    </>
  ),
  download: <path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4" />,
  upload: <path d="M12 15V3m-5 5 5-5 5 5M4 16v4h16v-4" />,
  gauge: (
    <>
      <path d="M4 16a8 8 0 1 1 16 0" />
      <path d="m12 16 4-5" />
      <circle cx="12" cy="16" r="1.5" fill="currentColor" stroke="none" />
    </>
  ),
  flame: (
    <path d="M12 3c.5 3 4 4.8 4 9a4 4 0 0 1-8 0c0-1.9.9-3.6 2-5 .3 1.4 1.3 2 2 2 0-2.1-.6-4 0-6Z" />
  ),
  layers: (
    <>
      <path d="m12 3 9 4.5-9 4.5-9-4.5L12 3Z" />
      <path d="m3 12 9 4.5 9-4.5M3 16.5 12 21l9-4.5" />
    </>
  ),
  percent: (
    <>
      <path d="M19 5 5 19" />
      <circle cx="7" cy="7" r="2.2" />
      <circle cx="17" cy="17" r="2.2" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  trash: (
    <>
      <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />
    </>
  ),
};

export default function Icon({ name, size = 18, ...props }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {ICON_PATHS[name] || ICON_PATHS.spark}
    </svg>
  );
}
