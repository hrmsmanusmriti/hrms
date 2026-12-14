import { useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, Eye, EyeOff, Lock, Mail } from "lucide-react";
import {
  loginThunk,
  clearAuthError,
  forgotPasswordThunk,
  resetPasswordThunk,
} from "../../../redux/authSlice";
// import { googleCandidateLogin } from "../../../redux/candidateSlice";
import styles from "./Login.module.css";

function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const dispatch = useDispatch();
  const { status, error: authError } = useSelector((state) => state.auth);

  const screen = useMemo(() => {
    if (location.pathname === "/forgot-password") return "forgot";
    if (location.pathname === "/reset-password") return "reset";
    return "login";
  }, [location.pathname]);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const resetToken = searchParams.get("token") || "";

  const goTo = (path) => {
    setError("");
    setMessage("");
    dispatch(clearAuthError());
    navigate(path);
  };


  const handleLogin = async (event) => {
  event.preventDefault();

  setError("");
  dispatch(clearAuthError());

  try {
    const session = await dispatch(
      loginThunk({ email, password })
    ).unwrap();

    const roleCode = session.user.roleCode;

    switch (roleCode) {
      case "HR_ADMIN":
        navigate("/hr-admin/dashboard", { replace: true });
        break;

      case "DEPT_MANAGER":
        navigate("/department-manager/dashboard", { replace: true });
        break;

      case "INTERVIEWER":
        navigate("/interviewer/dashboard", { replace: true });
        break;

      case "EMPLOYEE":
        navigate("/employee/dashboard", { replace: true });
        break;

      default:
        setError("Your account does not have a valid role.");
    }
  } catch (loginError) {
    setError(
      typeof loginError === "string"
        ? loginError
        : "Login failed. Please check your credentials."
    );
  }
};

  const handleForgotPassword = async (event) => {
    event.preventDefault();

    setBusy(true);
    setError("");
    setMessage("");

    try {
      const response = await dispatch(
        forgotPasswordThunk(email)
      ).unwrap();

      setMessage(
        response.message ||
        "If an active account exists, a password reset link has been sent."
      );
    } catch (requestError) {
      setError(
        typeof requestError === "string"
          ? requestError
          : "Unable to request password reset."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleResetPassword = async (event) => {
    event.preventDefault();

    setBusy(true);
    setError("");
    setMessage("");

    try {
      if (!resetToken) {
        throw new Error("Reset token is missing.");
      }

      const response = await dispatch(
        resetPasswordThunk({
          token: resetToken,
          newPassword,
          confirmPassword,
        })
      ).unwrap();

      setMessage(
        response.message || "Password reset successful. Please sign in."
      );

      setNewPassword("");
      setConfirmPassword("");
    } catch (requestError) {
      setError(
        typeof requestError === "string"
          ? requestError
          : "Unable to reset password."
      );
    } finally {
      setBusy(false);
    }
  };

  const renderPasswordInput = (value, setValue, visible, setVisible, name, label) => (
    <div className={styles.formGroup}>
      <label htmlFor={name}>{label}</label>
      <div className={styles.passwordWrapper}>
        <Lock size={18} />
        <input
          id={name}
          name={name}
          type={visible ? "text" : "password"}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder={`Enter ${label.toLowerCase()}`}
          autoComplete={name === "password" ? "current-password" : "new-password"}
          required
        />
        <button type="button" onClick={() => setVisible((current) => !current)} aria-label={visible ? "Hide password" : "Show password"}>
          {visible ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
    </div>
  );

  return (
    <main className={styles.loginContainer}>
      <section className={styles.loginCard}>
        <div className={styles.logoSection}>
          <h2>Recruitment Portal</h2>
          <p>Recruitment Management System</p>
        </div>

        {(error || authError) && <p className={styles.errorMessage}>{error || authError}</p>}
        {message && <p className={styles.infoMessage}>{message}</p>}

        {screen === "login" && (
          <>
            <div className={styles.heading}>
              <h1>Welcome</h1>
              <p>Sign in with your employee account.</p>
            </div>
            <form onSubmit={handleLogin}>
              <div className={styles.formGroup}>
                <label htmlFor="email">Email Address</label>
                <div className={styles.inputWrapper}>
                  <Mail size={18} />
                  <input id="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="Enter your work email" autoComplete="username" required />
                </div>
              </div>
              <div className={styles.formGroup}>
                <label htmlFor="password">Password</label>
                <div className={styles.inputWrapper}>
                  <Lock size={18} />
                  <input id="password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Enter your password" autoComplete="current-password" required />
                </div>
              </div>
              <div className={styles.forgotLink}>
                <button type="button" onClick={() => goTo("/forgot-password")}>Forgot password?</button>
              </div>
              <button className={styles.submitButton} type="submit" disabled={status === "loading"}>
                {status === "loading" ? "Signing in..." : "Sign In"}
              </button>
            </form>
            {/* <button type="button" className={styles.googleButton} onClick={googleCandidateLogin}>
              Continue with Google (Candidate)
            </button> */}
          </>
        )}

        {screen === "forgot" && (
          <>
            <div className={styles.heading}>
              <h1>Forgot Password?</h1>
              <p>Enter your registered employee email. We will send a reset link if the account is active.</p>
            </div>
            <form onSubmit={handleForgotPassword}>
              <div className={styles.formGroup}>
                <label htmlFor="forgot-email">Email Address</label>
                <div className={styles.inputWrapper}>
                  <Mail size={18} />
                  <input id="forgot-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="Enter your work email" autoComplete="email" required />
                </div>
              </div>
              <button className={styles.submitButton} type="submit" disabled={busy}>{busy ? "Sending..." : "Send Reset Link"}</button>
            </form>
            <button type="button" className={styles.backButton} onClick={() => goTo("/login")}><ArrowLeft size={16} /> Back to Login</button>
          </>
        )}

        {screen === "reset" && (
          <>
            <div className={styles.heading}>
              <h1>Reset Password</h1>
              <p>Create a new password for your employee account.</p>
            </div>
            <form onSubmit={handleResetPassword}>
              {renderPasswordInput(newPassword, setNewPassword, showNewPassword, setShowNewPassword, "new-password", "New Password")}
              {renderPasswordInput(confirmPassword, setConfirmPassword, showConfirmPassword, setShowConfirmPassword, "confirm-password", "Confirm Password")}
              <p className={styles.infoMessage}>Use 8–128 characters with uppercase, lowercase, number and special character.</p>
              <button className={styles.submitButton} type="submit" disabled={busy || !resetToken}>{busy ? "Saving..." : "Save Password"}</button>
            </form>
            {!resetToken && <p className={styles.errorMessage}>Reset token missing. Please use the link sent to your email.</p>}
            <button type="button" className={styles.backButton} onClick={() => goTo("/login")}><ArrowLeft size={16} /> Back to Login</button>
          </>
        )}

        <div className={styles.footer}>Secure Recruitment Management Access</div>
      </section>
    </main>
  );
}

export default Login;
