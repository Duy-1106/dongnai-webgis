"use client";

interface DeerMascotProps {
  className?: string;
}

export default function DeerMascot({ className = "h-5 w-5" }: DeerMascotProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Nen tron xanh Dong Nai */}
      <circle cx="32" cy="32" r="30" fill="#0F172A" stroke="#F59E0B" strokeWidth="2.5" />
      {/* Sung nai vang ben trai & phai */}
      <path
        d="M22 22 C18 15, 14 12, 12 8 M17 15 C20 12, 22 10, 23 8 M19 18 C15 17, 13 17, 11 16"
        stroke="#FBBF24"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M42 22 C46 15, 50 12, 52 8 M47 15 C44 12, 42 10, 41 8 M45 18 C49 17, 51 17, 53 16"
        stroke="#FBBF24"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Tai trai & phai */}
      <ellipse cx="18" cy="28" rx="6" ry="3.5" transform="rotate(-25 18 28)" fill="#D97706" />
      <ellipse cx="18" cy="28" rx="3.2" ry="1.8" transform="rotate(-25 18 28)" fill="#FDE68A" />
      <ellipse cx="46" cy="28" rx="6" ry="3.5" transform="rotate(25 46 28)" fill="#D97706" />
      <ellipse cx="46" cy="28" rx="3.2" ry="1.8" transform="rotate(25 46 28)" fill="#FDE68A" />
      {/* Khuon mat chu nai vang */}
      <path
        d="M20 26 C20 19, 44 19, 44 26 C44 37, 39 48, 32 50 C25 48, 20 37, 20 26 Z"
        fill="#F59E0B"
      />
      {/* Vung mom sang */}
      <ellipse cx="32" cy="43" rx="8.5" ry="6.5" fill="#FEF3C7" />
      {/* Mat sang than thien */}
      <circle cx="26" cy="33" r="2.6" fill="#0F172A" />
      <circle cx="26.9" cy="32.1" r="0.9" fill="#FFFFFF" />
      <circle cx="38" cy="33" r="2.6" fill="#0F172A" />
      <circle cx="38.9" cy="32.1" r="0.9" fill="#FFFFFF" />
      {/* Ma hong */}
      <ellipse cx="22.5" cy="37.5" rx="2.3" ry="1.3" fill="#FB7185" fillOpacity="0.65" />
      <ellipse cx="41.5" cy="37.5" rx="2.3" ry="1.3" fill="#FB7185" fillOpacity="0.65" />
      {/* Mui va nu cuoi */}
      <ellipse cx="32" cy="40.5" rx="3.2" ry="2.2" fill="#451A03" />
      <path
        d="M29.2 44.5 Q32 47 34.8 44.5"
        stroke="#78350F"
        strokeWidth="1.8"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}
