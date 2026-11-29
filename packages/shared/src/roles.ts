export const UserRole = {
  CEO: "CEO",
  PRINCIPAL: "PRINCIPAL",
  VICE_PRINCIPAL: "VICE_PRINCIPAL",
  ADMIN: "ADMIN",
  TEACHER: "TEACHER",
  STUDENT: "STUDENT",
  PARENT: "PARENT",
  LIBRARIAN: "LIBRARIAN",
  ACCOUNTS: "ACCOUNTS",
  LAB_STAFF: "LAB_STAFF",
  SUPPORT_STAFF: "SUPPORT_STAFF",
} as const;

export type UserRole = (typeof UserRole)[keyof typeof UserRole];

export const Resource = {
  ANALYTICS: "analytics",
  USERS: "users",
  STUDENTS: "students",
  STAFF: "staff",
  ACADEMICS: "academics",
  TIMETABLE: "timetable",
  ATTENDANCE: "attendance",
  HOMEWORK: "homework",
  EXAMS: "exams",
  CIRCULARS: "circulars",
  LEAVES: "leaves",
  LIBRARY: "library",
  FEES: "fees",
  LABS: "labs",
  AUDIT_LOGS: "audit_logs",
} as const;

export type Resource = (typeof Resource)[keyof typeof Resource];

export const Action = {
  READ: "read",
  CREATE: "create",
  UPDATE: "update",
  DELETE: "delete",
  APPROVE: "approve",
  EXPORT: "export",
} as const;

export type Action = (typeof Action)[keyof typeof Action];

type PermissionMap = Partial<Record<Resource, readonly Action[]>>;

const ALL_ACTIONS: readonly Action[] = [
  Action.READ,
  Action.CREATE,
  Action.UPDATE,
  Action.DELETE,
  Action.APPROVE,
  Action.EXPORT,
];

/**
 * Centralized RBAC permission matrix shared across API, Web, and Mobile.
 * Note: Scoped roles (TEACHER, STUDENT, PARENT) also enforce record-level
 * ownership checks in the API service layer.
 */
export const ROLE_PERMISSIONS: Record<UserRole, PermissionMap> = {
  [UserRole.CEO]: {
    [Resource.ANALYTICS]: ALL_ACTIONS,
    [Resource.USERS]: ALL_ACTIONS,
    [Resource.STUDENTS]: ALL_ACTIONS,
    [Resource.STAFF]: ALL_ACTIONS,
    [Resource.ACADEMICS]: ALL_ACTIONS,
    [Resource.TIMETABLE]: ALL_ACTIONS,
    [Resource.ATTENDANCE]: ALL_ACTIONS,
    [Resource.HOMEWORK]: ALL_ACTIONS,
    [Resource.EXAMS]: ALL_ACTIONS,
    [Resource.CIRCULARS]: ALL_ACTIONS,
    [Resource.LEAVES]: ALL_ACTIONS,
    [Resource.LIBRARY]: ALL_ACTIONS,
    [Resource.FEES]: ALL_ACTIONS,
    [Resource.LABS]: ALL_ACTIONS,
    [Resource.AUDIT_LOGS]: ALL_ACTIONS,
  },
  [UserRole.PRINCIPAL]: {
    [Resource.ANALYTICS]: [Action.READ, Action.EXPORT],
    [Resource.USERS]: [Action.READ, Action.APPROVE, Action.DELETE],
    [Resource.STUDENTS]: [Action.READ, Action.APPROVE, Action.EXPORT, Action.DELETE],
    [Resource.STAFF]: [Action.READ, Action.APPROVE, Action.EXPORT, Action.DELETE],
    [Resource.ACADEMICS]: [Action.READ, Action.APPROVE],
    [Resource.TIMETABLE]: [Action.READ, Action.CREATE, Action.UPDATE, Action.DELETE, Action.APPROVE],
    [Resource.ATTENDANCE]: [Action.READ, Action.UPDATE, Action.EXPORT],
    [Resource.HOMEWORK]: [Action.READ, Action.CREATE, Action.DELETE],
    [Resource.EXAMS]: [Action.READ, Action.CREATE, Action.APPROVE, Action.DELETE, Action.EXPORT],
    [Resource.CIRCULARS]: ALL_ACTIONS,
    [Resource.LEAVES]: [Action.READ, Action.APPROVE],
    [Resource.LIBRARY]: [Action.READ],
    [Resource.FEES]: [Action.READ, Action.EXPORT],
    [Resource.LABS]: [Action.READ],
    [Resource.AUDIT_LOGS]: [Action.READ, Action.EXPORT],
  },
  [UserRole.VICE_PRINCIPAL]: {
    [Resource.ANALYTICS]: [Action.READ, Action.EXPORT],
    [Resource.USERS]: [Action.READ],
    [Resource.STUDENTS]: [Action.READ, Action.EXPORT, Action.DELETE],
    [Resource.STAFF]: [Action.READ, Action.EXPORT, Action.DELETE],
    [Resource.ACADEMICS]: [Action.READ],
    [Resource.TIMETABLE]: [Action.READ, Action.CREATE, Action.UPDATE, Action.DELETE, Action.APPROVE],
    [Resource.ATTENDANCE]: [Action.READ, Action.UPDATE, Action.EXPORT],
    [Resource.HOMEWORK]: [Action.READ, Action.CREATE, Action.DELETE],
    [Resource.EXAMS]: [Action.READ, Action.CREATE, Action.APPROVE, Action.DELETE, Action.EXPORT],
    [Resource.CIRCULARS]: [Action.READ, Action.CREATE, Action.UPDATE, Action.DELETE, Action.APPROVE],
    [Resource.LEAVES]: [Action.READ, Action.APPROVE],
    [Resource.LIBRARY]: [Action.READ],
    [Resource.FEES]: [Action.READ],
    [Resource.LABS]: [Action.READ],
    [Resource.AUDIT_LOGS]: [Action.READ],
  },
  [UserRole.ADMIN]: {
    [Resource.ANALYTICS]: [Action.READ],
    [Resource.USERS]: [Action.READ, Action.CREATE, Action.UPDATE, Action.DELETE],
    [Resource.STUDENTS]: [Action.READ, Action.CREATE, Action.UPDATE, Action.DELETE, Action.EXPORT],
    [Resource.STAFF]: [Action.READ, Action.CREATE, Action.UPDATE, Action.DELETE, Action.EXPORT],
    [Resource.ACADEMICS]: [Action.READ, Action.CREATE, Action.UPDATE],
    [Resource.TIMETABLE]: [Action.READ, Action.CREATE, Action.UPDATE, Action.DELETE],
    [Resource.ATTENDANCE]: [Action.READ, Action.UPDATE, Action.EXPORT],
    [Resource.HOMEWORK]: [Action.READ, Action.CREATE, Action.DELETE],
    [Resource.EXAMS]: [Action.READ, Action.CREATE, Action.DELETE, Action.EXPORT],
    [Resource.CIRCULARS]: [Action.READ, Action.CREATE, Action.UPDATE, Action.DELETE],
    [Resource.LEAVES]: [Action.READ, Action.CREATE],
    [Resource.LIBRARY]: [Action.READ],
    [Resource.FEES]: [Action.READ, Action.EXPORT],
  },
  [UserRole.TEACHER]: {
    [Resource.STUDENTS]: [Action.READ],
    [Resource.ACADEMICS]: [Action.READ],
    [Resource.TIMETABLE]: [Action.READ],
    [Resource.ATTENDANCE]: [Action.READ, Action.CREATE, Action.UPDATE],
    [Resource.HOMEWORK]: [Action.READ, Action.CREATE, Action.UPDATE, Action.DELETE],
    [Resource.EXAMS]: [Action.READ, Action.CREATE, Action.UPDATE],
    [Resource.CIRCULARS]: [Action.READ, Action.CREATE],
    [Resource.LEAVES]: [Action.READ, Action.CREATE, Action.APPROVE],
    [Resource.LIBRARY]: [Action.READ],
  },
  [UserRole.STUDENT]: {
    [Resource.ACADEMICS]: [Action.READ],
    [Resource.TIMETABLE]: [Action.READ],
    [Resource.ATTENDANCE]: [Action.READ],
    [Resource.HOMEWORK]: [Action.READ],
    [Resource.EXAMS]: [Action.READ],
    [Resource.CIRCULARS]: [Action.READ],
    [Resource.LIBRARY]: [Action.READ],
  },
  [UserRole.PARENT]: {
    [Resource.STUDENTS]: [Action.READ],
    [Resource.TIMETABLE]: [Action.READ],
    [Resource.ATTENDANCE]: [Action.READ],
    [Resource.HOMEWORK]: [Action.READ],
    [Resource.EXAMS]: [Action.READ],
    [Resource.CIRCULARS]: [Action.READ],
    [Resource.LEAVES]: [Action.READ, Action.CREATE],
    [Resource.FEES]: [Action.READ],
  },
  [UserRole.LIBRARIAN]: {
    [Resource.STUDENTS]: [Action.READ],
    [Resource.STAFF]: [Action.READ],
    [Resource.CIRCULARS]: [Action.READ],
    [Resource.LEAVES]: [Action.READ, Action.CREATE],
    [Resource.LIBRARY]: ALL_ACTIONS,
  },
  [UserRole.ACCOUNTS]: {
    [Resource.STUDENTS]: [Action.READ],
    [Resource.STAFF]: [Action.READ],
    [Resource.CIRCULARS]: [Action.READ],
    [Resource.LEAVES]: [Action.READ, Action.CREATE],
    [Resource.FEES]: ALL_ACTIONS,
  },
  [UserRole.LAB_STAFF]: {
    [Resource.TIMETABLE]: [Action.READ],
    [Resource.CIRCULARS]: [Action.READ],
    [Resource.LEAVES]: [Action.READ, Action.CREATE],
    [Resource.LABS]: ALL_ACTIONS,
  },
  [UserRole.SUPPORT_STAFF]: {
    [Resource.CIRCULARS]: [Action.READ],
    [Resource.LEAVES]: [Action.READ, Action.CREATE],
    [Resource.LABS]: [Action.READ, Action.UPDATE],
  },
};

export function hasPermission(
  role: UserRole,
  resource: Resource,
  action: Action
): boolean {
  const allowed = ROLE_PERMISSIONS[role]?.[resource];
  return Boolean(allowed?.includes(action));
}
