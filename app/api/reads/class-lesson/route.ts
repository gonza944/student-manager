import { getClassLessonAction } from "@/app/students/classes/lesson-actions";
import { createReadRoute } from "@/lib/reads/route";

export const POST = createReadRoute(getClassLessonAction);
