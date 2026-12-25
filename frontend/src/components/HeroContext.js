import { createContext, useContext } from 'react';

export const HeroContext = createContext();
export const useHero = () => useContext(HeroContext);
