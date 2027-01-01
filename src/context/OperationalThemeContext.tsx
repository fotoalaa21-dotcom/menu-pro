import React, { createContext, useContext, useState, useEffect } from 'react';

export type OperationalTheme = 'light' | 'dark';
export type OperationalOrientation = 'auto' | 'landscape' | 'portrait';

interface OperationalThemeContextType {
  theme: OperationalTheme;
  toggleTheme: () => void;
  orientation: OperationalOrientation;
  setOrientation: (orientation: OperationalOrientation) => void;
  toggleOrientation: () => void;
}

const OperationalThemeContext = createContext<OperationalThemeContextType>({
  theme: 'light',
  toggleTheme: () => {},
  orientation: 'auto',
  setOrientation: () => {},
  toggleOrientation: () => {},
});

export const useOperationalTheme = () => useContext(OperationalThemeContext);

export const OperationalThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Default to 'light' mode as requested by user
  const [theme, setTheme] = useState<OperationalTheme>(() => {
    try {
      const saved = localStorage.getItem('garson_op_theme');
      if (saved === 'dark' || saved === 'light') return saved;
      return 'light';
    } catch {
      return 'light';
    }
  });

  const [orientation, setOrientation] = useState<OperationalOrientation>(() => {
    try {
      const saved = localStorage.getItem('garson_op_orientation');
      if (saved === 'landscape' || saved === 'portrait' || saved === 'auto') return saved;
      // Default to 'landscape' for full computer/tablet display layout
      return 'landscape';
    } catch {
      return 'landscape';
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('garson_op_theme', theme);
    } catch {}
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem('garson_op_orientation', orientation);
    } catch {}
  }, [orientation]);

  const toggleTheme = () => {
    setTheme(prev => (prev === 'light' ? 'dark' : 'light'));
  };

  const toggleOrientation = () => {
    setOrientation(prev => (prev === 'landscape' ? 'portrait' : 'landscape'));
  };

  return (
    <OperationalThemeContext.Provider
      value={{
        theme,
        toggleTheme,
        orientation,
        setOrientation,
        toggleOrientation,
      }}
    >
      <div 
        data-op-theme={theme} 
        data-op-orientation={orientation}
        className={`w-full transition-colors duration-200 ${
          theme === 'light' ? 'op-light-mode text-slate-900' : 'op-dark-mode text-slate-100'
        } ${
          orientation === 'landscape' ? 'op-forced-landscape' : orientation === 'portrait' ? 'op-forced-portrait' : ''
        }`}
      >
        {children}
      </div>
    </OperationalThemeContext.Provider>
  );
};
