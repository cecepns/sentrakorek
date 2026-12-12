export default function Logo({ size = 'md', showText = true, dark = false }) {
  const sizes = {
    sm: 'w-8 h-8 rounded-lg',
    md: 'w-9 h-9 rounded-xl',
    lg: 'w-12 h-12 rounded-2xl',
  };

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div className={`${sizes[size] || sizes.md} bg-orange-600 flex items-center justify-center shrink-0 shadow-xs`}>
        <svg viewBox="0 0 32 32" fill="none" className="w-2/3 h-2/3">
          <path
            d="M16 5C16 5 23 12 23 19C23 22.866 19.866 26 16 26C12.134 26 9 22.866 9 19C9 12 16 5 16 5Z"
            fill="white"
          />
          <path
            d="M16 14C16 14 19 17 19 20C19 21.6569 17.6569 23 16 23C14.3431 23 13 21.6569 13 20C13 17 16 14 16 14Z"
            fill="#EA580C"
          />
        </svg>
      </div>
      {showText && (
        <span className={`font-bold tracking-tight ${size === 'lg' ? 'text-xl' : 'text-base'} ${dark ? 'text-slate-900' : 'text-white'}`}>
          Cahaya Mulur Barokah
        </span>
      )}
    </div>
  );
}
