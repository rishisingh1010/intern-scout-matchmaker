import { createContext, useContext, useState, type ReactNode } from 'react';
import { emptyProfile, type StudentProfile } from '@/lib/internships';
const ProfileContext = createContext<{ profile: StudentProfile; setProfile: (profile: StudentProfile) => void } | null>(null);
export function ProfileProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<StudentProfile>(emptyProfile);
  return <ProfileContext.Provider value={{ profile, setProfile }}>{children}</ProfileContext.Provider>;
}
export function useProfile() {
  const context = useContext(ProfileContext);
  if (!context) throw new Error('ProfileProvider is required.');
  return context;
}
