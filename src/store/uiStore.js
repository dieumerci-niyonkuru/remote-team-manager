import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export const useUIStore = create(
  persist(
    (set) => ({
      theme: 'light',
      lang: 'en',
      sidebarCollapsed: false,
      mobileSidebarOpen: false,
      isSyncing: false,
      tourOpen: false,
      setTheme: (theme) => set({ theme }),
      setLang: (lang) => set({ lang }),
      toggleSidebar: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
      setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),
      setMobileSidebarOpen: (open) => set({ mobileSidebarOpen: open }),
      setSyncing: (isSyncing) => set({ isSyncing }),
      setTourOpen: (tourOpen) => set({ tourOpen }),
    }),
    {
      name: 'rtm-ui',
      // Only persist real preferences — mobileSidebarOpen/isSyncing/tourOpen
      // are transient session state and must not survive a reload (e.g. a
      // reload mid-tour must not force the tour open again).
      partialize: (state) => ({ theme: state.theme, lang: state.lang, sidebarCollapsed: state.sidebarCollapsed }),
    }
  )
);
