import { limit, saved } from "../testing/storage.ts";
import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { OLD_STORE_KEY, STORE_KEY } from "../../app.ts";
import { makeBackup, readBackup } from "../backup/file.ts";
import { backupDue, useDevice } from "../device.ts";
import { sampleProfile } from "./sample.ts";
import { useFitness } from "./store.ts";

const store = () => useFitness.getState();
const profile = (name: string) => ({ ...sampleProfile(new Date()), name });
const ride = (patch = {}) => ({ source: "peloton" as const, type: "cycling" as const, at: new Date(Date.now() - 36e5).toISOString(), minutes: 30, calories: 300, effort: "moderate" as const, ...patch });

/** What the app looks like after it's closed and opened again. */
async function reopen() {
  const text = saved.get(STORE_KEY);
  useFitness.setState({ ...useFitness.getInitialState(), personId: "fresh", people: [] });
  if (text) saved.set(STORE_KEY, text);
  else saved.delete(STORE_KEY);
  await useFitness.persist.rehydrate();
}

function finishOne() {
  const entry = store().active!.entries[0]!;
  store().toggleSet(entry.exerciseId, entry.sets.at(-1)!.id);
  store().finishSession();
}

function pair() {
  store().completeOnboarding(profile("Alex"));
  const alex = store().personId;
  assert.equal(store().addPerson(), true);
  store().completeOnboarding({ ...profile("Sam"), goal: "strength", bodyWeightLb: 140 });
  return { alex, sam: store().personId };
}

beforeEach(() => {
  limit.bytes = Infinity;
  useDevice.setState({ saveFailed: false, unsaved: 0, lastBackupAt: null, snoozeUntil: null, remindDays: 7 });
  useFitness.setState({ ...useFitness.getInitialState(), personId: crypto.randomUUID(), people: [] });
  saved.clear();
});

describe("two people on one phone", () => {
  it("keeps plans, history, injuries, rides and body weight apart", async () => {
    const { alex, sam } = pair();
    finishOne();
    store().logBody(141);
    store().logInjury({ region: "knee", side: "left", onset: "outside", phase: "careful", pain: 3, note: "" });
    store().saveCardio(ride());
    assert.equal(store().switchPerson(alex), true);
    assert.equal(store().profile!.name, "Alex");
    assert.deepEqual([store().history.length, store().injuries.length, store().cardio.length, store().bodyLog.length], [0, 0, 0, 0]);
    assert.notEqual(store().profile!.goal, "strength");
    finishOne();
    finishOne2();
    await reopen();
    assert.equal(store().personId, alex);
    assert.equal(store().history.length, 2);
    assert.equal(store().switchPerson(sam), true);
    assert.deepEqual([store().history.length, store().injuries.length, store().cardio.length, store().profile!.bodyWeightLb], [1, 1, 1, 141]);
    assert.deepEqual(store().people.map((person) => person.name), ["Alex", "Sam"]);
  });

  it("keeps a session going for each of them", () => {
    const { alex, sam } = pair();
    store().startSession();
    const hers = store().active!.id;
    store().switchPerson(alex);
    store().startSession();
    assert.notEqual(store().active!.id, hers);
    store().switchPerson(sam);
    assert.equal(store().active!.id, hers);
    assert.equal(store().active!.status, "active");
  });

  it("saves a class to the other person, and moves one logged under the wrong name", () => {
    const { alex, sam } = pair();
    assert.equal(store().saveCardio(ride(), undefined, alex), true);
    assert.equal(store().cardio.length, 0);
    store().saveCardio(ride({ calories: 111 }));
    const wrong = store().cardio[0]!;
    assert.equal(store().saveCardio({ ...ride({ calories: 111 }), at: wrong.at }, wrong.id, alex), true);
    assert.equal(store().cardio.length, 0);
    store().switchPerson(alex);
    assert.deepEqual(store().cardio.map((log) => log.calories).sort(), [111, 300]);
    store().switchPerson(sam);
    assert.equal(store().cardio.length, 0);
  });

  it("erases one person and leaves the other", () => {
    const { alex, sam } = pair();
    finishOne();
    store().removePerson(sam);
    assert.equal(store().personId, alex);
    assert.deepEqual(store().people.map((person) => person.name), ["Alex"]);
    assert.equal([...saved.keys()].some((key) => key.includes(sam)), false);
    assert.equal([...saved.values()].some((text) => text.includes("Sam")), false);
  });

  it("changes nothing when the browser is out of space", () => {
    const { alex, sam } = pair();
    finishOne();
    limit.bytes = 10;
    assert.equal(store().switchPerson(alex), false);
    assert.equal(store().personId, sam);
    assert.equal(store().history.length, 1);
    assert.equal(store().addPerson(), false);
    assert.equal(store().personId, sam);
    store().logBody(150);
    assert.equal(useDevice.getState().saveFailed, true);
    limit.bytes = Infinity;
    store().logBody(151);
    assert.equal(useDevice.getState().saveFailed, false);
    assert.equal(store().switchPerson(alex), true);
  });
});

function finishOne2() {
  store().planSession();
  finishOne();
}

/** The shape the app saved before profiles, under its old name. */
function oldLog(name = "") {
  const history = [{ id: "w1", status: "done", focus: "upper", title: "Upper", reason: "", deload: false, createdAt: "2026-12-20T12:00:00Z", finishedAt: "2026-12-20T13:00:00Z", entries: [{ exerciseId: "bb-bench", targetReps: 8, sets: [{ id: "s", weightLb: 135, reps: 8, warmup: false, completed: true, restSec: 90 }] }], prs: [] }];
  const cardio = [{ id: "c1", source: "peloton", type: "cycling", at: "2026-12-21T12:00:00Z", minutes: 45, calories: 400, effort: "hard", createdAt: "2026-12-21T13:00:00Z" }];
  return { profile: profile(name), history, active: null, bodyLog: [{ at: "2026-12-20T12:00:00Z", weightLb: 180 }], customExercises: [], injuries: [], cardio, dismissedChecks: [], holds: [], calendarEvents: [{ title: "x", start: "a", end: "b", allDay: true }], muted: true };
}

describe("older logs", () => {
  it("opens a log saved under the old name, as the first person", async () => {
    const text = JSON.stringify({ state: { ...oldLog("Alex"), summaryId: null, nonce: 3 }, version: 0 });
    saved.set(OLD_STORE_KEY, text);
    await reopen();
    assert.equal(store().history.length, 1);
    assert.equal(store().cardio[0]!.calories, 400);
    assert.deepEqual(store().people.map((person) => person.name), ["Alex"]);
    store().logBody(181);
    assert.ok(saved.has(STORE_KEY));
    assert.equal(saved.get(OLD_STORE_KEY), text);
  });

  it("brings in an old backup file on a new phone", async () => {
    const list = readBackup(JSON.parse(JSON.stringify(oldLog("Alex"))))!;
    assert.equal(store().importPeople(list.map((person) => ({ person, into: "new" }))), true);
    await reopen();
    assert.equal(store().profile!.name, "Alex");
    assert.equal(store().history[0]!.entries[0]!.sets[0]!.weightLb, 135);
    assert.equal(store().bodyLog.length, 1);
    assert.equal(store().people.length, 1);
  });

  it("brings in a backup from before rides and injuries", () => {
    const { profile: owner, history, bodyLog } = oldLog();
    const [person] = readBackup({ app: "caliber", version: 1, profile: owner, history, active: null, bodyLog, customExercises: [] })!;
    assert.deepEqual([person!.data.cardio, person!.data.injuries], [[], []]);
  });

  it("refuses a file that isn't a backup, or has one damaged log in it", () => {
    for (const bad of [null, 5, {}, { people: [] }, { history: "x" }, { people: [{ id: "a", name: "A", data: { history: 4 } }] }]) assert.equal(readBackup(bad), null);
    pair();
    const file = JSON.parse(JSON.stringify(makeBackup(store())));
    file.people[1].data.history = "broken";
    assert.equal(readBackup(file), null);
  });
});

describe("backups", () => {
  it("holds everyone, and puts each log back where it came from", () => {
    const { alex, sam } = pair();
    finishOne();
    const file = JSON.parse(JSON.stringify(makeBackup(store())));
    assert.deepEqual(file.people.map((person: { name: string }) => person.name), ["Alex", "Sam"]);
    store().removePerson(sam);
    store().removePerson(alex);
    assert.equal(store().profile, null);
    const list = readBackup(file)!;
    assert.equal(store().importPeople(list.map((person) => ({ person, into: "new" }))), true);
    assert.equal(store().personId, alex);
    assert.equal(store().people.length, 2);
    store().switchPerson(sam);
    assert.equal(store().history.length, 1);
  });

  it("replaces only the person picked", () => {
    const { alex, sam } = pair();
    finishOne();
    const [person] = readBackup(oldLog("Alex"))!;
    assert.equal(store().importPeople([{ person: person!, into: alex }]), true);
    assert.equal(store().personId, sam);
    assert.equal(store().history.length, 1);
    store().switchPerson(alex);
    assert.equal(store().history[0]!.id, "w1");
    assert.equal(store().people.length, 2);
  });

  it("adds a log beside the ones already there, even with an id that's taken", () => {
    const { alex } = pair();
    const file = makeBackup(store());
    store().importPeople([{ person: file.people[0]!, into: "new" }]);
    assert.equal(store().people.length, 3);
    assert.equal(new Set(store().people.map((person) => person.id)).size, 3);
    assert.equal(store().switchPerson(alex), true);
  });

  it("reminds only when there's something new, and stays quiet when told to", () => {
    const now = new Date();
    const old = new Date(now.getTime() - 8 * 864e5).toISOString();
    const base = { lastBackupAt: old, unsaved: 1, remindDays: 7, snoozeUntil: null };
    assert.equal(backupDue(base, now), true);
    assert.equal(backupDue({ ...base, unsaved: 0 }, now), false);
    assert.equal(backupDue({ ...base, remindDays: 0 }, now), false);
    assert.equal(backupDue({ ...base, remindDays: 30 }, now), false);
    assert.equal(backupDue({ ...base, snoozeUntil: new Date(now.getTime() + 1000).toISOString() }, now), false);
    assert.equal(backupDue({ ...base, lastBackupAt: null, unsaved: 2 }, now), false);
    assert.equal(backupDue({ ...base, lastBackupAt: null, unsaved: 3 }, now), true);
  });

  it("counts what's new, and clears the count after a backup", () => {
    pair();
    finishOne();
    store().saveCardio(ride());
    assert.equal(useDevice.getState().unsaved, 2);
    useDevice.getState().noteBackup();
    assert.equal(useDevice.getState().unsaved, 0);
  });
});
