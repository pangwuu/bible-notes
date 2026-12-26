import React, { createContext, useContext, useEffect, useState, useMemo } from 'react';
import { User, onAuthStateChanged, signOut as firebaseSignOut } from 'firebase/auth';
import { doc, onSnapshot, getDoc, type DocumentData, type Unsubscribe } from 'firebase/firestore';
import { auth, db } from '../services/firebase';
import { hasPrivateProfileFields, removePrivateProfileFields } from '../services/authService';
import { syncPreferences } from '../state/preferences';
import type { UserProfile, NoteVisibility } from '../types/user';

export interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

/** Older accounts keep some preferences at the document root, newer ones under `settings`. */
function normalizeProfile(firebaseUser: User, data: DocumentData): UserProfile {
  const settings = data.settings || {};
  const defaultVisibility: NoteVisibility =
    data.default_visibility || settings.default_visibility || 'friends';
  const preferredTranslation = data.preferred_translation || settings.preferred_translation || 'ESV';
  const enableFriends =
    typeof settings.enable_friends === 'boolean'
      ? settings.enable_friends
      : typeof data.enable_friends === 'boolean'
      ? data.enable_friends
      : true;

  return {
    id: firebaseUser.uid,
    uid: firebaseUser.uid,
    email: firebaseUser.email || '',
    username: data.username || '',
    display_name: data.display_name || data.full_name || firebaseUser.displayName || '',
    full_name: data.full_name || data.display_name || firebaseUser.displayName || '',
    default_visibility: defaultVisibility,
    preferred_translation: preferredTranslation,
    enable_friends: enableFriends,
    settings: {
      ...settings,
      default_visibility: defaultVisibility,
      preferred_translation: preferredTranslation,
      default_template_id: settings.default_template_id || data.default_template_id || 'swedish',
      enable_friends: enableFriends,
    },
    custom_templates: Array.isArray(data.custom_templates) ? data.custom_templates : [],
    created_at: data.created_at,
    updated_at: data.updated_at,
  };
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let unsubscribeSnapshot: Unsubscribe | null = null;

    // Listen for Firebase Auth state changes
    const unsubscribeAuth = onAuthStateChanged(auth, (firebaseUser) => {
      // Clean up previous Firestore snapshot listener if active
      if (unsubscribeSnapshot) {
        unsubscribeSnapshot();
        unsubscribeSnapshot = null;
      }

      if (firebaseUser) {
        setUser(firebaseUser);

        try {
          const userDocRef = doc(db, 'users', firebaseUser.uid);
          let cleanupStarted = false;

          // Attach real-time snapshot listener to users/{uid}
          unsubscribeSnapshot = onSnapshot(
            userDocRef,
            (docSnap) => {
              if (docSnap.exists()) {
                const data = docSnap.data();

                if (!cleanupStarted && hasPrivateProfileFields(data)) {
                  cleanupStarted = true;
                  removePrivateProfileFields(firebaseUser.uid).catch((error) => {
                    console.warn('[AuthContext] Could not remove private profile fields:', error);
                  });
                }

                syncPreferences(firebaseUser.uid, data.settings);
                setProfile(normalizeProfile(firebaseUser, data));
              } else {
                // If doc doesn't exist yet (e.g. registration sequence in flight),
                // create a temporary fallback profile from Firebase Auth user info
                setProfile({
                  id: firebaseUser.uid,
                  uid: firebaseUser.uid,
                  email: firebaseUser.email || '',
                  username: '',
                  display_name: firebaseUser.displayName || '',
                  full_name: firebaseUser.displayName || '',
                  default_visibility: 'friends',
                  enable_friends: true,
                  settings: { default_visibility: 'friends', enable_friends: true },
                  created_at: null,
                  updated_at: null,
                });
              }
              setLoading(false);
            },
            (error) => {
              console.warn('[AuthContext] Firestore profile snapshot error:', error);
              setLoading(false);
            }
          );
        } catch (error) {
          console.warn('[AuthContext] Failed to setup profile listener:', error);
          setLoading(false);
        }
      } else {
        // User is signed out
        syncPreferences(null);
        setUser(null);
        setProfile(null);
        setLoading(false);
      }
    });

    return () => {
      if (unsubscribeSnapshot) {
        unsubscribeSnapshot();
      }
      unsubscribeAuth();
    };
  }, []);

  const signOut = async (): Promise<void> => {
    try {
      await firebaseSignOut(auth);
    } catch (error) {
      console.error('[AuthContext] Error during signOut:', error);
      throw error;
    }
  };

  const refreshProfile = async (): Promise<void> => {
    if (!auth.currentUser) return;
    try {
      const userDocRef = doc(db, 'users', auth.currentUser.uid);
      const docSnap = await getDoc(userDocRef);
      if (docSnap.exists()) {
        setProfile(normalizeProfile(auth.currentUser, docSnap.data()));
      }
    } catch (error) {
      console.warn('[AuthContext] refreshProfile error:', error);
    }
  };

  const contextValue = useMemo<AuthContextType>(
    () => ({
      user,
      profile,
      loading,
      signOut,
      refreshProfile,
    }),
    [user, profile, loading]
  );

  return <AuthContext.Provider value={contextValue}>{children}</AuthContext.Provider>;
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export default AuthContext;
