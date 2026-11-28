import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { fetchCourses, fetchStudents } from "../../api";
import CourseFilter from "./CourseFilter";
import "./StudentManagement.css";
import { useI18n } from "../../i18n";

const StudentList = ({ admin = false }) => {
  const { t } = useI18n();
  const [students, setStudents] = useState([]);
  const [courses, setCourses] = useState([]);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState(search);
  const [course, setCourse] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [courseError, setCourseError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search), 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchStudents({ search: debouncedSearch, course, status })
      .then((data) => {
        if (active) {
          setStudents(data);
          setError("");
        }
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [debouncedSearch, course, status]);

  useEffect(() => {
    let active = true;
    fetchCourses()
      .then((data) => {
        if (active) setCourses(data);
      })
      .catch((requestError) => {
        if (active) setCourseError(requestError.message);
      });
    return () => {
      active = false;
    };
  }, []);

  const newStudentPath = admin
    ? "/admin/school/students/new"
    : "/teacher/students/new";
  const statusLabels = {
    Active: t("active"),
    Pending: t("pending"),
    Disabled: t("disabled"),
  };

  return (
    <main className="student-management">
      <header className="student-page-header">
        <h1>{admin ? t("schoolStudents") : t("myStudents")}</h1>
        <Link className="student-primary-button" to={newStudentPath}>
          {t("addStudent")}
        </Link>
      </header>

      <section className="student-filters" aria-label={t("studentFilters")}>
        <label className="student-filter">
          {t("search")}
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t("searchPlaceholder")}
          />
        </label>
        <CourseFilter courses={courses} value={course} onChange={setCourse} />
        <label className="student-filter">
          {t("status")}
          <select value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value=""> {t("anyStatus")}</option>
            <option value="Active">{t("active")}</option>
            <option value="Pending">{t("pending")}</option>
            <option value="Disabled">{t("disabled")}</option>
          </select>
        </label>
      </section>

      {courseError && <p className="student-inline-warning">{courseError}</p>}
      {error && <p role="alert" className="student-error">{error}</p>}
      {loading && <p>{t("loadingStudents")}</p>}
      {!loading && !error && students.length === 0 && (
        <p className="student-empty">
          {t("studentsNotFound")}
        </p>
      )}
      {!loading && students.length > 0 && (
        <div className="student-table-wrap">
          <table className="student-table">
            <thead>
              <tr>
                <th>{t("student")}</th>
                <th>{t("email")}</th>
                <th>{t("phone")}</th>
                <th>{t("status")}</th>
              </tr>
            </thead>
            <tbody>
              {students.map((student) => (
                <tr key={student.id}>
                  <td>
                    <Link to={`${admin ? "/admin/school/students" : "/teacher/students"}/${student.id}`}>
                      {[student.lastName, student.firstName, student.patronymic]
                        .filter(Boolean)
                        .join(" ")}
                    </Link>
                  </td>
                  <td>{student.email || "—"}</td>
                  <td>{student.phoneNumber || "—"}</td>
                  <td>
                    <span className={`student-status student-status-${student.status?.toLowerCase() || "default"}`}>
                      {statusLabels[student.status] || student.status || t("unspecified")}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
};

export default StudentList;
