import { sql } from "drizzle-orm";
import {
  boolean,
  date,
  doublePrecision,
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

export const roleEnum = pgEnum("role", ["employee", "admin"]);

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(),
  role: roleEnum("role").notNull().default("employee"),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Login sessions. `id` is the SHA-256 of the cookie token, never the token itself. */
export const sessions = pgTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export const eventTypeEnum = pgEnum("time_event_type", [
  "check_in",
  "break_start",
  "break_end",
  "check_out",
]);

/**
 * Append-only log of every button press. The user's current state is the type of
 * their latest event. `seq` is a per-user counter: each action inserts `seq = last + 1`,
 * so the unique (user_id, seq) constraint rejects double taps and concurrent presses.
 * `sessionId` groups the events from one check-in to its check-out.
 */
export const timeEvents = pgTable(
  "time_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    seq: integer("seq").notNull(),
    sessionId: uuid("session_id").notNull(),
    /** Asia/Bangkok calendar date of the session's check-in. */
    workDate: date("work_date").notNull(),
    type: eventTypeEnum("type").notNull(),
    /** Server time; the phone's clock is never trusted. */
    at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
    lat: doublePrecision("lat").notNull(),
    lng: doublePrecision("lng").notNull(),
    accuracy: doublePrecision("accuracy"),
    userAgent: text("user_agent"),
  },
  (t) => [
    unique("time_events_user_seq_uq").on(t.userId, t.seq),
    index("time_events_user_date_idx").on(t.userId, t.workDate),
    index("time_events_date_idx").on(t.workDate),
  ],
);

export const leaveTypes = pgTable("leave_types", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  /** Days per year. NULL = no limit. */
  defaultQuota: numeric("default_quota", { precision: 5, scale: 1, mode: "number" }),
  sortOrder: integer("sort_order").notNull().default(0),
  active: boolean("active").notNull().default(true),
});

/** Per-person, per-year override of a leave type's default quota. */
export const leaveQuotas = pgTable(
  "leave_quotas",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    leaveTypeId: integer("leave_type_id")
      .notNull()
      .references(() => leaveTypes.id, { onDelete: "cascade" }),
    year: integer("year").notNull(),
    quota: numeric("quota", { precision: 5, scale: 1, mode: "number" }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.leaveTypeId, t.year] })],
);

export const leaveStatusEnum = pgEnum("leave_status", [
  "pending",
  "approved",
  "rejected",
  "cancelled",
]);

export const halfDayEnum = pgEnum("half_day", ["am", "pm"]);

export const leaveRequests = pgTable(
  "leave_requests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    leaveTypeId: integer("leave_type_id")
      .notNull()
      .references(() => leaveTypes.id),
    startDate: date("start_date").notNull(),
    endDate: date("end_date").notNull(),
    /** Set only for a single-day request that covers half the day. */
    halfDay: halfDayEnum("half_day"),
    /** Working days charged against the quota, computed when the request is made. */
    days: numeric("days", { precision: 5, scale: 1, mode: "number" }).notNull(),
    reason: text("reason").notNull(),
    status: leaveStatusEnum("status").notNull().default("pending"),
    reviewedBy: uuid("reviewed_by").references(() => users.id),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    reviewNote: text("review_note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("leave_requests_user_idx").on(t.userId, t.startDate),
    index("leave_requests_pending_idx").on(t.status).where(sql`${t.status} = 'pending'`),
  ],
);

export type User = typeof users.$inferSelect;
export type TimeEvent = typeof timeEvents.$inferSelect;
export type EventType = (typeof eventTypeEnum.enumValues)[number];
export type LeaveRequest = typeof leaveRequests.$inferSelect;
export type LeaveType = typeof leaveTypes.$inferSelect;
