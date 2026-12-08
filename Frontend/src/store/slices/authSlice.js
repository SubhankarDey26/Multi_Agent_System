import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import authService from '../../services/authService';

/**
 * Async Thunk: Verify active backend session with Gateway (/api/me)
 * Verified against Redis 7-day TTL via withCredentials cookie.
 */
export const verifySession = createAsyncThunk(
  'auth/verifySession',
  async (_, { rejectWithValue }) => {
    try {
      const user = await authService.getCurrentUser();
      return user;
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || err.message);
    }
  }
);

/**
 * Async Thunk: Primary Google Sign-In via Firebase Popup + Gateway (/api/auth/login)
 */
export const loginWithGoogle = createAsyncThunk(
  'auth/loginWithGoogle',
  async (_, { rejectWithValue }) => {
    try {
      const user = await authService.loginWithGoogle();
      return user;
    } catch (err) {
      return rejectWithValue({
        code: err.code || null,
        message:
          err.response?.data?.message ||
          err.message ||
          'Google sign-in failed. Please try again.',
      });
    }
  }
);

/**
 * Async Thunk: Process Google Redirect result on LoginPage mount (fallback when popups are blocked).
 */
export const processGoogleRedirect = createAsyncThunk(
  'auth/processGoogleRedirect',
  async (_, { rejectWithValue }) => {
    try {
      const user = await authService.handleGoogleRedirectResult();
      return user;
    } catch (err) {
      return rejectWithValue({
        code: err.code || null,
        message:
          err.response?.data?.message ||
          err.message ||
          'Google sign-in failed. Please try again.',
      });
    }
  }
);

/**
 * Async Thunk: Logout via Gateway (/api/auth/logout)
 * Immediately purges client session credentials and clears Redux state.
 */
export const logoutUser = createAsyncThunk(
  'auth/logoutUser',
  async (_, { dispatch }) => {
    localStorage.removeItem('cortex_user');
    localStorage.removeItem('cortex_session_expires');
    localStorage.removeItem('cortex_token');
    localStorage.removeItem('cortex_current_task_id');
    localStorage.removeItem('cortex_messages_map');
    dispatch(clearUser());

    try {
      await authService.logout();
    } catch (err) {
      console.warn('Backend /api/auth/logout warning:', err);
    }
    return true;
  }
);

const initialState = {
  user: authService.getStoredUser(),
  isAuthLoading: true,
  error: null,
  authEpoch: 0,
  verifyStartedEpoch: 0,
};

export const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setUser: (state, action) => {
      state.user = action.payload;
      state.isAuthLoading = false;
      state.error = null;
      state.authEpoch += 1;
    },
    clearUser: (state) => {
      state.user = null;
      state.isAuthLoading = false;
      state.error = null;
      state.authEpoch += 1;
    },
    setAuthLoading: (state, action) => {
      state.isAuthLoading = action.payload;
    },
    setLoadingDone: (state) => {
      state.isAuthLoading = false;
    },
  },
  extraReducers: (builder) => {
    builder
      // verifySession
      .addCase(verifySession.pending, (state) => {
        state.isAuthLoading = true;
        state.verifyStartedEpoch = state.authEpoch;
      })
      .addCase(verifySession.fulfilled, (state, action) => {
        // Only apply if no newer login/logout happened while /api/me was in flight
        if (state.authEpoch === state.verifyStartedEpoch) {
          state.user = action.payload;
          state.error = null;
        }
        state.isAuthLoading = false;
      })
      .addCase(verifySession.rejected, (state, action) => {
        if (state.authEpoch === state.verifyStartedEpoch) {
          state.user = null;
          state.error = action.payload;
        }
        state.isAuthLoading = false;
      })
      // loginWithGoogle
      .addCase(loginWithGoogle.pending, (state) => {
        state.isAuthLoading = true;
        state.error = null;
      })
      .addCase(loginWithGoogle.fulfilled, (state, action) => {
        state.user = action.payload;
        state.isAuthLoading = false;
        state.error = null;
        state.authEpoch += 1;
      })
      .addCase(loginWithGoogle.rejected, (state, action) => {
        state.isAuthLoading = false;
        state.error = action.payload?.message || action.payload;
      })
      // processGoogleRedirect
      .addCase(processGoogleRedirect.pending, (state) => {
        state.error = null;
      })
      .addCase(processGoogleRedirect.fulfilled, (state, action) => {
        if (action.payload) {
          state.user = action.payload;
          state.authEpoch += 1;
        }
        state.isAuthLoading = false;
        state.error = null;
      })
      .addCase(processGoogleRedirect.rejected, (state, action) => {
        state.isAuthLoading = false;
        state.error = action.payload?.message || action.payload;
      })
      // logoutUser
      .addCase(logoutUser.pending, (state) => {
        state.user = null;
        state.isAuthLoading = false;
        state.error = null;
        state.authEpoch += 1;
      })
      .addCase(logoutUser.fulfilled, (state) => {
        state.user = null;
        state.isAuthLoading = false;
        state.error = null;
      })
      .addCase(logoutUser.rejected, (state) => {
        state.user = null;
        state.isAuthLoading = false;
      });
  },
});

export const { setUser, clearUser, setAuthLoading, setLoadingDone } = authSlice.actions;
export default authSlice.reducer;
