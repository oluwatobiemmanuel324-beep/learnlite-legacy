import React from 'react';
import { BookOpen } from 'lucide-react';

export const Logo = ({ className = "w-12 h-12", showText = true }) => {
  return (
    <div className="flex items-center gap-3">
      {/* Check if logo image exists in public folder, otherwise render styled SVG brand badge */}
      <img 
        src="/logo.png" 
        alt="LearnLite Logo" 
        className={`${className} object-contain rounded-xl shadow-md`}
        onError={(e) => {
          // Fallback SVG Icon if /logo.png is missing
          e.target.style.display = 'none';
          if (e.target.nextSibling) {
            e.target.nextSibling.style.display = 'flex';
          }
        }}
      />
      <div className={`hidden ${className} bg-slate-600 rounded-xl items-center justify-center font-bold text-white text-xl shadow-lg border border-slate-400/30`}>
        <BookOpen size={22} aria-hidden="true" />
      </div>
      {showText && (
        <span className="text-xl font-extrabold tracking-tight text-white">
          Learn<span className="text-slate-400">Lite</span>
        </span>
      )}
    </div>
  );
};

export default Logo;
