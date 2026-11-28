import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  adjustStudentPayment,
  fetchStudentFinance,
  recordStudentPayment,
  setStudentPrice,
} from "../../api";
import { useLocation } from "react-router-dom";
import { useI18n } from "../../i18n";

const newIdempotencyKey = () =>
  window.crypto?.randomUUID?.() ||
  `finance-${Date.now()}-${Math.random().toString(36).slice(2)}`;

const money = (amount) =>
  `${Number(amount).toFixed(2)} ${"₴"}`;

const StudentFinancePanel = ({ studentId }) => {
  const { t, locale } = useI18n();
  const { hash } = useLocation();
  const heading = useRef(null);
  const [finance, setFinance] = useState(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [price, setPrice] = useState("");
  const [payment, setPayment] = useState({
    amount: "",
    paidLessonCount: "1",
    paidAt: new Date().toISOString().slice(0, 10),
  });
  const [adjustments, setAdjustments] = useState({});
  const paymentKey = useRef(newIdempotencyKey());
  const adjustmentKeys = useRef({});

  const loadFinance = useCallback(async () => {
    const data = await fetchStudentFinance(studentId);
    setFinance(data);
  }, [studentId]);

  useEffect(() => {
    let active = true;
    fetchStudentFinance(studentId)
      .then((data) => {
        if (active) setFinance(data);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      });
    return () => {
      active = false;
    };
  }, [studentId]);

  const loaded = Boolean(finance);
  useEffect(() => {
    if (loaded && hash === "#payments") {
      heading.current?.focus();
      heading.current?.scrollIntoView({ block: "start" });
    }
  }, [hash, loaded, studentId]);

  const submit = async (operation) => {
    setError("");
    setSaving(true);
    try {
      await operation();
      await loadFinance();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  };

  const savePrice = (event) => {
    event.preventDefault();
    submit(async () => {
      await setStudentPrice(studentId, { amount: Number(price) });
      setPrice("");
    });
  };

  const savePayment = (event) => {
    event.preventDefault();
    submit(async () => {
      await recordStudentPayment(studentId, {
        amount: Number(payment.amount),
        paidLessonCount: Number(payment.paidLessonCount),
        paidAt: new Date(`${payment.paidAt}T12:00:00`).toISOString(),
        idempotencyKey: paymentKey.current,
      });
      paymentKey.current = newIdempotencyKey();
      setPayment({
        amount: "",
        paidLessonCount: "1",
        paidAt: new Date().toISOString().slice(0, 10),
      });
    });
  };

  const saveAdjustment = (event, paymentId) => {
    event.preventDefault();
    const values = adjustments[paymentId] || {};
    adjustmentKeys.current[paymentId] ||= newIdempotencyKey();
    submit(async () => {
      await adjustStudentPayment(studentId, paymentId, {
        amountDelta: Number(values.amountDelta || 0),
        paidLessonCountDelta: Number(values.paidLessonCountDelta || 0),
        reason: values.reason || "",
        idempotencyKey: adjustmentKeys.current[paymentId],
      });
      delete adjustmentKeys.current[paymentId];
      setAdjustments((current) => ({ ...current, [paymentId]: {} }));
    });
  };

  const updateAdjustment = (paymentId, field, value) =>
    setAdjustments((current) => ({
      ...current,
      [paymentId]: { ...current[paymentId], [field]: value },
    }));

  if (!finance && !error) return <p>{t("loadingFinance")}</p>;

  return (
    <section className="student-finance">
      <h2 id="payments" ref={heading} tabIndex={-1}>{t("paymentsBalances")}</h2>
      {error && <p role="alert" className="student-error">{error}</p>}
      {finance && (
        <>
          <dl className="finance-summary">
            <dt>{t("standardPrice")}</dt>
            <dd>{finance.standardPrice == null ? t("notSet") : money(finance.standardPrice)}</dd>
            <dt>{t("paidLessonsBalance")}</dt>
            <dd>{finance.lessonBalance}</dd>
            <dt>{t(finance.moneyBalance > 0 ? "amountDue" : finance.moneyBalance < 0 ? "prepaid" : "moneyBalance")}</dt>
            <dd>{money(Math.abs(finance.moneyBalance))}</dd>
          </dl>
          <form className="finance-form" onSubmit={savePrice}>
            <h3>{t("changeStandardPrice")}</h3>
            <label>
              {t("lessonPrice")}
              <input
                type="number"
                min="0"
                step="0.01"
                required
                value={price}
                onChange={(event) => setPrice(event.target.value)}
              />
            </label>
            <button type="submit" disabled={saving}>{t("saveRate")}</button>
          </form>

          <form className="finance-form" onSubmit={savePayment}>
            <h3>{t("registerPayment")}</h3>
            <label>
              {t("amount")}
              <input
                type="number"
                min="0.01"
                step="0.01"
                required
                value={payment.amount}
                onChange={(event) => setPayment({ ...payment, amount: event.target.value })}
              />
            </label>
            <label>
              {t("paidLessons")}
              <input
                type="number"
                min="0"
                step="1"
                required
                value={payment.paidLessonCount}
                onChange={(event) => setPayment({ ...payment, paidLessonCount: event.target.value })}
              />
            </label>
            <label>
              {t("paymentDate")}
              <input
                type="date"
                required
                value={payment.paidAt}
                onChange={(event) => setPayment({ ...payment, paidAt: event.target.value })}
              />
            </label>
            <button type="submit" disabled={saving}>{t("addPayment")}</button>
          </form>

          <h3>{t("priceHistory")}</h3>
          {finance.priceHistory.length ? (
            <ul className="finance-history">
              {finance.priceHistory.map((entry) => (
                <li key={entry.id}>
                  {money(entry.amount)} — с {new Date(entry.effectiveFrom).toLocaleString(locale)}
                </li>
              ))}
            </ul>
          ) : <p>{t("rateNotSet")}</p>}

          <h3>{t("lessonCharges")}</h3>
          {finance.charges?.length ? (
            <ul className="finance-history">
              {finance.charges.map((charge) => (
                <li key={charge.id}>
                  {charge.type === "LateCancellation" ? t("lateCancellation") : t("completed")} ·{" "}
                  {new Date(charge.lessonStartsAt).toLocaleString(locale)} · {money(charge.amount)}
                </li>
              ))}
            </ul>
          ) : <p>{t("noCharges")}</p>}

          <h3>{t("paymentsHistory")}</h3>
          {finance.payments.length ? finance.payments.map((entry) => (
            <article className="finance-payment" key={entry.id}>
              <p>
                {new Date(entry.paidAt).toLocaleDateString(locale)} · {money(entry.amount)} ·
                {" "}{entry.paidLessonCount} {t("lessonsWord")}
              </p>
              <p>
                {t("afterAdjustments")}: {money(entry.netAmount)},{" "}
                {entry.netPaidLessonCount} {t("paidLessons").toLowerCase()}
              </p>
              {entry.adjustments.map((adjustment) => (
                <p className="finance-adjustment" key={adjustment.id}>
                  {adjustment.reason}: {money(adjustment.amountDelta)};{" "}
                  {adjustment.paidLessonCountDelta} {t("lessonsWord")}
                </p>
              ))}
              <details>
                <summary>{t("addAdjustment")}</summary>
                <form className="finance-form finance-adjustment-form" onSubmit={(event) => saveAdjustment(event, entry.id)}>
                  <label>
                    {t("amountDelta")}
                    <input
                      type="number"
                      step="0.01"
                      value={adjustments[entry.id]?.amountDelta || ""}
                      onChange={(event) => updateAdjustment(entry.id, "amountDelta", event.target.value)}
                    />
                  </label>
                  <label>
                    {t("lessonsDelta")}
                    <input
                      type="number"
                      step="1"
                      value={adjustments[entry.id]?.paidLessonCountDelta || ""}
                      onChange={(event) => updateAdjustment(entry.id, "paidLessonCountDelta", event.target.value)}
                    />
                  </label>
                  <label>
                    {t("reason")}
                    <input
                      required
                      maxLength="500"
                      value={adjustments[entry.id]?.reason || ""}
                      onChange={(event) => updateAdjustment(entry.id, "reason", event.target.value)}
                    />
                  </label>
                  <button type="submit" disabled={saving}>{t("saveAdjustment")}</button>
                </form>
              </details>
            </article>
          )) : <p>{t("noPayments")}</p>}
        </>
      )}
    </section>
  );
};

export default StudentFinancePanel;
