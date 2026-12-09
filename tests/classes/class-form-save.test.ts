import assert from "node:assert/strict";
import test from "node:test";

import { saveClassFormChanges } from "../../lib/classes/class-form-save";

test("saves only the sections that have changes", async () => {
  const changedClass = await saveClassFormChanges({
    classId: "existing",
    saveClass: async () => ({ id: "existing", chargeMinor: 6000 }),
  });
  assert.deepEqual(changedClass, {
    classResult: { status: "fulfilled", value: { id: "existing", chargeMinor: 6000 } },
    lessonResult: null,
  });

  const changedLesson = await saveClassFormChanges({
    classId: "existing",
    saveLesson: async (id) => ({ id, readiness: "published" }),
  });
  assert.deepEqual(changedLesson, {
    classResult: null,
    lessonResult: { status: "fulfilled", value: { id: "existing", readiness: "published" } },
  });
});

test("reports each existing class and lesson result independently", async () => {
  const failure = new Error("write failed");
  const fail = async () => { throw failure; };
  const savedClass = { id: "existing" };
  const savedLesson = { title: "Travel" };
  assert.deepEqual(await saveClassFormChanges({
    classId: savedClass.id,
    saveClass: fail,
    saveLesson: async () => savedLesson,
  }), {
    classResult: { status: "rejected", reason: failure },
    lessonResult: { status: "fulfilled", value: savedLesson },
  });
  assert.deepEqual(await saveClassFormChanges({
    classId: savedClass.id,
    saveClass: async () => savedClass,
    saveLesson: fail,
  }), {
    classResult: { status: "fulfilled", value: savedClass },
    lessonResult: { status: "rejected", reason: failure },
  });
});

test("creates the class first and provides its ID for a lesson retry", async () => {
  const failure = new Error("lesson could not save");
  const first = await saveClassFormChanges({
    saveClass: async () => ({ id: "new-class" }),
    saveLesson: async (classId) => {
      assert.equal(classId, "new-class");
      throw failure;
    },
  });
  assert.deepEqual(first.classResult, { status: "fulfilled", value: { id: "new-class" } });
  assert.deepEqual(first.lessonResult, { status: "rejected", reason: failure });

  const unavailableClass = await saveClassFormChanges({
    saveClass: async () => { throw failure; },
    saveLesson: async () => assert.fail("lesson write requires a saved class"),
  });
  assert.deepEqual(unavailableClass.classResult, { status: "rejected", reason: failure });
  assert.equal(unavailableClass.lessonResult, null);
});
