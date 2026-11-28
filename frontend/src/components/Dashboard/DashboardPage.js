import React, { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  fetchDashboard,
  rescheduleLesson,
  updateLessonStatus,
} from "../../api";
import "./DashboardPage.css";
import { useI18n } from "../../i18n";

const formatTime = (value) => new Intl.DateTimeFormat(undefined, {
  hour: "2-digit",
  minute: "2-digit",
}).format(new Date(value));

const formatSubmitted = (value) => new Intl.DateTimeFormat(undefined, {
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
}).format(new Date(value));

function DashboardPage() {
  const { t, locale } = useI18n();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);
  const intervalRef = useRef(null);

  const load = useCallback(async (background = false) => {
    if (!background) setLoading(true);
    setError("");
    try {
      const dashboard = await fetchDashboard();
      setData(dashboard);
      setLastUpdated(new Date());
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      if (!background) setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    intervalRef.current = window.setInterval(() => load(true), 30000);
    return () => window.clearInterval(intervalRef.current);
  }, [load]);

  const changeStatus = async (lessonId, status) => {
    setBusyId(lessonId);
    setError("");
    try {
      await updateLessonStatus(lessonId, status);
      await load(true);
    } catch (actionError) {
      setError(actionError.message);
    } finally {
      setBusyId(null);
    }
  };

  const handleReschedule = async (lesson) => {
    const value = window.prompt(
      t("newLessonDate"),
      new Date(lesson.startTime).toISOString().slice(0, 16),
    );
    if (!value) return;
    setBusyId(lesson.id);
    setError("");
    try {
      await rescheduleLesson(lesson.id, new Date(value).toISOString(), t("rescheduledFromDashboard"));
      await load(true);
    } catch (actionError) {
      setError(actionError.message);
    } finally {
      setBusyId(null);
    }
  };

  const scrollTo = (id) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });

  if (loading) {
    return <main className="dashboard-page"><div className="dashboard-loading">{t("loadingDashboard")}</div></main>;
  }

  if (error && !data) {
    return (
      <main className="dashboard-page">
        <div className="dashboard-error" role="alert">
          <span>{error}</span>
          <button type="button" onClick={() => load()}>{t("reload")}</button>
        </div>
      </main>
    );
  }

  const stats = data?.stats || {};
  const role = localStorage.getItem("role")?.toLowerCase();
  const studentCardPath = role === "schooladmin" || role === "admin"
    ? "/admin/school/students"
    : "/teacher/students";

  return (
    <main className="dashboard-page">
      <header className="dashboard-heading">
        <div>
          <p className="dashboard-eyebrow">{t("today")}</p>
          <h1>{t("dashboard")}</h1>
        </div>
        <span className="dashboard-updated">
          {lastUpdated ? t("updated", {time:lastUpdated.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })}) : ""}
        </span>
      </header>

      {error && <div className="dashboard-error" role="alert"><span>{error}</span><button type="button" onClick={() => load()}>{t("reload")}</button></div>}

      <section className="dashboard-stats" aria-label={t("summary")}>
        <button type="button" className="dashboard-stat" onClick={() => scrollTo("today-lessons")}>
          <span>{t("lessonsToday")}</span><strong>{stats.todaysLessonCount || 0}</strong>
        </button>
        <button type="button" className="dashboard-stat" onClick={() => scrollTo("submissions")}>
          <span>{t("forReview")}</span><strong>{stats.submissionsCount || 0}</strong>
        </button>
        <button type="button" className="dashboard-stat dashboard-stat-warning" onClick={() => scrollTo("finances")}>
          <span>{t("lowBalance")}</span><strong>{stats.lowBalanceCount || 0}</strong>
        </button>
        <button type="button" className="dashboard-stat dashboard-stat-danger" onClick={() => scrollTo("finances")}>
          <span>{t("debt")}</span><strong>{stats.highDebtCount || 0}</strong>
        </button>
      </section>

      <section id="today-lessons" className="dashboard-panel">
        <div className="dashboard-panel-heading"><h2>{t("todaysLessons")}</h2></div>
        {!data?.todaysLessons?.length ? (
          <p className="dashboard-empty">{t("noLessonsToday")}</p>
        ) : (
          <div className="dashboard-table-wrap">
            <table>
              <thead><tr><th>{t("time")}</th><th>{t("student")}</th><th>{t("course")}</th><th>{t("status")}</th><th>{t("actions")}</th></tr></thead>
              <tbody>
                {data.todaysLessons.map((lesson) => (
                  <tr key={lesson.id} onDoubleClick={() => navigate(`/teacher/lessons/${lesson.id}`)}>
                    <td data-label={t("time")}>{formatTime(lesson.startTime)}</td>
                    <td data-label={t("student")}>{lesson.studentName}</td>
                    <td data-label={t("course")}>{lesson.courseTitle || "—"}</td>
                    <td data-label={t("status")}><span className={`dashboard-status status-${lesson.status?.toLowerCase()}`}>{(({Scheduled:t("scheduled"),Completed:t("completed"),Cancelled:t("cancelled"),Rescheduled:t("postponed")})[lesson.status]||lesson.status)}</span></td>
                    <td data-label={t("actions")}>
                      <div className="dashboard-actions">
                        <button type="button" disabled={busyId === lesson.id} onClick={() => changeStatus(lesson.id, "Completed")}>{t("complete")} ✓</button>
                        <button type="button" disabled={busyId === lesson.id} onClick={() => changeStatus(lesson.id, "Cancelled")}>{t("cancel")} ✗</button>
                        <button type="button" disabled={busyId === lesson.id} onClick={() => handleReschedule(lesson)}>{t("reschedule")} →</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section id="submissions" className="dashboard-panel">
        <div className="dashboard-panel-heading">
          <h2>{t("awaitingReview",{count:stats.submissionsCount||0})}</h2>
        </div>
        {!data?.submissionsToReview?.length ? (
          <p className="dashboard-empty">{t("noSubmissions")}</p>
        ) : (
          <div className="dashboard-table-wrap">
            <table>
              <thead><tr><th>{t("student")}</th><th>{t("assignment")}</th><th>{t("submitted")}</th><th>{t("status")}</th><th /></tr></thead>
              <tbody>
                {data.submissionsToReview.map((submission) => (
                  <tr key={submission.id}>
                    <td data-label={t("student")}>{submission.studentName}</td>
                    <td data-label={t("assignment")}>{submission.homeworkTitle}</td>
                    <td data-label={t("submitted")}>{formatSubmitted(submission.submittedAt)} {submission.isLate && <span className="dashboard-late" title={t("late")}>!</span>}</td>
                    <td data-label={t("status")}>{t("submittedStatus")}</td>
                    <td data-label={t("actions")}><button type="button" onClick={() => navigate("/homework")}>{t("review")}</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section id="finances" className="dashboard-panel">
        <div className="dashboard-panel-heading"><h2>{t("finance")}</h2></div>
        {!data?.studentFinancialReport?.length ? (
          <p className="dashboard-empty">{t("noStudents")}</p>
        ) : (
          <div className="dashboard-table-wrap">
            <table>
              <thead><tr><th>{t("student")}</th><th>{t("lessonBalance")}</th><th>{t("moneyBalance")}</th><th>{t("status")}</th><th /></tr></thead>
              <tbody>
                {data.studentFinancialReport.map((student) => (
                  <tr key={student.studentId}>
                    <td data-label={t("student")}>{student.studentName}</td>
                    <td data-label={t("lessonBalance")}>{student.lessonBalance}</td>
                    <td data-label={t("moneyBalance")}>{student.moneyBalance.toFixed ? student.moneyBalance.toFixed(2) : student.moneyBalance} ₴</td>
                    <td data-label={t("status")}><span className={`dashboard-finance finance-${student.warningLevel}`}>{student.warningLevel === "high_debt" ? t("debt") : student.warningLevel === "low_balance" ? t("lowBalance") : t("allGood")}</span></td>
                    <td data-label={t("actions")}><button type="button" onClick={() => navigate(`${studentCardPath}/${student.studentId}#payments`)}>{t("showPayments")}</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}

export default DashboardPage;
