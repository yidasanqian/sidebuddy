import { useId } from "react";

function CatFace() {
  return (
    <>
      <path d="M46 84Q42 102 32 112Q30 115 36 113L62 90Z" fill="#fff" />
      <path d="M29 42Q26 24 31 13Q32 8 37 12L57 28Z" fill="#fff" />
      <path d="M99 42Q102 24 97 13Q96 8 91 12L71 28Z" fill="#fff" />
      <path d="M36 31L38 18L50 28Z" fill="#b0eac9" />
      <path d="M92 31L90 18L78 28Z" fill="#b0eac9" />
      <rect x="22" y="24" width="84" height="68" rx="30" fill="#fff" />
      <ellipse cx="48" cy="58" rx="6" ry="8" fill="#0d4f34" />
      <ellipse cx="80" cy="58" rx="6" ry="8" fill="#0d4f34" />
      <circle cx="46" cy="54" r="2.1" fill="#fff" />
      <circle cx="78" cy="54" r="2.1" fill="#fff" />
      <ellipse cx="35" cy="70" rx="6" ry="4" fill="#f7b6c8" opacity=".8" />
      <ellipse cx="93" cy="70" rx="6" ry="4" fill="#f7b6c8" opacity=".8" />
      <path d="M64 69Q67 69 67 72Q67 75 64 77Q61 75 61 72Q61 69 64 69Z" fill="#0d4f34" />
      <path
        d="M64 77Q59 82 55 78M64 77Q69 82 73 78"
        fill="none"
        stroke="#0d4f34"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <path
        d="M109 15C110.28 19.48 112.52 21.72 117 23C112.52 24.28 110.28 26.52 109 31C107.72 26.52 105.48 24.28 101 23C105.48 21.72 107.72 19.48 109 15Z"
        fill="#fff"
      />
    </>
  );
}

export function BrandMark({ className }: { className?: string }) {
  const gradientId = `buddy-mark-${useId().replace(/:/g, "")}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 128 128"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient
          id={gradientId}
          x1="18"
          y1="14"
          x2="110"
          y2="118"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#22A566" />
          <stop offset="1" stopColor="#11643F" />
        </linearGradient>
      </defs>
      <rect width="128" height="128" rx="29" fill={`url(#${gradientId})`} />
      <CatFace />
    </svg>
  );
}

export function BrandGlyph({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 128 128"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <CatFace />
    </svg>
  );
}
