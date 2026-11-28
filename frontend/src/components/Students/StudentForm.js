import React, { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { createStudent, fetchCourses, fetchStudent, updateStudent } from "../../api";
import "./StudentManagement.css";
import { useI18n } from "../../i18n";

const blankStudent = {
  firstName: "",
  lastName: "",
  patronymic: "",
  email: "",
  phoneNumber: "",
  dateOfBirth: "",
  courseIds: [],
  contacts: [],
};

const StudentForm = ({ admin = false }) => {
  const { t } = useI18n();
  const { id } = useParams();
  const navigate = useNavigate();
  const [student, setStudent] = useState(blankStudent);
  const [courses, setCourses] = useState([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchCourses(),
      id ? fetchStudent(id) : Promise.resolve(null),
    ])
      .then(([availableCourses, currentStudent]) => {
        if (!active) return;
        setCourses(availableCourses);
        if (currentStudent) {
          setStudent({
            ...currentStudent,
            dateOfBirth: currentStudent.dateOfBirth
              ? currentStudent.dateOfBirth.slice(0, 10)
              : "",
            courseIds: (currentStudent.courses || []).map((item) => item.id),
            contacts: currentStudent.contacts || [],
          });
        }
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      });
    return () => {
      active = false;
    };
  }, [id]);

  const setField = (field, value) =>
    setStudent((current) => ({ ...current, [field]: value }));

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const payload = {
        ...student,
        dateOfBirth: student.dateOfBirth || null,
        courseIds: student.courseIds.map(Number),
        contacts: student.contacts,
      };
      const saved = id
        ? await updateStudent(id, payload)
        : await createStudent(payload);
      navigate(
        `${admin ? "/admin/school/students" : "/teacher/students"}/${saved.id}`
      );
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="student-management student-form-page">
      <h1>{id ? t("editStudent") : t("newStudent")}</h1>
      {error && <p role="alert" className="student-error">{error}</p>}
      <form className="student-form" onSubmit={save}>
        <label>
          {t("lastNameRequired")}
          <input
            required
            maxLength="255"
            value={student.lastName}
            onChange={(event) => setField("lastName", event.target.value)}
          />
        </label>
        <label>
          {t("firstNameRequired")}
          <input
            required
            maxLength="255"
            value={student.firstName}
            onChange={(event) => setField("firstName", event.target.value)}
          />
        </label>
        <label>
          {t("patronymic")}
          <input
            maxLength="255"
            value={student.patronymic || ""}
            onChange={(event) => setField("patronymic", event.target.value)}
          />
        </label>
        <label>
          Email
          <input
            type="email"
            value={student.email || ""}
            onChange={(event) => setField("email", event.target.value)}
          />
        </label>
        <label>
          {t("phone")}
          <input
            type="tel"
            value={student.phoneNumber || ""}
            onChange={(event) => setField("phoneNumber", event.target.value)}
          />
        </label>
        <label>
          {t("birthDateLabel")}
          <input
            type="date"
            value={student.dateOfBirth || ""}
            onChange={(event) => setField("dateOfBirth", event.target.value)}
          />
        </label>
        {courses.length > 0 && (
          <label>
            {t("courses")}
            <select
              multiple
              value={student.courseIds.map(String)}
              onChange={(event) =>
                setField(
                  "courseIds",
                  Array.from(event.target.selectedOptions, (option) => option.value)
                )
              }
            >
              {courses.map((course) => (
                <option key={course.id} value={course.id}>{course.name}</option>
              ))}
            </select>
          </label>
        )}
        <fieldset className="student-contacts-form">
          <legend>{t("parentsGuardians")}</legend>
          {student.contacts.map((contact, index) => (
            <div className="student-contact-fields" key={`contact-${index}`}>
              <label>
                {t("firstNameRequired")}
                <input
                  required
                  value={contact.firstName}
                  onChange={(event) => {
                    const contacts = [...student.contacts];
                    contacts[index] = { ...contact, firstName: event.target.value };
                    setField("contacts", contacts);
                  }}
                />
              </label>
              <label>
                {t("lastNameRequired")}
                <input
                  required
                  value={contact.lastName}
                  onChange={(event) => {
                    const contacts = [...student.contacts];
                    contacts[index] = { ...contact, lastName: event.target.value };
                    setField("contacts", contacts);
                  }}
                />
              </label>
              <label>
                Email
                <input
                  type="email"
                  value={contact.email || ""}
                  onChange={(event) => {
                    const contacts = [...student.contacts];
                    contacts[index] = { ...contact, email: event.target.value };
                    setField("contacts", contacts);
                  }}
                />
              </label>
              <label>
                {t("phone")}
                <input
                  type="tel"
                  value={contact.phoneNumber || ""}
                  onChange={(event) => {
                    const contacts = [...student.contacts];
                    contacts[index] = { ...contact, phoneNumber: event.target.value };
                    setField("contacts", contacts);
                  }}
                />
              </label>
              <label>
                {t("relationship")}
                <input
                  value={contact.relationship || ""}
                  onChange={(event) => {
                    const contacts = [...student.contacts];
                    contacts[index] = { ...contact, relationship: event.target.value };
                    setField("contacts", contacts);
                  }}
                />
              </label>
              <button
                type="button"
                onClick={() =>
                  setField(
                    "contacts",
                    student.contacts.filter((_, contactIndex) => contactIndex !== index)
                  )
                }
              >
                {t("removeContact")}
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              setField("contacts", [
                ...student.contacts,
                { firstName: "", lastName: "", email: "", phoneNumber: "", relationship: "" },
              ])
            }
          >
            {t("addContact")}
          </button>
        </fieldset>
        <div className="student-form-actions">
          <button type="submit" disabled={saving}>
            {saving ? t("savingStudent") : t("save")}
          </button>
          <Link to={admin ? "/admin/school/students" : "/teacher/students"}>
            {t("cancelAction")}
          </Link>
        </div>
      </form>
    </main>
  );
};

export default StudentForm;
