import { createContext, useContext } from "react";
import type { User } from "@supabase/supabase-js";

export type Profile = {
  id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  created_at: string;
};
type AuthState = {
  user: User | null;
  ready: boolean;
  adminLoading: boolean;
  profile: Profile | null;
  isAdmin: boolean;
  signOut: () => Promise<void>;
};
export const AuthContext = createContext<AuthState | null>(null);

export function useAuth() {
  const v = useContext(AuthContext);
  if (!v) throw new Error("AuthProvider is required");
  return v;
}
