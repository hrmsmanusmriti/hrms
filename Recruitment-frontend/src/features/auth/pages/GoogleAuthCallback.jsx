
import { useEffect, useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { useDispatch } from "react-redux";

import {
  getCandidateMeThunk,
  setCandidateSession,
} from "../../../redux/candidateSlice";
function GoogleAuthCallback() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const [status, setStatus] = useState("Verifying Google sign-in...");
  const [error, setError] = useState("");
  const [candidate, setCandidate] = useState(null);

  useEffect(() => {
    let cancelled = false;

    const verifyGoogleLogin = async () => {
      const accessToken = searchParams.get("token");
      const refreshToken = searchParams.get("refreshToken");

      if (!accessToken || !refreshToken) {
        setError("Google sign-in did not return both required tokens.");
        setStatus("");
        return;
      }

      // Save candidate tokens
      localStorage.setItem("candidateAccessToken", accessToken);
      localStorage.setItem("candidateRefreshToken", refreshToken);

      // Remove sensitive tokens from browser URL
      window.history.replaceState(
        {},
        document.title,
        window.location.pathname
      );

      try {
        // Fetch candidate profile through Redux
        const profile = await dispatch(
          getCandidateMeThunk()
        ).unwrap();

        if (cancelled) return;

        // Save candidate session in Redux
        dispatch(
          setCandidateSession({
            candidate: profile,
            accessToken,
          })
        );

        localStorage.setItem(
          "candidate",
          JSON.stringify(profile)
        );

        setCandidate(profile);
        setStatus("Google sign-in successful!");

      } catch (requestError) {
        if (cancelled) return;

        localStorage.removeItem("candidateAccessToken");
        localStorage.removeItem("candidateRefreshToken");
        localStorage.removeItem("candidate");

        setError(
          typeof requestError === "string"
            ? requestError
            : "Unable to verify candidate profile. Please try again."
        );

        setStatus("");
      }
    };

    verifyGoogleLogin();

    return () => {
      cancelled = true;
    };
  }, [dispatch, searchParams]);

  return (
    <main
      style={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        padding: 24,
      }}
    >
      <section style={{ maxWidth: 520, textAlign: "center" }}>
        <h2>{status || "Google sign-in could not be completed"}</h2>

        {candidate && (
          <div>
            <p>{candidate.fullName}</p>
            <p>{candidate.email}</p>
          </div>
        )}

        {error && (
          <p style={{ color: "#dc2626", lineHeight: 1.6 }}>
            {error}
          </p>
        )}

        {candidate && (
          <button
            type="button"
            onClick={() => navigate("/login")}
            style={{
              marginTop: 12,
              padding: "10px 16px",
              border: 0,
              borderRadius: 8,
              background: "#2563eb",
              color: "white",
              cursor: "pointer",
            }}
          >
            Continue
          </button>
        )}

        {error && (
          <button
            type="button"
            onClick={() => navigate("/login")}
            style={{
              marginTop: 12,
              padding: "10px 16px",
              border: 0,
              borderRadius: 8,
              background: "#2563eb",
              color: "white",
              cursor: "pointer",
            }}
          >
            Back to Login
          </button>
        )}
      </section>
    </main>
  );
}

export default GoogleAuthCallback;
