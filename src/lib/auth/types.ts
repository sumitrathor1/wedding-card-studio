export const ALL_ADMIN_MODULES = [
  "guests",
  "invitations",
  "events",
  "barat",
  "vendors",
  "dj_lighting_decor",
  "venue",
  "catering",
  "photography",
  "travel",
  "expenses",
  "tasks",
  "rsvp",
  "reports",
  "website",
] as const;

export type AdminModule = (typeof ALL_ADMIN_MODULES)[number];
export type UserRole = "SUPER_ADMIN" | "ADMIN";

export interface AuthenticatedUser {
  id: string;
  name: string;
  phone: string;
  role: UserRole;
  permissions: Record<
    string,
    { canView: boolean; canEdit: boolean; canDelete: boolean }
  >;
}
