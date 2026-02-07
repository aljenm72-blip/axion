import * as React from "react";

type BrandLogoProps = React.SVGProps<SVGSVGElement> & {
  /** Size in px (applied to both width & height) */
  size?: number;
};

const BrandLogo: React.FC<BrandLogoProps> = ({ size = 160, ...props }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 120 140"
    xmlns="http://www.w3.org/2000/svg"
    role="img"
    aria-labelledby="brand-logo-title"
    {...props}
  >
    <title id="brand-logo-title">Brand Logo</title>
    <defs>
      {/* Gold gradient */}
      <linearGradient id="brandGradient" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#FDF2A3" />
        <stop offset="35%" stopColor="#F7C850" />
        <stop offset="100%" stopColor="#E39A24" />
      </linearGradient>

      {/* Outer glow */}
      <filter id="brandGlow" x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation="4" result="blur" />
        <feColorMatrix
          in="blur"
          type="matrix"
          values="
            1 0 0 0 0
            0 1 0 0 0
            0 0 0 0 0
            0 0 0 0.8 0"
          result="glow"
        />
        <feMerge>
          <feMergeNode in="glow" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
    </defs>

    <rect width="120" height="140" fill="transparent" />

    <g filter="url(#brandGlow)" stroke="url(#brandGradient)" fill="none">
      {/* Outer shield */}
      <path
        d="
          M60 6
          L110 30
          V74
          C110 98 94 120 60 134
          C26 120 10 98 10 74
          V30
          L60 6 Z
        "
        strokeWidth={7}
        strokeLinejoin="round"
        strokeLinecap="round"
      />

      {/* Inner maze / monogram */}
      {/* Left S-like path */}
      <path
        d="
          M28 36
          H54
          V46
          H38
          V66
          H32
          V92
          C32 102 40 110 52 116
        "
        strokeWidth={7}
        strokeLinejoin="round"
        strokeLinecap="round"
      />

      {/* Right mirrored path */}
      <path
        d="
          M92 36
          H66
          V46
          H82
          V66
          H88
          V92
          C88 102 80 110 68 116
        "
        strokeWidth={7}
        strokeLinejoin="round"
        strokeLinecap="round"
      />

      {/* Center vertical + fork */}
      <path
        d="
          M60 32
          V90
          M46 76
          L60 90
          L74 76
        "
        strokeWidth={7}
        strokeLinejoin="round"
        strokeLinecap="round"
      />

      {/* Bottom three rails */}
      <path
        d="
          M32 86
          C38 104 48 112 60 118
          C72 112 82 104 88 86
          M36 98
          C44 112 52 118 60 122
          C68 118 76 112 84 98
          M40 110
          C48 120 54 124 60 126
          C66 124 72 120 80 110
        "
        strokeWidth={7}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </g>
  </svg>
);

export default BrandLogo;
