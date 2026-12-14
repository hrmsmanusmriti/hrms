
import axios from "axios";
import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import baseURL from "../utils/apiClient";

// =====================================================
// 1. CANDIDATE SESSION MANAGEMENT
// =====================================================

export const clearCandidateSession = () => {
  localStorage.removeItem("candidateAccessToken");
  localStorage.removeItem("candidateRefreshToken");
  localStorage.removeItem("candidate");

  window.dispatchEvent(new Event("candidate:expired"));
};

// =====================================================
// 2. GOOGLE CANDIDATE LOGIN
// =====================================================

export const googleCandidateLogin = () => {
  window.location.href = `${baseURL}/auth/google`;
};

// =====================================================
// 3. INITIAL STATE
// =====================================================

const getStoredCandidate = () => {
  try {
    return JSON.parse(localStorage.getItem("candidate") || "null");
  } catch {
    return null;
  }
};

const initialState = {
  candidate: getStoredCandidate(),
  candidateAccessToken: localStorage.getItem("candidateAccessToken"),
  isCandidateAuthenticated: Boolean(
    localStorage.getItem("candidateAccessToken")
  ),
  status: "idle",
  error: null,
};

// =====================================================
// 4. GET CANDIDATE PROFILE
// =====================================================

export const getCandidateMeThunk = createAsyncThunk(
  "candidate/getCandidateMe",
  async (_, { rejectWithValue }) => {
    try {
      const token = localStorage.getItem("candidateAccessToken");

      if (!token) {
        throw new Error("Candidate access token not found");
      }

      const { data } = await axios.get(
        `${baseURL}/auth/candidate/me`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        }
      );

      return data;
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.message ||
          error.message ||
          "Unable to get candidate details"
      );
    }
  }
);

// =====================================================
// 5. CANDIDATE TOKEN REFRESH
// =====================================================

export const refreshCandidateTokenThunk = createAsyncThunk(
  "candidate/refreshCandidateToken",
  async (_, { rejectWithValue }) => {
    try {
      const refreshToken = localStorage.getItem(
        "candidateRefreshToken"
      );

      if (!refreshToken) {
        throw new Error("Candidate refresh token not found");
      }

      const { data } = await axios.post(
        `${baseURL}/auth/candidate/refresh`,
        { refreshToken },
        {
          headers: {
            "Content-Type": "application/json",
          },
        }
      );

      if (!data.accessToken || !data.refreshToken) {
        throw new Error("Invalid candidate refresh response");
      }

      localStorage.setItem(
        "candidateAccessToken",
        data.accessToken
      );

      localStorage.setItem(
        "candidateRefreshToken",
        data.refreshToken
      );

      return data;
    } catch (error) {
      clearCandidateSession();

      return rejectWithValue(
        error.response?.data?.message ||
          "Candidate token refresh failed"
      );
    }
  }
);

// =====================================================
// 6. CANDIDATE LOGOUT
// =====================================================

export const candidateLogoutThunk = createAsyncThunk(
  "candidate/logout",
  async (_, { rejectWithValue }) => {
    const refreshToken = localStorage.getItem(
      "candidateRefreshToken"
    );

    const accessToken = localStorage.getItem(
      "candidateAccessToken"
    );

    try {
      if (refreshToken && accessToken) {
        await axios.post(
          `${baseURL}/auth/candidate/logout`,
          { refreshToken },
          {
            headers: {
              Authorization: `Bearer ${accessToken}`,
              "Content-Type": "application/json",
            },
          }
        );
      }

      return true;
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.message ||
          "Candidate logout failed"
      );
    } finally {
      clearCandidateSession();
    }
  }
);

// =====================================================
// 7. CANDIDATE SLICE
// =====================================================

const candidateSlice = createSlice({
  name: "candidate",
  initialState,

  reducers: {
    setCandidateSession(state, action) {
      const {
        candidate,
        accessToken,
        refreshToken,
      } = action.payload;

      state.candidate = candidate;
      state.candidateAccessToken = accessToken;
      state.isCandidateAuthenticated = Boolean(accessToken);

      if (accessToken) {
        localStorage.setItem(
          "candidateAccessToken",
          accessToken
        );
      }

      if (refreshToken) {
        localStorage.setItem(
          "candidateRefreshToken",
          refreshToken
        );
      }

      if (candidate) {
        localStorage.setItem(
          "candidate",
          JSON.stringify(candidate)
        );
      }
    },

    clearCandidateAuth(state) {
      clearCandidateSession();

      state.candidate = null;
      state.candidateAccessToken = null;
      state.isCandidateAuthenticated = false;
      state.status = "idle";
      state.error = null;
    },

    clearCandidateError(state) {
      state.error = null;
    },
  },

  // ===================================================
  // 8. ASYNC REDUCERS
  // ===================================================

  extraReducers: (builder) => {
    builder

      // CANDIDATE PROFILE
      .addCase(getCandidateMeThunk.fulfilled, (state, action) => {
        state.candidate = action.payload;

        localStorage.setItem(
          "candidate",
          JSON.stringify(action.payload)
        );
      })

      .addCase(getCandidateMeThunk.rejected, (state, action) => {
        state.error = action.payload;
      })

      // CANDIDATE TOKEN REFRESH
      .addCase(refreshCandidateTokenThunk.fulfilled, (state, action) => {
        state.candidateAccessToken = action.payload.accessToken;
        state.isCandidateAuthenticated = true;
      })

      .addCase(refreshCandidateTokenThunk.rejected, (state) => {
        state.candidate = null;
        state.candidateAccessToken = null;
        state.isCandidateAuthenticated = false;
      })

      // CANDIDATE LOGOUT
      .addCase(candidateLogoutThunk.fulfilled, (state) => {
        state.candidate = null;
        state.candidateAccessToken = null;
        state.isCandidateAuthenticated = false;
        state.status = "idle";
        state.error = null;
      })

      .addCase(candidateLogoutThunk.rejected, (state, action) => {
        state.candidate = null;
        state.candidateAccessToken = null;
        state.isCandidateAuthenticated = false;
        state.error = action.payload;
      });
  },
});

// =====================================================
// 9. EXPORT ACTIONS
// =====================================================

export const {
  setCandidateSession,
  clearCandidateAuth,
  clearCandidateError,
} = candidateSlice.actions;

export default candidateSlice.reducer;
