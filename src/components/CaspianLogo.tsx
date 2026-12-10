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
    <div className={`relative shrink-0 ${SIZE_MAP[size]} ${className}`}>
      <img
        src={`${import.meta.env.BASE_URL}caspian-official-logo.webp`}
        alt="Caspian RolePlay"
        draggable={false}
        className="block w-full h-full object-contain select-none"
        decoding="async"
        fetchPriority="high"
      />
    </div>
  );
};
