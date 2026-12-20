import React from 'react';

export const SmapBrandLogo: React.FC<{ className?: string }> = ({ className = 'h-12 w-14' }) => (
  <svg
    viewBox="0 0 64 52"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-label="SMAP logo mark"
  >
    <defs>
      <linearGradient id="smapBarGrad" x1="0" y1="52" x2="54" y2="4" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#4C1D95" />
        <stop offset="48%" stopColor="#7C3AED" />
        <stop offset="100%" stopColor="#A855F7" />
      </linearGradient>
      <filter id="smapLogoGlow" x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur stdDeviation="2.5" result="blur" />
        <feMerge>
          <feMergeNode in="blur" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
    </defs>
    <g filter="url(#smapLogoGlow)">
      {/* Ascending bars clipped diagonally like the SMAP mark */}
      <path d="M8 46L14 38V46H8Z" fill="url(#smapBarGrad)" opacity="0.9" />
      <path d="M18 46V31L26 24V46H18Z" fill="url(#smapBarGrad)" />
      <path d="M30 46V21L38 14V46H30Z" fill="url(#smapBarGrad)" />
      <path d="M42 46V12L52 6V46H42Z" fill="url(#smapBarGrad)" />
      <path
        d="M6 45C17 34 31 20 55 5"
        stroke="#C084FC"
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.7"
      />
    </g>
  </svg>
);

export const MegaphoneArtwork: React.FC<{
  className?: string;
  showRays?: boolean;
  uid?: string;
}> = ({ className = 'w-32 h-24', showRays = true, uid = 'banner' }) => {
  const bodyGrad = `megaBody-${uid}`;
  const bellGrad = `megaBell-${uid}`;
  const rimGrad = `megaRim-${uid}`;
  const glowId = `megaGlow-${uid}`;

  return (
    <svg
      viewBox="0 0 180 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={glowId} cx="52%" cy="48%" r="48%">
          <stop offset="0%" stopColor="#9333EA" stopOpacity="0.6" />
          <stop offset="55%" stopColor="#6B21A8" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={bodyGrad} x1="36" y1="78" x2="115" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1E1B4B" />
          <stop offset="30%" stopColor="#4C1D95" />
          <stop offset="58%" stopColor="#9333EA" />
          <stop offset="78%" stopColor="#E9D5FF" />
          <stop offset="100%" stopColor="#581C87" />
        </linearGradient>
        <linearGradient id={bellGrad} x1="78" y1="16" x2="128" y2="78" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#C4B5FD" />
          <stop offset="35%" stopColor="#7C3AED" />
          <stop offset="75%" stopColor="#2E1065" />
          <stop offset="100%" stopColor="#0F0A1E" />
        </linearGradient>
        <linearGradient id={rimGrad} x1="88" y1="14" x2="122" y2="82" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F3E8FF" />
          <stop offset="50%" stopColor="#A855F7" />
          <stop offset="100%" stopColor="#4C1D95" />
        </linearGradient>
      </defs>

      {/* Ambient radial glow */}
      <ellipse cx="90" cy="60" rx="80" ry="52" fill={`url(#${glowId})`} />

      {/* Handle */}
      <path
        d="M54 78L64 106C65.5 110 70.5 111.5 74.5 110L79 108C82.5 106.5 84 102.5 82.5 99L74 74L54 78Z"
        fill="#1E1633"
        stroke="#7C3AED"
        strokeOpacity="0.6"
        strokeWidth="1.4"
      />
      <path
        d="M61 81L69 104"
        stroke="#C084FC"
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.45"
      />

      {/* Back cap */}
      <path
        d="M36 67C32 69 30 74 33 80C36 86 42 88 46 86L56 80L45 62L36 67Z"
        fill="#120E1F"
        stroke="#9333EA"
        strokeOpacity="0.7"
        strokeWidth="1.3"
      />

      {/* Main horn cone */}
      <path
        d="M44 63L98 18L124 74L54 82C47 80 42 71 44 63Z"
        fill={`url(#${bodyGrad})`}
        stroke="#D8B4FE"
        strokeOpacity="0.65"
        strokeWidth="1.2"
      />

      {/* Metallic top specular streak */}
      <path
        d="M50 62L98 24L104 34L54 68Z"
        fill="#F5D0FE"
        opacity="0.32"
      />
      <path
        d="M54 72L112 50L115 56L56 76Z"
        fill="#1E1B4B"
        opacity="0.55"
      />

      {/* Bell front face opening */}
      <ellipse
        cx="111"
        cy="46"
        rx="16"
        ry="31"
        transform="rotate(-24 111 46)"
        fill={`url(#${bellGrad})`}
        stroke={`url(#${rimGrad})`}
        strokeWidth="2.8"
      />
      <ellipse
        cx="113"
        cy="45"
        rx="10.5"
        ry="21"
        transform="rotate(-24 113 45)"
        fill="#0A0614"
        stroke="#A855F7"
        strokeOpacity="0.4"
        strokeWidth="1.2"
      />
      {/* Inner cone center dome */}
      <ellipse
        cx="109"
        cy="47"
        rx="5"
        ry="9"
        transform="rotate(-24 109 47)"
        fill="#9333EA"
        opacity="0.75"
      />

      {/* Purple collar band */}
      <path
        d="M56 53L73 80"
        stroke="#C084FC"
        strokeWidth="4.5"
        strokeLinecap="round"
        opacity="0.55"
      />

      {/* Sound burst rays */}
      {showRays && (
        <g strokeLinecap="round">
          <path d="M132 24L147 13" stroke="#A855F7" strokeWidth="2.6" />
          <path d="M138 35L160 28" stroke="#C084FC" strokeWidth="2.6" />
          <path d="M141 48L165 46" stroke="#9333EA" strokeWidth="2.2" />
          <path d="M139 60L158 64" stroke="#7E22CE" strokeWidth="2.2" />
          <path d="M134 71L146 79" stroke="#6B21A8" strokeWidth="2" />
          <circle cx="154" cy="18" r="2" fill="#E9D5FF" opacity="0.85" />
          <circle cx="166" cy="39" r="1.8" fill="#C084FC" opacity="0.7" />
        </g>
      )}
    </svg>
  );
};

export const WalletArtwork: React.FC<{ className?: string }> = ({ className = 'w-44 h-36' }) => (
  <svg
    viewBox="0 0 210 155"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <defs>
      <radialGradient id="walletAmbient" cx="50%" cy="55%" r="50%">
        <stop offset="0%" stopColor="#9333EA" stopOpacity="0.65" />
        <stop offset="55%" stopColor="#6D28D9" stopOpacity="0.22" />
        <stop offset="100%" stopColor="#000000" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="walletBodyGrad" x1="36" y1="30" x2="152" y2="128" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#2E1065" />
        <stop offset="42%" stopColor="#1A0B38" />
        <stop offset="100%" stopColor="#0B0419" />
      </linearGradient>
      <linearGradient id="walletEdgeGlow" x1="36" y1="24" x2="158" y2="128" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#E9D5FF" />
        <stop offset="45%" stopColor="#A855F7" />
        <stop offset="100%" stopColor="#6D28D9" />
      </linearGradient>
      <linearGradient id="walletFlapGrad" x1="112" y1="62" x2="160" y2="96" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#5B21B6" />
        <stop offset="100%" stopColor="#1E103D" />
      </linearGradient>
      <linearGradient id="coinGrad" x1="126" y1="74" x2="176" y2="128" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#A855F7" />
        <stop offset="52%" stopColor="#6D28D9" />
        <stop offset="100%" stopColor="#3B0764" />
      </linearGradient>
      <filter id="walletNeon" x="-25%" y="-25%" width="150%" height="150%">
        <feGaussianBlur stdDeviation="4" result="blur" />
        <feMerge>
          <feMergeNode in="blur" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
    </defs>

    {/* Ambient purple aura */}
    <ellipse cx="105" cy="82" rx="92" ry="62" fill="url(#walletAmbient)" />
    {/* Bottom contact glow reflection */}
    <ellipse cx="104" cy="130" rx="68" ry="12" fill="#8B3DFF" opacity="0.32" />

    {/* Top edge back fold & peeking card */}
    <path
      d="M44 46L138 18C144 16 150 20 151 26L154 44L46 66L44 46Z"
      fill="#3B0764"
      stroke="#C084FC"
      strokeWidth="1.6"
      opacity="0.9"
    />
    <path
      d="M58 46L128 26C131 25 135 27 136 30L138 40L58 58V46Z"
      fill="#6D28D9"
      opacity="0.6"
    />

    {/* Main glowing wallet body */}
    <g filter="url(#walletNeon)">
      <path
        d="M36 56C36 47 42 40 50 38L142 36C150 36 156 42 156 50V114C156 123 149 130 140 130H52C43 130 36 123 36 114V56Z"
        fill="url(#walletBodyGrad)"
        stroke="url(#walletEdgeGlow)"
        strokeWidth="2.4"
      />
    </g>

    {/* Side spine shading / stitched detail */}
    <path
      d="M44 52V112C44 118 49 122 55 122H136"
      stroke="#A855F7"
      strokeOpacity="0.45"
      strokeWidth="1.5"
      strokeDasharray="4 4"
      strokeLinecap="round"
    />
    <path
      d="M42 48C56 46 112 45 148 45"
      stroke="#F3E8FF"
      strokeOpacity="0.55"
      strokeWidth="1.6"
      strokeLinecap="round"
    />

    {/* Glossy vertical sheen on wallet face */}
    <path
      d="M60 46H88L72 126H46L60 46Z"
      fill="#A855F7"
      opacity="0.1"
    />

    {/* Clasp strap */}
    <rect
      x="114"
      y="64"
      width="46"
      height="30"
      rx="9"
      fill="url(#walletFlapGrad)"
      stroke="#C084FC"
      strokeWidth="2"
    />
    <circle cx="129" cy="79" r="5" fill="#E9D5FF" />

    {/* Floating glowing Rupee coin badge */}
    <g filter="url(#walletNeon)">
      <circle cx="152" cy="102" r="24" fill="url(#coinGrad)" stroke="#E9D5FF" strokeWidth="2.2" />
    </g>
    <circle cx="152" cy="102" r="18.5" fill="none" stroke="#D8B4FE" strokeOpacity="0.45" strokeWidth="1.2" />
    <text
      x="152"
      y="110"
      textAnchor="middle"
      fill="#FFFFFF"
      fontSize="24"
      fontWeight="700"
      fontFamily="Plus Jakarta Sans, sans-serif"
    >
      ₹
    </text>
  </svg>
);

export const MetaLoopIcon: React.FC<{ className?: string }> = ({ className = 'h-10 w-14' }) => (
  <svg
    viewBox="0 0 64 40"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="metaLoopGrad" x1="4" y1="20" x2="60" y2="20" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#0082FB" />
        <stop offset="50%" stopColor="#0064E0" />
        <stop offset="100%" stopColor="#0082FB" />
      </linearGradient>
    </defs>
    <path
      d="M18.2 31.8C11.4 31.8 6.8 26.8 6.8 20C6.8 13.1 11.7 8.2 18.4 8.2C23.5 8.2 27.2 11.6 31.9 19.3C36.6 26.9 40.3 31.8 45.8 31.8C52.6 31.8 57.2 26.8 57.2 20C57.2 13.1 52.3 8.2 45.6 8.2C40.5 8.2 36.8 11.6 32.1 19.3C27.4 26.9 23.7 31.8 18.2 31.8Z"
      stroke="url(#metaLoopGrad)"
      strokeWidth="6.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
