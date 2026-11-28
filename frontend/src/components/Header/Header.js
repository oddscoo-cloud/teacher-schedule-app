import React, { useEffect, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { switchWorkspace as switchWorkspaceRequest } from "../../api";
import "./HeaderStyles/HeaderStyle.css";
import { useI18n } from "../../i18n";

const THEME_STORAGE_KEY = "teacher-schedule-theme";

function ThemeToggle() {
  const { t } = useI18n();
  const [theme, setTheme] = useState(() =>
    document.documentElement.dataset.theme || "light"
  );

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "dark" ? "#101115" : "#faf9f6");
  }, [theme]);

  useEffect(() => {
    const preference = window.matchMedia?.("(prefers-color-scheme: dark)");
    const followSystemTheme = (event) => {
      if (!window.localStorage.getItem(THEME_STORAGE_KEY)) {
        setTheme(event.matches ? "dark" : "light");
      }
    };
    preference?.addEventListener("change", followSystemTheme);
    return () => preference?.removeEventListener("change", followSystemTheme);
  }, []);

  const nextTheme = theme === "dark" ? "light" : "dark";
  return (
    <button
      className="app-theme-toggle"
      type="button"
      aria-label={t(nextTheme === "dark" ? "darkTheme" : "lightTheme")}
      title={t(nextTheme === "dark" ? "darkTheme" : "lightTheme")}
      onClick={() => {
        window.localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
        setTheme(nextTheme);
      }}
    >
      <span aria-hidden="true">{theme === "dark" ? "☼" : "☾"}</span>
    </button>
  );
}

function Header() {
  const { t } = useI18n();
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const role = localStorage.getItem("role")?.toLowerCase();
  const isLoggedIn = Boolean(localStorage.getItem("token"));
  const isAdmin = role === "admin" || role === "schooladmin";
  const canManageSchedule = isAdmin || role === "teacher";
  const homePath = role === "student" ? "/homework" : "/dashboard";
  const basePath = isAdmin ? "/admin/school/students" : "/teacher/students";
  const workspaces = JSON.parse(localStorage.getItem("workspaces") || "[]");
  const activeWorkspaceId = localStorage.getItem("activeWorkspaceId");
  const canSwitchWorkspace = workspaces.length > 1;

  useEffect(() => { setMenuOpen(false); }, [location.pathname]);

  const signOut = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("role");
    localStorage.removeItem("teacherId");
    localStorage.removeItem("workspaces");
    localStorage.removeItem("activeWorkspaceId");
    navigate("/login");
  };

  const switchWorkspace = async (event) => {
    const membershipId = Number(event.target.value);
    if (!membershipId) return;
    try {
      const data = await switchWorkspaceRequest(membershipId);
      localStorage.setItem("token", data.token);
      localStorage.setItem("role", data.user.role);
      localStorage.setItem("workspaces", JSON.stringify(data.workspaces || []));
      localStorage.setItem("activeWorkspaceId", membershipId.toString());
      window.location.reload();
    } catch (error) {
      window.alert(error.message);
    }
  };

  return (
    <header className="app-header">
      <div className={`app-header-inner${menuOpen ? " menu-open" : ""}`}>
        <Link className="app-brand" to={isLoggedIn ? homePath : "/"} aria-label={t("home")}>
          <span className="app-brand-mark" aria-hidden="true" />
          <span>{t("brand")}<span className="app-brand-period">.</span></span>
        </Link>

        {isLoggedIn ? (
          <>
          <button type="button" className="app-menu-toggle" aria-label={t("mainNavigation")}
            aria-expanded={menuOpen} aria-controls="main-navigation" onClick={() => setMenuOpen(!menuOpen)}>☰</button>
          <nav id="main-navigation" className={`app-navigation${menuOpen ? " open" : ""}`}
            onClick={() => setMenuOpen(false)} aria-label={t("mainNavigation")}>
            {canManageSchedule && (
              <NavLink
                to="/dashboard"
                end
                className={({ isActive }) => `app-nav-link${isActive ? " active" : ""}`}
              >
                {t("today")}
              </NavLink>
            )}
            {canManageSchedule && (
              <NavLink
                to={isAdmin ? "/admin/school/calendar" : "/teacher/calendar"}
                className={({ isActive }) => `app-nav-link${isActive ? " active" : ""}`}
              >
                {t("calendar")}
              </NavLink>
            )}
            {canManageSchedule && <NavLink
              to={basePath}
              className={({ isActive }) => `app-nav-link${isActive ? " active" : ""}`}
            >
              {t("students")}
            </NavLink>}
            <NavLink
              to="/homework"
              className={({ isActive }) => `app-nav-link${isActive ? " active" : ""}`}
            >
              {t("homework")}
            </NavLink>
            {isAdmin && (
              <NavLink
                to="/admin/school/courses"
                className={({ isActive }) => `app-nav-link${isActive ? " active" : ""}`}
              >
                {t("courses")}
              </NavLink>
            )}
          </nav>
          </>
        ) : location.pathname !== "/login" ? (
          <Link className="app-header-action" to="/login">
            {t("login")}
          </Link>
        ) : null}

        <ThemeToggle />

        {isLoggedIn && (
          <>
            {canSwitchWorkspace && (
              <label className="app-workspace-switcher">
                <span>{t("workspace")}</span>
                <select value={activeWorkspaceId || ""} onChange={switchWorkspace}>
                  {workspaces.map((workspace) => (
                    <option key={workspace.id} value={workspace.id}>
                      {workspace.schoolName || (workspace.type === "Standalone" ? t("personalWorkspace") : t("schoolWorkspace", { id: workspace.schoolId || "" }))}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <button className="app-header-action app-signout" type="button" onClick={signOut}>
              {t("logout")}
            </button>
          </>
        )}
      </div>
    </header>
  );
}

export default Header;