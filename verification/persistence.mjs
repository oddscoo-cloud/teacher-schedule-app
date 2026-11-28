import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFile} from "node:fs/promises";

const fixture = JSON.parse(await readFile(process.env.MVP_FIXTURE_FILE, "utf8"));
const password = createHash("sha256").update("verification:" + process.env.BOOTSTRAP_SECRET).digest("hex");
const origin = process.env.MVP_ORIGIN || "http://localhost:3000";
const login = await fetch(origin + "/api/auth/login", {method: "POST", headers: {"Content-Type":"application/json"},
  body: JSON.stringify({email:fixture.pupilEmail, password})});
assert.equal(login.status, 200);
const headers = {Authorization: "Bearer " + (await login.json()).token};
const homework = await fetch(origin + "/api/homework/" + fixture.homeworkId, {headers});
assert.equal(homework.status, 200);
const [submission] = (await homework.json()).submissions;
assert.equal(submission.grade, 85);
assert.equal(submission.text, "x = 5");
assert.deepEqual(submission.links, ["https://example.org/solution"]);
const image = await fetch(origin + fixture.url, {headers});
assert.equal(image.status, 200);
assert.equal(createHash("sha256").update(Buffer.from(await image.arrayBuffer())).digest("hex"), fixture.sha256);
console.log("Persisted account, submission, link, grade and image verified after recreation");
