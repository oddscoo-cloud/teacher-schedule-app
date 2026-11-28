import React from "react";
import { useI18n } from "../../i18n";

const CourseFilter = ({ courses, value, onChange }) => {
  const { t } = useI18n();
  return <label className="student-filter">
    {t("course")}
    <select value={value} onChange={(event) => onChange(event.target.value)}>
      <option value=""> {t("allCourses")}</option>
      {courses.map((course) => (
        <option key={course.id} value={course.id}>
          {course.name}
        </option>
      ))}
    </select>
  </label>;
};

export default CourseFilter;
