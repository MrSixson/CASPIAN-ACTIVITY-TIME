import React from 'react';

interface CaspianLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_MAP = {
  sm: 'w-9 h-9',
  md: 'w-12 h-12',
  lg: 'w-20 h-20',
  xl: 'w-28 h-28',
};

export const CaspianLogo: React.FC<CaspianLogoProps> = ({ size = 'md', className = '' }) => {
  return (
    <div
      className={`relative shrink-0 overflow-hidden rounded-xl border border-[#F4C96B]/25 bg-[#070B12] ${SIZE_MAP[size]} ${className}`}
    >
      <img
        src="/src/assets/images/caspian_official_logo_1796835084355.jpg"
        alt="Caspian RolePlay Official Logo"
        referrerPolicy="no-referrer"
        className="w-full h-full object-contain select-none"
      />
    </div>
  );
};
