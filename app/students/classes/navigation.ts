export const dashboardClassTimelineId = "class-timeline";
export const dashboardClassFormSearch = "?from=dashboard";

export function getClassFormReturnHref(studentId: string, fromDashboard: boolean) {
  return fromDashboard
    ? `/#${dashboardClassTimelineId}`
    : `/students/${studentId}`;
}

function getClassFormBase(studentId: string, fromDashboard: boolean) {
  const pathId = encodeURIComponent(studentId);
  return fromDashboard ? `/schedule/${pathId}/classes` : `/students/${pathId}/classes`;
}

export function getClassAddHref(studentId: string, fromDashboard: boolean) {
  return `${getClassFormBase(studentId, fromDashboard)}/add${fromDashboard ? dashboardClassFormSearch : ""}`;
}

export function getClassEditHref(studentId: string, classId: string, fromDashboard: boolean) {
  return `${getClassFormBase(studentId, fromDashboard)}/${encodeURIComponent(classId)}/edit${fromDashboard ? dashboardClassFormSearch : ""}`;
}
