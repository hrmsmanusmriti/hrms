
import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import baseURL from "../utils/apiClient";

// =====================================================
// 2. SESSION MANAGEMENT
// =====================================================

export const clearInternalSession = () => {
  localStorage.removeItem("accessToken");
  localStorage.removeItem("refreshToken");
  localStorage.removeItem("user");

  window.dispatchEvent(new Event("auth:expired"));
};

// =====================================================
// 3. INITIAL STATE
// =====================================================

const getStoredUser = () => {
  try {
    return JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    return null;
  }
};

const initialState = {
  user: getStoredUser(),
  accessToken: localStorage.getItem("accessToken"),
  isAuthenticated: Boolean(localStorage.getItem("accessToken")),

  status: "idle",
  error: null,
};

// =====================================================
// 4. EMPLOYEE LOGIN
// =====================================================

export const loginThunk = createAsyncThunk(
  "auth/login",
  async (credentials, { rejectWithValue }) => {
    try {
      const res = await fetch(`${baseURL}/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: credentials.email.trim(),
          password: credentials.password,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        return rejectWithValue(
          data?.message || "Login failed"
        );
      }

      if (!data.accessToken || !data.refreshToken || !data.user) {
        return rejectWithValue(
          "Invalid login response from backend"
        );
      }

      localStorage.setItem("accessToken", data.accessToken);
      localStorage.setItem("refreshToken", data.refreshToken);
      localStorage.setItem("user", JSON.stringify(data.user));

      return data;

    } catch (error) {
      return rejectWithValue(
        error.message || "Login failed"
      );
    }
  }
);



// =====================================================
// 5. GET EMPLOYEE PROFILE
// =====================================================

export const getInternalMeThunk = createAsyncThunk(
  "auth/getInternalMe",
  async (_, { rejectWithValue }) => {
    try {
      const token = localStorage.getItem("accessToken");

      if (!token) {
        throw new Error("Employee access token not found");
      }

      const res = await fetch(`${baseURL}/auth/me`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });

      const data = await res.json();

      if (!res.ok) {
        return rejectWithValue(
          data?.message || "Unable to get employee details"
        );
      }

      return data;
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);

// =====================================================
// 6. EMPLOYEE TOKEN REFRESH
// =====================================================

export const refreshInternalTokenThunk = createAsyncThunk(
  "auth/refreshInternalToken",
  async (_, { rejectWithValue }) => {
    try {
      const refreshToken = localStorage.getItem("refreshToken");

      if (!refreshToken) {
        throw new Error("Refresh token not found");
      }

      const res = await fetch(`${baseURL}/auth/refresh`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ refreshToken }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(
          data?.message || "Token refresh failed"
        );
      }

      if (!data.accessToken || !data.refreshToken) {
        throw new Error("Invalid refresh response");
      }

      localStorage.setItem("accessToken", data.accessToken);
      localStorage.setItem("refreshToken", data.refreshToken);

      return data;
    } catch (error) {
      clearInternalSession();

      return rejectWithValue(error.message);
    }
  }
);

// =====================================================
// 7. EMPLOYEE LOGOUT
// =====================================================

export const logoutThunk = createAsyncThunk(
  "auth/logout",
  async (_, { rejectWithValue }) => {
    const refreshToken = localStorage.getItem("refreshToken");
    const accessToken = localStorage.getItem("accessToken");

    try {
      if (refreshToken && accessToken) {
        const res = await fetch(`${baseURL}/auth/logout`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({ refreshToken }),
        });

        const data = await res.json().catch(() => ({}));

        if (!res.ok) {
          return rejectWithValue(
            data?.message || "Logout request failed"
          );
        }
      }

      return true;
    } catch (error) {
      return rejectWithValue(
        error.message || "Logout request failed"
      );
    } finally {
      clearInternalSession();
    }
  }
);

// =====================================================
// 8. FORGOT PASSWORD
// =====================================================

export const forgotPasswordThunk = createAsyncThunk(
  "auth/forgotPassword",
  async (email, { rejectWithValue }) => {
    try {
      const res = await fetch(`${baseURL}/auth/forgot-password`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: email.trim(),
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        return rejectWithValue(
          data?.message || "Password reset request failed"
        );
      }

      return data;
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);

// =====================================================
// 9. RESET PASSWORD
// =====================================================

export const resetPasswordThunk = createAsyncThunk(
  "auth/resetPassword",
  async (
    { token, newPassword, confirmPassword },
    { rejectWithValue }
  ) => {
    try {
      const res = await fetch(`${baseURL}/auth/reset-password`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          token,
          newPassword,
          confirmPassword,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        return rejectWithValue(
          data?.message || "Password reset failed"
        );
      }

      return data;
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);

// =====================================================
// 10. AUTH SLICE
// =====================================================

const authSlice = createSlice({
  name: "auth",
  initialState,

  reducers: {
    clearAuth(state) {
      clearInternalSession();

      state.user = null;
      state.accessToken = null;
      state.isAuthenticated = false;
      state.status = "idle";
      state.error = null;
    },

    clearAuthError(state) {
      state.error = null;
    },

    updateAccessToken(state, action) {
      state.accessToken = action.payload;
      state.isAuthenticated = Boolean(action.payload);
    },
  },

  // ===================================================
  // 11. ASYNC REDUCERS
  // ===================================================

  extraReducers: (builder) => {
    builder

      // EMPLOYEE LOGIN
      .addCase(loginThunk.pending, (state) => {
        state.status = "loading";
        state.error = null;
      })

      .addCase(loginThunk.fulfilled, (state, action) => {
        state.status = "succeeded";
        state.user = action.payload.user;
        state.accessToken = action.payload.accessToken;
        state.isAuthenticated = true;
        state.error = null;
      })

      .addCase(loginThunk.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.payload;
      })

      // EMPLOYEE PROFILE
      .addCase(getInternalMeThunk.fulfilled, (state, action) => {
        state.user = { ...(state.user || {}), ...action.payload };
      })

      // EMPLOYEE TOKEN REFRESH
      .addCase(refreshInternalTokenThunk.fulfilled, (state, action) => {
        state.accessToken = action.payload.accessToken;
        state.isAuthenticated = true;
      })

      .addCase(refreshInternalTokenThunk.rejected, (state) => {
        state.user = null;
        state.accessToken = null;
        state.isAuthenticated = false;
      })

      // EMPLOYEE LOGOUT
      .addCase(logoutThunk.fulfilled, (state) => {
        state.user = null;
        state.accessToken = null;
        state.isAuthenticated = false;
        state.status = "idle";
        state.error = null;
      })

      .addCase(logoutThunk.rejected, (state, action) => {
        state.user = null;
        state.accessToken = null;
        state.isAuthenticated = false;
        state.status = "idle";
        state.error = action.payload;
      })

      // FORGOT PASSWORD
      .addCase(forgotPasswordThunk.pending, (state) => {
        state.status = "loading";
        state.error = null;
      })

      .addCase(forgotPasswordThunk.fulfilled, (state) => {
        state.status = "succeeded";
      })

      .addCase(forgotPasswordThunk.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.payload;
      })

      // RESET PASSWORD
      .addCase(resetPasswordThunk.pending, (state) => {
        state.status = "loading";
        state.error = null;
      })

      .addCase(resetPasswordThunk.fulfilled, (state) => {
        state.status = "succeeded";
      })

      .addCase(resetPasswordThunk.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.payload;
      });
  },
});

// =====================================================
// 12. EXPORT ACTIONS
// =====================================================

export const {
  clearAuth,
  clearAuthError,
  updateAccessToken,
} = authSlice.actions;

export default authSlice.reducer;
