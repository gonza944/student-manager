import { listStudentRatesAction } from "@/app/students/actions";
import { createReadRoute } from "@/lib/reads/route";

export const POST = createReadRoute(listStudentRatesAction);
