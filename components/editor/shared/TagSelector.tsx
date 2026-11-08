
import React from 'react';

interface TagSelectorProps {
  label: string;
  options: string[];
  selected: string[];
  onChange: (selected: string[]) => void;
  color?: 'red' | 'green' | 'blue' | 'purple';
}

export const TagSelector: React.FC<TagSelectorProps> = ({ label, options, selected, onChange, color = 'blue' }) => {
  
  const toggleTag = (tag: string) => {
    if (selected.includes(tag)) {
      onChange(selected.filter(t => t !== tag));
    } else {
      onChange([...selected, tag]);
    }
  };

  const getColors = (isActive: boolean) => {
    if (!isActive) return 'bg-stone-900 border-stone-800 text-stone-500 hover:border-stone-600';
    switch (color) {
      case 'red': return 'bg-red-900/30 border-red-500 text-red-200';
      case 'green': return 'bg-green-900/30 border-green-500 text-green-200';
      case 'purple': return 'bg-purple-900/30 border-purple-500 text-purple-200';
      default: return 'bg-blue-900/30 border-blue-500 text-blue-200';
    }
  };

  return (
    <div className="w-full">
      <label className="block text-xs uppercase font-bold text-stone-400 mb-2">{label}</label>
      <div className="flex flex-wrap gap-2">
        {options.map(opt => {
          const isActive = selected.includes(opt);
          return (
            <button
              key={opt}
              onClick={() => toggleTag(opt)}
              className={`px-4 py-2 rounded text-xs font-bold uppercase tracking-wide border transition-all touch-manipulation ${getColors(isActive)}`}
            >
              {opt}
            </button>
          );
        })}
      </div>
    </div>
  );
};
