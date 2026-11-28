import React from "react";
import { Link } from "react-router-dom";
import "./AboutUs.css";
import { useI18n } from "../../i18n";

export default function AboutUs() {
  const { t, locale } = useI18n();
  const features = [
    { title:t("featureSchedule"), description:t("featureScheduleDesc") },
    { title:t("featureStudents"), description:t("featureStudentsDesc") },
    { title:t("featureSimple"), description:t("featureSimpleDesc") },
  ];
  return (
    <main className="welcome-page">
      <section className="welcome-hero">
        <div className="welcome-copy">
          <p className="welcome-eyebrow">{t("welcomeEyebrow")}</p>
          <h1>{t("welcomeTitle")}<br /><em>{t("welcomeTitleEnd")}</em></h1>
          <p className="welcome-description">
            {t("welcomeDescription")}
          </p>
          <Link className="welcome-primary" to="/login">
            {t("enterCabinet")} <span aria-hidden="true">→</span>
          </Link>
        </div>
        <div className="welcome-summary" aria-label={t("cabinetFeatures")}>
          <div className="welcome-summary-top">
            <span className="app-brand-mark" aria-hidden="true" />
            <span>{t("workday")}</span>
          </div>
          <div className="welcome-summary-line">
            <span className="welcome-summary-dot" aria-hidden="true" />
            <div>
              <strong>{t("schedule")}</strong>
              <span>{t("weekPlan")}</span>
            </div>

          </div>
          <div className="welcome-summary-line">
            <span className="welcome-summary-dot" aria-hidden="true" />
            <div>
              <strong>{t("students")}</strong>
              <span>{t("studentNotes")}</span>
            </div>

          </div>
          <div className="welcome-summary-footer">{new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long" }).format(new Date())}</div>
        </div>
      </section>

      <section className="welcome-features" aria-label={t("cabinetFeatures")}>
        {features.map((feature) => (
          <article className="welcome-feature" key={feature.title}>
            <h2>{feature.title}</h2>
            <p>{feature.description}</p>
          </article>
        ))}
      </section>
    </main>
  );
}
