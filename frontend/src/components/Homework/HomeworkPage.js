import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  createHomework,
  downloadHomeworkAttachment,
  fetchCourses,
  fetchHomeworks,
  fetchStudents,
  gradeSubmission,
  submitHomework,
} from "../../api";
import "./HomeworkPage.css";
import { useI18n } from "../../i18n";

function HomeworkPage() {
  const role = localStorage.getItem("role")?.toLowerCase();
  const isTeacher = role === "teacher";
  const canReview = isTeacher || ["admin", "schooladmin"].includes(role);
  const { t, locale } = useI18n();
  const [homeworks, setHomeworks] = useState([]);
  const [students, setStudents] = useState([]);
  const [courses, setCourses] = useState([]);
  const [studentFilter, setStudentFilter] = useState("");
  const [courseFilter, setCourseFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [title, setTitle] = useState("");
  const [instructions, setInstructions] = useState("");
  const [studentId, setStudentId] = useState("");
  const [courseId, setCourseId] = useState("");
  const [dueAt, setDueAt] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const filters = {
        studentId: studentFilter || undefined,
        courseId: courseFilter || undefined,
      };
      const [work, studentList, courseList] = await Promise.all([
        fetchHomeworks(filters),
        canReview ? fetchStudents({ status: "Active" }) : Promise.resolve([]),
        canReview ? fetchCourses() : Promise.resolve([]),
      ]);
      setHomeworks(work);
      setStudents(studentList);
      setCourses(courseList);
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setLoading(false);
    }
  }, [studentFilter, courseFilter, canReview]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const submitForm = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await createHomework({
        studentId: Number(studentId),
        courseId: courseId ? Number(courseId) : null,
        title,
        instructions,
        dueAt: dueAt ? new Date(dueAt).toISOString() : null,
      });
      setTitle("");
      setInstructions("");
      setDueAt("");
      await loadData();
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setBusy(false);
    }
  };

  const handleGrade = async (submissionId, grade) => {
    setBusy(true);
    setError("");
    try {
      await gradeSubmission(submissionId, grade);
      await loadData();
    } catch (gradeError) {
      setError(gradeError.message);
    } finally {
      setBusy(false);
    }
  };

  const handleDownload = async (attachment) => {
    try {
      const blob = await downloadHomeworkAttachment(attachment.id);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = attachment.displayName;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (downloadError) {
      setError(downloadError.message);
    }
  };

  const studentOptions = useMemo(
    () => students.filter((student) => student.status?.toLowerCase() === "active"),
    [students],
  );

  return (
    <main className="homework-page">
      <header className="homework-page-heading">
        <div>
          <p className="homework-eyebrow">{t("process")}</p>
          <h1>{isTeacher ? t("homework") : t("myHomework")}</h1>
          <p>{t("assignmentDescription")}</p>
        </div>
      </header>

      {error && <div className="homework-alert" role="alert">{error}</div>}

      {isTeacher && (
        <section className="homework-panel">
          <h2>{t("newAssignment")}</h2>
          <form className="homework-create-form" onSubmit={submitForm}>
            <label>
              {t("student")}
              <select required value={studentId} onChange={(event) => setStudentId(event.target.value)}>
                <option value=""> {t("chooseStudent")}</option>
                {studentOptions.map((student) => (
                  <option key={student.id} value={student.id}>
                    {student.firstName} {student.lastName}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t("course")}
              <select value={courseId} onChange={(event) => setCourseId(event.target.value)}>
                <option value=""> {t("withoutCourse")}</option>
                {courses.map((course) => (
                  <option key={course.id} value={course.id}>{course.name}</option>
                ))}
              </select>
            </label>
            <label className="homework-form-wide">
              {t("title")}
              <input required maxLength={255} value={title} onChange={(event) => setTitle(event.target.value)} />
            </label>
            <label className="homework-form-wide">
              {t("instruction")}
              <textarea maxLength={4000} rows="3" value={instructions} onChange={(event) => setInstructions(event.target.value)} />
            </label>
            <label>
              {t("due")}
              <input type="datetime-local" value={dueAt} onChange={(event) => setDueAt(event.target.value)} />
            </label>
            <button type="submit" disabled={busy || !studentId}>{t("createAssignment")}</button>
          </form>
        </section>
      )}

      {canReview && (
        <section className="homework-filters" aria-label={t("assignmentFilters")}>
          <label>
            {t("student")}
            <select value={studentFilter} onChange={(event) => setStudentFilter(event.target.value)}>
              <option value=""> {t("allStudents")}</option>
              {studentOptions.map((student) => (
                <option key={student.id} value={student.id}>
                  {student.firstName} {student.lastName}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t("course")}
            <select value={courseFilter} onChange={(event) => setCourseFilter(event.target.value)}>
              <option value=""> {t("allCourses")}</option>
              {courses.map((course) => (
                <option key={course.id} value={course.id}>{course.name}</option>
              ))}
            </select>
          </label>
        </section>
      )}

      {loading ? (
        <p className="homework-empty">{t("loadingHomework")}</p>
      ) : homeworks.length === 0 ? (
        <p className="homework-empty">{t("noHomework")}</p>
      ) : (
        <section className="homework-list" aria-label={t("homework")}>
          {homeworks.map((homework) => {
            const latest = homework.submissions?.[homework.submissions.length - 1];
            const canResubmit = !latest || latest.grade !== null;
            return (
              <article className="homework-card" key={homework.id}>
                <div className="homework-card-heading">
                  <div>
                    <h2>{homework.title}</h2>
                    <p>{isTeacher ? homework.studentName : homework.teacherName}{homework.courseName ? ` · ${homework.courseName}` : ""}</p>
                  </div>
                  <span className={`homework-status${latest?.grade !== null && latest ? " graded" : ""}`}>
                    {!latest ? t("awaitingAnswer") : latest.grade === null ? t("underReview") : t("gradeOutOf",{grade:latest.grade})}
                  </span>
                </div>
                {homework.instructions && <p className="homework-instructions">{homework.instructions}</p>}
                {homework.dueAt && <p className="homework-due">{t("due")}: {new Date(homework.dueAt).toLocaleString(locale)}</p>}

                {homework.submissions?.map((submission) => (
                  <div className="homework-submission" key={submission.id}>
                    <div className="homework-submission-heading">
                      <strong>{t("answer",{number:submission.attemptNumber})}</strong>
                      <span>{new Date(submission.submittedAt).toLocaleString(locale)}</span>
                    </div>
                    {submission.text && <p>{submission.text}</p>}
                    {submission.links.map((link) => (
                      <a href={link} key={link} target="_blank" rel="noreferrer">{link}</a>
                    ))}
                    {submission.attachments.map((attachment) => (
                      <button
                        className="homework-attachment"
                        type="button"
                        key={attachment.id}
                        onClick={() => handleDownload(attachment)}
                      >
                        {t("download",{name:attachment.displayName})}
                      </button>
                    ))}
                    {canReview && submission.grade === null && (
                      <form
                        className="homework-grade-form"
                        onSubmit={(event) => {
                          event.preventDefault();
                          handleGrade(submission.id, event.currentTarget.elements.grade.value);
                        }}
                      >
                        <label>
                          {t("score")}
                          <input name="grade" type="number" min="0" max="100" required />
                        </label>
                        <button type="submit" disabled={busy}>{t("saveGrade")}</button>
                      </form>
                    )}
                  </div>
                ))}

                {role === "student" && canResubmit && (
                  <SubmissionForm
                    homeworkId={homework.id}
                    disabled={busy}
                    onSubmit={async (data) => {
                      setBusy(true);
                      setError("");
                      try {
                        await submitHomework(homework.id, data);
                        await loadData();
                        return true;
                      } catch (submitError) {
                        setError(submitError.message);
                        return false;
                      } finally {
                        setBusy(false);
                      }
                    }}
                  />
                )}
              </article>
            );
          })}
        </section>
      )}
    </main>
  );
}

function SubmissionForm({ homeworkId, disabled, onSubmit }) {
  const { t } = useI18n();
  const [text, setText] = useState("");
  const [links, setLinks] = useState("");
  const [files, setFiles] = useState([]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const succeeded = await onSubmit({
      text,
      links: links.split(/\r?\n/).map((link) => link.trim()).filter(Boolean),
      files: Array.from(files),
    });
    if (!succeeded) return;
    setText("");
    setLinks("");
    setFiles([]);
    event.target.reset();
  };

  return (
    <form className="homework-submission-form" onSubmit={handleSubmit}>
      <label>
        {t("answerText")}
        <textarea maxLength={8000} rows="3" value={text} onChange={(event) => setText(event.target.value)} />
      </label>
      <label>
        {t("linksOnePerLine")}
        <textarea rows="2" value={links} onChange={(event) => setLinks(event.target.value)} />
      </label>
      <label>
        {t("photos")}
        <input type="file" accept="image/jpeg,image/png" multiple onChange={(event) => setFiles(event.target.files)} />
      </label>
      <button type="submit" disabled={disabled}>{t("sendAnswer")}</button>
    </form>
  );
}

export default HomeworkPage;
