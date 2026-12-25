import React, { useState } from 'react';

import { HeroContext } from './HeroContext';

// Provider component
export const HeroProvider = ({ children }) => {
  const [heroVisible, setHeroVisible] = useState(false);

  return (
    <HeroContext.Provider value={{ heroVisible, setHeroVisible }}>
      {children}
    </HeroContext.Provider>
  );
};
