import { getClassAvailabilityAction } from "@/app/students/classes/query-actions";
import { createReadRoute } from "@/lib/reads/route";

export const POST = createReadRoute(getClassAvailabilityAction);
