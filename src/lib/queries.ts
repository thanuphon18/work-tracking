import "server-only";
import { and, asc, desc, eq, gte, inArray, lte, ne, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { leaveQuotas, leaveRequests, leaveTypes, timeEvents, users, type TimeEvent } from "@/db/schema";

export async function getLastEvent(userId: string): Promise<TimeEvent | null> {
  const db = await getDb();
  const [row] = await db
    .select()
    .from(timeEvents)
    .where(eq(timeEvents.userId, userId))
    .orderBy(desc(timeEvents.seq))
    .limit(1);
  return row ?? null;
}

export async function getSessionEvents(userId: string, sessionId: string): Promise<TimeEvent[]> {
  const db = await getDb();
  return db
    .select()
    .from(timeEvents)
    .where(and(eq(timeEvents.userId, userId), eq(timeEvents.sessionId, sessionId)))
    .orderBy(asc(timeEvents.seq));
}

/** Events of sessions that started between start and end (YYYY-MM-DD, inclusive). */
export async function getEventsInRange(userId: string, start: string, end: string): Promise<TimeEvent[]> {
  const db = await getDb();
  return db
    .select()
    .from(timeEvents)
    .where(and(eq(timeEvents.userId, userId), gte(timeEvents.workDate, start), lte(timeEvents.workDate, end)))
    .orderBy(asc(timeEvents.seq));
}

/** Groups events by session, newest session first. */
export function groupBySession(events: TimeEvent[]): { sessionId: string; workDate: string; events: TimeEvent[] }[] {
  const map = new Map<string, { sessionId: string; workDate: string; events: TimeEvent[] }>();
  for (const e of events) {
    let g = map.get(e.sessionId);
    if (!g) {
      g = { sessionId: e.sessionId, workDate: e.workDate, events: [] };
      map.set(e.sessionId, g);
    }
    g.events.push(e);
  }
  return [...map.values()].sort((a, b) => b.events[0].seq - a.events[0].seq);
}

export type LeaveBalance = {
  leaveTypeId: number;
  name: string;
  /** null = no limit */
  quota: number | null;
  used: number;
  pending: number;
  /** null = no limit */
  remaining: number | null;
};

/**
 * Balance per active leave type for a calendar year. Requests are counted in the year
 * of their start date (a request may not span two years).
 */
export async function getLeaveBalances(userIds: string[], year: number): Promise<Map<string, LeaveBalance[]>> {
  const result = new Map<string, LeaveBalance[]>();
  if (userIds.length === 0) return result;
  const db = await getDb();
  const from = `${year}-01-01`;
  const to = `${year}-12-31`;

  const [types, overrides, totals] = await Promise.all([
    db.select().from(leaveTypes).where(eq(leaveTypes.active, true)).orderBy(asc(leaveTypes.sortOrder), asc(leaveTypes.id)),
    db
      .select()
      .from(leaveQuotas)
      .where(and(inArray(leaveQuotas.userId, userIds), eq(leaveQuotas.year, year))),
    db
      .select({
        userId: leaveRequests.userId,
        leaveTypeId: leaveRequests.leaveTypeId,
        status: leaveRequests.status,
        days: sql<string>`sum(${leaveRequests.days})`,
      })
      .from(leaveRequests)
      .where(
        and(
          inArray(leaveRequests.userId, userIds),
          inArray(leaveRequests.status, ["approved", "pending"]),
          gte(leaveRequests.startDate, from),
          lte(leaveRequests.startDate, to),
        ),
      )
      .groupBy(leaveRequests.userId, leaveRequests.leaveTypeId, leaveRequests.status),
  ]);

  for (const userId of userIds) {
    result.set(
      userId,
      types.map((t) => {
        const override = overrides.find((o) => o.userId === userId && o.leaveTypeId === t.id);
        const quota = override ? override.quota : t.defaultQuota;
        const sum = (status: string) =>
          Number(totals.find((r) => r.userId === userId && r.leaveTypeId === t.id && r.status === status)?.days ?? 0);
        const used = sum("approved");
        const pending = sum("pending");
        return {
          leaveTypeId: t.id,
          name: t.name,
          quota,
          used,
          pending,
          remaining: quota === null ? null : quota - used,
        };
      }),
    );
  }
  return result;
}

/** Approved leave covering the given day, if any. */
export async function getApprovedLeaveOn(userId: string, day: string) {
  const db = await getDb();
  const [row] = await db
    .select({ halfDay: leaveRequests.halfDay, typeName: leaveTypes.name })
    .from(leaveRequests)
    .innerJoin(leaveTypes, eq(leaveTypes.id, leaveRequests.leaveTypeId))
    .where(
      and(
        eq(leaveRequests.userId, userId),
        eq(leaveRequests.status, "approved"),
        lte(leaveRequests.startDate, day),
        gte(leaveRequests.endDate, day),
      ),
    )
    .limit(1);
  return row ?? null;
}

/** Whether a new request would overlap an existing pending/approved one. */
export async function hasOverlappingLeave(userId: string, start: string, end: string, excludeId?: string) {
  const db = await getDb();
  const conds = [
    eq(leaveRequests.userId, userId),
    inArray(leaveRequests.status, ["pending", "approved"]),
    lte(leaveRequests.startDate, end),
    gte(leaveRequests.endDate, start),
  ];
  if (excludeId) conds.push(ne(leaveRequests.id, excludeId));
  const rows = await db
    .select({ id: leaveRequests.id })
    .from(leaveRequests)
    .where(and(...conds))
    .limit(1);
  return rows.length > 0;
}

export async function getActiveUsers() {
  const db = await getDb();
  return db
    .select({ id: users.id, name: users.name, email: users.email, role: users.role })
    .from(users)
    .where(eq(users.active, true))
    .orderBy(asc(users.name));
}
