import React, { useState, useEffect, useRef } from 'react';
import { Search, X } from 'lucide-react';
import { Input } from '../../../components/input';
import { useDebounce } from 'use-debounce';

interface SearchBoxProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  debounceMs?: number;
}

const SearchBox: React.FC<SearchBoxProps> = ({ 
  value, 
  onChange, 
  placeholder = "Search...",
  debounceMs = 300 
}) => {
  const [localValue, setLocalValue] = useState(value);
  const [debouncedValue] = useDebounce(localValue, debounceMs);
  // Track if the last change was an external reset (prop change)
  const isExternalReset = useRef(false);

  // Sync local value with prop value (for external resets)
  useEffect(() => {
    if (value !== localValue) {
      isExternalReset.current = true;
      setLocalValue(value);
    }
  }, [value]);

  // Trigger parent onChange only when debounced value changes from user typing
  useEffect(() => {
    if (isExternalReset.current) {
      // Skip — this debounce flush was triggered by an external reset
      isExternalReset.current = false;
      return;
    }
    if (debouncedValue !== value) {
      onChange(debouncedValue);
    }
  }, [debouncedValue]);

  return (
    <div className="relative">
      <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
      <Input
        type="text"
        value={localValue}
        onChange={(e) => setLocalValue(e.target.value)}
        placeholder={placeholder}
        className="h-8 w-48 pl-8 pr-8 text-xs border-gray-200 focus:ring-1 focus:ring-blue-500"
      />
      {localValue && (
        <button
          onClick={() => setLocalValue('')}
          className="absolute right-2 top-1/2 -translate-y-1/2 h-4 w-4 rounded-full hover:bg-gray-200 flex items-center justify-center transition-colors"
        >
          <X className="h-3 w-3 text-gray-500" />
        </button>
      )}
    </div>
  );
};

export default SearchBox;