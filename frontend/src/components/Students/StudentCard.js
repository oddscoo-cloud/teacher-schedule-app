import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { deleteStudent, fetchStudent } from "../../api";
import StudentNotesList from "./StudentNotesList";
import StudentFinancePanel from "./StudentFinancePanel";
import "./StudentManagement.css";
import { useI18n } from "../../i18n";

const StudentCard = ({ admin = false }) => {
  const { t, locale } = useI18n();
  const { id } = useParams();
  const [student, setStudent] = useState(null);
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    setStudent(null);
    setError("");
    fetchStudent(id)
      .then((data) => {
        if (active) setStudent(data);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      });
    return () => {
      active = false;
    };
  }, [id]);

  if (error) return <p role="alert" className="student-error">{error}</p>;
  if (!student) return <p>{t("loadingCard")}</p>;

  const basePath = admin ? "/admin/school/students" : "/teacher/students";
  const removeStudent = async () => {
    if (!window.confirm(t("confirmDeleteStudent"))) return;
    setDeleting(true);
    setError("");
    try {
      await deleteStudent(id);
      window.location.assign(basePath);
    } catch (requestError) {
      setError(requestError.message);
      setDeleting(false);
    }
  };
  return (
    <main className="student-management">
      <header className="student-page-header">
        <div>
          <Link className="student-back-link" to={basePath}>← {t("backToStudents")}</Link>
          <h1>{[student.lastName, student.firstName, student.patronymic].filter(Boolean).join(" ")}</h1>
        </div>
        <div className="student-card-actions">
          <Link className="student-primary-button" to={`${basePath}/${id}/edit`}>{t("edit")}</Link>
          <button type="button" className="student-danger-button" onClick={removeStudent} disabled={deleting}>
            {deleting ? t("deleting") : t("delete")}
          </button>
        </div>
      </header>
      <dl className="student-details">
        <dt>Email</dt><dd>{student.email || "—"}</dd>
        <dt>{t("phone")}</dt><dd>{student.phoneNumber || "—"}</dd>
        <dt>{t("birthDate")}</dt>
        <dd>{student.dateOfBirth ? new Date(student.dateOfBirth).toLocaleDateString(locale) : "—"}</dd>
        <dt>{t("status")}</dt><dd>{({Active:t("active"),Pending:t("pending"),Disabled:t("disabled")} )[student.status]||student.status}</dd>
      </dl>

      <section className="student-info-section">
        <h2>{t("courses")}</h2>
        {student.courses.length ? (
          <ul>{student.courses.map((course) => <li key={course.id}>{course.name}</li>)}</ul>
        ) : <p>{t("coursesNotAssigned")}</p>}
      </section>
      <section className="student-info-section">
        <h2>{t("parentsGuardians")}</h2>
        {student.contacts.length ? (
          <ul>
            {student.contacts.map((contact, index) => (
              <li key={`${contact.email || contact.phoneNumber}-${index}`}>
                {contact.firstName} {contact.lastName}
                {contact.relationship ? ` (${contact.relationship})` : ""}
                {contact.phoneNumber ? ` · ${contact.phoneNumber}` : ""}
                {contact.email ? ` · ${contact.email}` : ""}
              </li>
            ))}
          </ul>
        ) : <p>{t("contactsNotAdded")}</p>}
      </section>
      <section className="student-info-section">
        <h2>{t("lessonHistory")}</h2>
        <p>{t("lessonHistoryMessage")}</p>
      </section>
      <StudentFinancePanel studentId={Number(id)} />
      <StudentNotesList studentId={Number(id)} canEdit={!admin} />
    </main>
  );
};

export default StudentCard;
