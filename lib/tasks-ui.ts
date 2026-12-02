export const COLUMNS = [
  { key: "todo", label: "To do" },
  { key: "doing", label: "In progress" },
  { key: "done", label: "Done" },
] as const;

export const PRIORITY_STYLE: Record<string, string> = {
  high: "bg-error-container text-on-error-container",
  medium: "bg-tertiary-container text-on-tertiary-container",
  low: "bg-surface-container-highest text-on-surface-variant",
};

export type TaskCardDTO = {
  id: string;
  title: string;
  status: string;
  priority: string;
  dueDate: string | null; // yyyy-mm-dd
  assignee: string | null;
};

export const fmtDue = (d: string) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: "UTC" });
