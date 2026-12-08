'use client';

import { createContext, useContext, type ReactNode } from 'react';

const InterfaceLanguage = createContext('fa-IR');

export function InterfaceLanguageProvider({ locale, children }: { locale: string; children: ReactNode }) {
  return <InterfaceLanguage.Provider value={locale}>{children}</InterfaceLanguage.Provider>;
}

export function useInterfaceLanguage() {
  return useContext(InterfaceLanguage);
}
