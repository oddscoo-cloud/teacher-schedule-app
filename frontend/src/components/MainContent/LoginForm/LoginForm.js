import React, { useState } from "react";
import "./LoginFormStyle.css";
import { useNavigate } from "react-router-dom";
import API_BASE_URL from "../../../api";
import { SUPPORTED_LANGUAGES, useI18n } from "../../../i18n";

const LoginForm = ({ onLogin }) => {
  const [email, setEmail] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [isRegistering, setIsRegistering] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();
  const { t, language, setLanguage } = useI18n();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    setSuccess("");
    try {
      const res = await fetch(
        `${API_BASE_URL}/auth/${isRegistering ? "register/teacher" : "login"}`,
        {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(isRegistering
          ? { email, password, firstName, lastName, userType: "standalone-teacher" }
          : { email, password }),
        }
      );

      if (!res.ok) {
        const response = await res.json().catch(() => null);
        setError(response?.message || (
          isRegistering
            ? t("registerError")
            : t("loginError")
        ));
        return;
      }

      const data = await res.json();
      if (isRegistering) {
        setIsRegistering(false);
        setPassword("");
        setSuccess(t("registerSuccess"));
        return;
      }

      const normalizedRole = data.user?.role?.toLowerCase();
      const destination = {
        admin: "/dashboard",
        teacher: "/dashboard",
        student: "/homework",
        schooladmin: "/dashboard",
      }[normalizedRole];
      if (!destination) {
        setError(t("accessError"));
        return;
      }

      setError("");
      localStorage.setItem("token", data.token);
      localStorage.setItem("role", data.user.role);
      localStorage.setItem("workspaces", JSON.stringify(data.workspaces || []));
      const activeWorkspace = (data.workspaces || []).find((workspace) => workspace.isDefault);
      localStorage.setItem("activeWorkspaceId", activeWorkspace?.id?.toString() || "");
      onLogin?.(data);
      navigate(destination);

    } catch (err) {
      setError(t("serverError"));
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="login-page">
      <section className="login-panel">
        <label className="login-language">
          <span>{t("language")}</span>
          <select aria-label={t("language")} value={language} onChange={(event) => setLanguage(event.target.value)}>
            {SUPPORTED_LANGUAGES.map((item) => <option key={item.code} value={item.code}>{item.label}</option>)}
          </select>
        </label>
        <p className="login-eyebrow">{t("schoolWorkspaceTitle")}</p>
        <h1>{isRegistering ? t("registration") : t("welcome")}</h1>
        <p className="login-description">
          {isRegistering
            ? t("registerDescription")
            : t("loginDescription")}
        </p>
        {!isRegistering && (
          <p className="login-roles-description">{t("loginRolesDescription")}</p>
        )}
        <form onSubmit={handleSubmit} className="login-form">
          {isRegistering && (
            <>
              <label htmlFor="register-first-name">{t("firstName")}</label>
              <input
                id="register-first-name"
                autoComplete="given-name"
                required
                maxLength={255}
                value={firstName}
                onChange={(event) => setFirstName(event.target.value)}
              />
              <label htmlFor="register-last-name">{t("lastName")}</label>
              <input
                id="register-last-name"
                autoComplete="family-name"
                required
                maxLength={255}
                value={lastName}
                onChange={(event) => setLastName(event.target.value)}
              />
            </>
          )}
          <label htmlFor="login-email">Email</label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />

          <label htmlFor="login-password">{t("password")}</label>
          <input
            id="login-password"
            type="password"
            autoComplete={isRegistering ? "new-password" : "current-password"}
            minLength={isRegistering ? 6 : undefined}
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />

          <button type="submit" className="login-button" disabled={submitting}>
            {submitting
              ? (isRegistering ? t("registering") : t("loggingIn"))
              : (isRegistering ? t("register") : t("login"))}
          </button>

          {error && <p className="login-error" role="alert">{error}</p>}
          {success && <p className="login-success" role="status">{success}</p>}
        </form>
        <p className="login-switch">
          {isRegistering ? t("haveAccount") : t("noAccount")}{" "}
          <button
            type="button"
            onClick={() => {
              setIsRegistering((current) => !current);
              setError("");
              setSuccess("");
            }}
          >
            {isRegistering ? t("login") : t("register")}
          </button>
        </p>
      </section>
    </main>
  );
};

export default LoginForm;