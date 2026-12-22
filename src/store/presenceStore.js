import { create } from 'zustand';

export const usePresenceStore = create((set) => ({
  onlineUsers: [],
  status: 'closed',
  // Your own status, away and paused notifications, from /api/presence/me/.
  me: null,
  setOnlineUsers: (onlineUsers) => set({ onlineUsers }),
  setStatus: (status) => set({ status }),
  setMe: (me) => set({ me }),
}));
