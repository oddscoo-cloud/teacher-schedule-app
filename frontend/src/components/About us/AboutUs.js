import React from "react";
import { Link } from "react-router-dom";
import "./AboutUs.css";
import { useI18n } from "../../i18n";

export default function AboutUs() {
  const { t } = useI18n();
  const features = [
    { number:"01", title:t("featureSchedule"), description:t("featureScheduleDesc") },
    { number:"02", title:t("featureStudents"), description:t("featureStudentsDesc") },
    { number:"03", title:t("featureSimple"), description:t("featureSimpleDesc") },
  ];
  return (
    <main className="welcome-page">
      <section className="welcome-hero">
        <div className="welcome-copy">
          <p className="welcome-eyebrow">{t("welcomeEyebrow")}</p>
          <h1>{t("welcomeTitle")}<br />{t("welcomeTitleEnd")}</h1>
          <p className="welcome-description">
            {t("welcomeDescription")}
          </p>
          <Link className="welcome-primary" to="/login">
            {t("enterCabinet")} <span aria-hidden="true">→</span>
          </Link>
        </div>
        <div className="welcome-summary" aria-label={t("cabinetFeatures")}>
          <div className="welcome-summary-top">
            <span className="welcome-summary-mark" aria-hidden="true">{t("brandMark")}</span>
            <span>{t("workday")}</span>
          </div>
          <div className="welcome-summary-line">
            <span className="welcome-summary-dot" aria-hidden="true" />
            <div>
              <strong>{t("schedule")}</strong>
              <span>{t("weekPlan")}</span>
            </div>
            <span aria-hidden="true">01</span>
          </div>
          <div className="welcome-summary-line">
            <span className="welcome-summary-dot" aria-hidden="true" />
            <div>
              <strong>{t("students")}</strong>
              <span>{t("studentNotes")}</span>
            </div>
            <span aria-hidden="true">02</span>
          </div>
          <div className="welcome-summary-footer">{t("simpleInterface")}</div>
        </div>
      </section>

      <section className="welcome-features" aria-label={t("cabinetFeatures")}>
        {features.map((feature) => (
          <article className="welcome-feature" key={feature.number}>
            <span>{feature.number}</span>
            <h2>{feature.title}</h2>
            <p>{feature.description}</p>
          </article>
        ))}
      </section>
    </main>
  );
}
