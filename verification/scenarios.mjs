import assert from "node:assert/strict";
import { randomUUID, createHash } from "node:crypto";

// Run against a disposable local Compose project with its .env loaded.
const base = (process.env.MVP_ORIGIN || "http://localhost:3000") + "/api";
const secret = process.env.BOOTSTRAP_SECRET;
assert.ok(secret, "Load the disposable project's BOOTSTRAP_SECRET");
const password = createHash("sha256").update("verification:" + secret).digest("hex");
const run = randomUUID().slice(0, 8);
const adminEmail = "verification-admin@example.test";
const email = name => name + "-" + run + "@example.test";
async function api(path, token, data, method = data === undefined ? "GET" : "POST", expected) {
  const headers = token ? {Authorization: "Bearer " + token} : {};
  const form = data instanceof FormData;
  if (data !== undefined && !form) headers["Content-Type"] = "application/json";
  const res = await fetch(base + path, {method, headers, body: form ? data : JSON.stringify(data)});
  if (expected) { assert.equal(res.status, expected, method + " " + path); return; }
  if (!res.ok) throw Error(method + " " + path + ": " + res.status + " " + (await res.text()).slice(0, 250));
  return res.status === 204 ? undefined : res.json();
}
const login = address => api("/auth/login", null, {email: address, password});
const account = (address, userType, extra = {}) => ({
  email: address, password, userType, firstName: "MVP", lastName: "Verification", ...extra
});
if (!(await api("/bootstrap/status")).bootstrapped)
  await api("/bootstrap/create-school-admin", null, {adminEmail, adminPassword: password, schoolName: "Verification school", bootstrapSecret: secret});
const adminSession = await login(adminEmail);
const admin = adminSession.token;
const schoolId = adminSession.workspaces[0].schoolId;
const newcomer = email("invited");
const invitation = await api("/SchoolAdmin/invite-teacher", admin, {email: newcomer});
assert.ok(invitation.invitationCode);
await api("/auth/login", null, {email: newcomer, password}, "POST", 401);
const accept = {...account(newcomer, "teacher"), invitationCode: invitation.invitationCode};
await api("/auth/accept-teacher-invitation", null, accept);
await api("/auth/accept-teacher-invitation", null, accept, "POST", 400);
assert.equal((await login(newcomer)).workspaces[0].schoolId, schoolId);
const teacherEmail = email("teacher");
await api("/auth/register/teacher", null, account(teacherEmail, "standalone-teacher"));
await api("/SchoolAdmin/invite-teacher", admin, {email: teacherEmail});
await api("/SchoolAdmin/invite-teacher", admin, {email: teacherEmail}, "POST", 400);
const teacher = await login(teacherEmail);
assert.equal(teacher.workspaces.length, 2);
const personal = teacher.token;
const schoolMembership = teacher.workspaces.find(x => x.schoolId === schoolId);
const school = (await api("/auth/switch-workspace/" + schoolMembership.id, personal, {})).token;
const schoolTeacherId = (await api("/SchoolAdmin/teachers", admin)).find(x => x.email === teacherEmail).id;
const standaloneId = (await api("/lessons/teachers", personal))[0].id;
console.log("1. Bootstrap, invite, acceptance, login and workspace switch passed");

async function enroll(mode, owner, target) {
  const address = email(mode);
  await api("/auth/register/student", null, account(address, "student", target));
  const pending = (await api("/students?status=pending", owner)).find(s => s.email === address);
  assert.ok(pending);
  await api(mode === "school" ? "/SchoolAdmin/confirm-student" : "/teacher/confirm-student", owner,
    mode === "school" ? {studentId: pending.id, teacherId: schoolTeacherId} : {studentId: pending.id});
  return {id: pending.id, token: (await login(address)).token};
}
const pupil = await enroll("school", admin, {schoolId});
const own = await enroll("standalone", personal, {standaloneTeacherId: standaloneId});
assert.ok((await api("/students", school)).some(s => s.id === pupil.id));
assert.ok(!(await api("/students", personal)).some(s => s.id === pupil.id));
assert.ok(!(await api("/students", school)).some(s => s.id === own.id));
const course = await api("/courses", admin, {name: "Course " + run});
assert.ok(!(await api("/courses", personal)).some(c => c.id === course.id));
console.log("2–3. Student registration, approval, assignment and workspace isolation passed");

const finance = "/students/" + pupil.id + "/finance";
await api(finance + "/prices", admin, {amount: 500});
const payment = {amount: 1000, paidLessonCount: 2, paidAt: new Date().toISOString(), idempotencyKey: run};
await api(finance + "/payments", school, payment);
await api(finance + "/payments", school, payment);
async function balances(lessons, money) {
  const f = await api(finance, school);
  assert.deepEqual([f.lessonBalance, f.moneyBalance], [lessons, money]);
}
await balances(2, -1000);
await api(finance, personal, undefined, "GET", 404);
const lesson = (title, date) => ({title, studentId: pupil.id, durationMinutes: 60, timezone: "Europe/Kyiv", scheduledAt: date.toISOString()});
const now = Date.now();
const completed = await api("/lessons", school, lesson("Today " + run, new Date(now)));
const status = (id, value) => api("/lessons/" + id + "/status", school, {status: value}, "PUT");
await status(completed.id, "Completed");
await balances(1, -500);
for (const [hours, count, amount] of [[6,1,-500],[2,0,0]]) {
  const next = await api("/lessons", school, lesson("Cancellation", new Date(now + hours * 3600000)));
  await status(next.id, "Cancelled");
  await balances(count, amount);
}
console.log("4. UAH tariff, payment replay, both balances, completion and cancellations passed");
const start = new Date(now + 86400000);
const series = await api("/lessons/series", school, {studentId: pupil.id, title: "Weekly " + run,
  timezone: "Europe/Kyiv", dayOfWeek: start.getUTCDay(), startTime: "14:00:00", durationMinutes: 60,
  startDate: start.toISOString().slice(0,10), endDate: new Date(now+17*86400000).toISOString().slice(0,10)});
assert.ok(series.generatedInstances >= 2);
const query = new URLSearchParams({from: new Date(now).toISOString(), to: new Date(now+18*86400000).toISOString()});
const instances = (await api("/lessons?" + query, school)).filter(l => l.seriesId === series.id);
assert.ok(instances.length >= 2);
const editedStart = new Date(new Date(instances[0].scheduledAt).getTime() + 3600000);
await api("/lessons/" + instances[0].id, school, lesson("Individual time", editedStart), "PUT");
await api("/lessons/series/" + series.id, school, {title: "Updated series", timezone: "Europe/Kyiv",
  dayOfWeek: start.getUTCDay(), startTime: "15:30:00", durationMinutes: 60}, "PUT");
const edited = await api("/lessons/" + instances[0].id, school);
assert.equal(new Date(edited.scheduledAt).getTime(), editedStart.getTime());
assert.equal(edited.title, "Individual time");
assert.equal((await api("/lessons/" + instances[1].id, school)).title, "Updated series");
await api("/lessons/" + instances[0].id + "/reschedule", school, {scheduledAt: new Date(now+3*86400000).toISOString(), reason:"Verification"});
await balances(0, 0);
console.log("5. Weekly series, instance lookup and charge-free rescheduling passed");

const hw = await api("/homework", school, {title: "Algebra " + run, studentId: pupil.id});
assert.ok((await api("/homework", pupil.token)).some(h => h.id === hw.id));
assert.ok(!(await api("/homework", own.token)).some(h => h.id === hw.id));
const image = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNQcJkJAAGFAP4HPR4xAAAAAElFTkSuQmCC", "base64");
const form = new FormData();
form.set("text","x = 5");
form.set("linksJson",'["https://example.org/solution"]');
form.set("files",new Blob([image], {type:"image/png"}),"solution.png");
const submission = await api("/homework/" + hw.id + "/submissions", pupil.token, form);
assert.equal(submission.links.length, 1);
const today = await api("/dashboard/today?timeZone=Europe%2FKyiv", school);
assert.ok(today.todaysLessons.some(l => l.id === completed.id));
assert.ok(today.submissionsToReview.some(s => s.id === submission.id || s.submissionId === submission.id));
assert.ok(today.studentFinancialReport.some(s => s.studentId === pupil.id && s.lessonBalance === 0));
assert.ok(!(await api("/dashboard/today", personal)).studentFinancialReport.some(s => s.studentId === pupil.id));
await api("/dashboard/today?timeZone=invalid", school, undefined, "GET", 400);
await api("/homework/submissions/" + submission.id + "/grade", school, {grade:85});
assert.equal((await api("/homework/" + hw.id,pupil.token)).submissions[0].grade,85);
const download = await fetch(new URL(submission.attachments[0].downloadUrl,base), {headers:{Authorization:"Bearer "+pupil.token}});
assert.equal(download.status,200);
assert.deepEqual(Buffer.from(await download.arrayBuffer()),image);
console.log("6–7. Text, link, photo, download, grade, review queue and scoped dashboard passed");

if (process.env.MVP_FIXTURE_FILE) {
  const {writeFile} = await import("node:fs/promises");
  await writeFile(process.env.MVP_FIXTURE_FILE, JSON.stringify({teacherEmail, pupilEmail:email("school"), homeworkId:hw.id, url:submission.attachments[0].downloadUrl, sha256:createHash("sha256").update(image).digest("hex")}), {mode:0o600});
}
