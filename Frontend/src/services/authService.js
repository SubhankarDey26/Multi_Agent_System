import {
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  setPersistence,
  browserLocalPersistence,
  signOut,
} from 'firebase/auth';
import { auth, googleProvider, firebaseInitError } from '../../utils/firebase.js';
import api from '../../utils/axios.js';

function assertFirebaseAuth() {
  if (!auth || !googleProvider) {
    throw new Error(
      firebaseInitError ||
        'Firebase Auth is not initialized. Check VITE_FIREBASE_API_KEY and rebuild the frontend.'
    );
  }
}

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const REDIRECT_PENDING_KEY = 'cortex_google_redirect_pending';
const DEFAULT_AVATAR =
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=256&q=80';

function clearLocalSession() {
  localStorage.removeItem('cortex_user');
  localStorage.removeItem('cortex_session_expires');
  localStorage.removeItem('cortex_token');
}

function persistUserSession(userData) {
  const expiresAt = Date.now() + SEVEN_DAYS_MS;
  localStorage.setItem('cortex_user', JSON.stringify(userData));
  localStorage.setItem('cortex_session_expires', String(expiresAt));
}

async function exchangeFirebaseUserWithBackend(firebaseUser) {
  const idToken = await firebaseUser.getIdToken();
  const response = await api.post('/api/auth/login', { token: idToken });
  const serverUser = response.data?.user;

  if (!serverUser) {
    throw new Error('Authentication succeeded with Google, but backend did not return a user session.');
  }

  const avatarUrl =
    serverUser.avatar ||
    serverUser.avtar ||
    firebaseUser.photoURL ||
    DEFAULT_AVATAR;

  const userData = {
    id: serverUser._id || serverUser.userId,
    userId: serverUser._id || serverUser.userId,
    uid: serverUser.firebaseUid || firebaseUser.uid,
    name: serverUser.name || firebaseUser.displayName || 'User',
    email: serverUser.email || firebaseUser.email,
    photoURL: avatarUrl,
    avatar: avatarUrl,
  };

  persistUserSession(userData);
  return userData;
}

export const authService = {
  /**
   * Fetch current authenticated user from Backend Gateway API (/api/me).
   * Gateway protect middleware verifies the httpOnly 'session' cookie against Redis (7-day TTL).
   */
  async getCurrentUser() {
    try {
      const response = await api.get('/api/me');
      const data = response.data;

      if (!data) return null;

      const avatarUrl = data.avatar || data.avtar || data.photoURL || DEFAULT_AVATAR;

      const userData = {
        id: data.userId || data._id || data.id,
        userId: data.userId || data._id || data.id,
        uid: data.userId || data.firebaseUid || data.uid,
        name: data.name || 'User',
        email: data.email,
        photoURL: avatarUrl,
        avatar: avatarUrl,
      };

      persistUserSession(userData);
      return userData;
    } catch (error) {
      // Backend protect middleware returns 400 when cookie is missing or Redis session expired
      if (error.response?.status === 400 || error.response?.status === 401) {
        clearLocalSession();
        return null;
      }

      // Preserve cached session across transient network/server errors if within 7-day TTL
      return authService.getStoredUser();
    }
  },

  /**
   * Synchronously read cached user from localStorage (prevents state loss on page refresh)
   */
  getStoredUser() {
    const raw = localStorage.getItem('cortex_user');
    if (!raw) return null;
    try {
      const expiresAt = localStorage.getItem('cortex_session_expires');
      if (expiresAt && Date.now() > Number(expiresAt)) {
        clearLocalSession();
        return null;
      }
      return JSON.parse(raw);
    } catch {
      return null;
    }
  },

  /**
   * Primary Google Sign-In via Firebase Popup + Backend /api/auth/login.
   * Popup avoids Chrome's third-party storage partitioning issue on localhost.
   */
  async loginWithGoogle() {
    assertFirebaseAuth();
    await setPersistence(auth, browserLocalPersistence);
    const result = await signInWithPopup(auth, googleProvider);
    return await exchangeFirebaseUserWithBackend(result.user);
  },

  /**
   * Fallback Google Sign-In via full-page Redirect (used when popups are blocked).
   */
  async initiateGoogleRedirect() {
    assertFirebaseAuth();
    sessionStorage.setItem(REDIRECT_PENDING_KEY, '1');
    await setPersistence(auth, browserLocalPersistence);
    return signInWithRedirect(auth, googleProvider);
  },

  hasPendingRedirect() {
    return sessionStorage.getItem(REDIRECT_PENDING_KEY) === '1';
  },

  /**
   * Processes any pending Google redirect result on LoginPage mount.
   */
  async handleGoogleRedirectResult() {
    try {
      if (!auth) return null;
      const result = await getRedirectResult(auth);
      if (!result?.user) return null;
      return await exchangeFirebaseUserWithBackend(result.user);
    } finally {
      sessionStorage.removeItem(REDIRECT_PENDING_KEY);
    }
  },

  /**
   * Logout user via Backend Gateway (/api/auth/logout), Firebase, and localStorage.
   */
  async logout() {
    try {
      await api.get('/api/auth/logout');
    } catch (err) {
      console.warn('Backend /api/auth/logout warning:', err);
    }

    try {
      if (auth) {
        await signOut(auth);
      }
    } catch (err) {
      console.warn('Firebase signOut warning:', err);
    }

    clearLocalSession();
    sessionStorage.removeItem(REDIRECT_PENDING_KEY);
    return true;
  },
};

export default authService;
