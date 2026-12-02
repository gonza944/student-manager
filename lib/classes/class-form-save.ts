async function settle<T>(write: () => Promise<T>): Promise<PromiseSettledResult<T>> {
  try {
    return { status: "fulfilled", value: await write() };
  } catch (reason) {
    return { status: "rejected", reason };
  }
}

export async function saveClassFormChanges<Class extends { id: string }, Lesson>({
  classId,
  saveClass,
  saveLesson,
}: {
  classId?: string;
  saveClass?: () => Promise<Class>;
  saveLesson?: (classId: string) => Promise<Lesson>;
}) {
  const classWrite = saveClass ? settle(saveClass) : null;
  if (classId) {
    const [classResult, lessonResult] = await Promise.all([
      classWrite,
      saveLesson ? settle(() => saveLesson(classId)) : null,
    ]);
    return { classResult, lessonResult };
  }

  const classResult = await classWrite;
  const lessonResult = saveLesson && classResult?.status === "fulfilled"
    ? await settle(() => saveLesson(classResult.value.id))
    : null;
  return { classResult, lessonResult };
}
