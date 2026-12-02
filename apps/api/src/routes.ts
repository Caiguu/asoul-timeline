// 共享路由创建函数，兼容本地 bun:sqlite 和远程 libsql (Turso)
import { Hono } from "hono";
import { cors } from "hono/cors";
import { eq, ne, desc, and, gte, gt, lt } from "drizzle-orm";
import { accounts, dynamics, liveSchedules, scheduleNotices } from "@asoul-timeline/db";
import { getLiveStatus } from "./live-status";

export function createApp(db: any) {
  const app = new Hono();
  // 同场取消可能同时命中预约与日程表，保留一份取消展示。
  function visibleSchedules(rows: any[]) {
    return rows.filter(s => s.status !== "superseded").filter((s, index, all) =>
      s.status !== "cancelled" || !all.slice(0, index).some(other =>
        other.status === "cancelled" && other.liveTime === s.liveTime
        && (other.participants ?? [{ uid: other.uid }]).some((p: any) =>
          (s.participants ?? [{ uid: s.uid }]).some((q: any) => q.uid === p.uid))));
  }
  async function timelineItems(rows: any[]) {
    const schedules = visibleSchedules(await db.select().from(liveSchedules).all());
    const notices = await db.select().from(scheduleNotices).all();
    return rows.map(({ raw, ...item }) => ({ ...item,
      scheduleNotice: notices.find((n: any) => n.dynamicId === item.id)?.payload ?? null,
      resolvedSchedules: schedules.filter((s: any) => s.dynamicId === item.id && s.status !== "superseded")
        .map((s: any) => ({ title: s.title, liveTime: s.liveTime, liveType: s.liveType,
          participants: s.participants ?? [], liveRoomUrl: s.liveRoomUrl, status: s.status })),
    }));
  }

  app.use("/api/*", cors());
  app.use("/api/*", async (c, next) => {
    c.header("Cache-Control", "no-cache, no-store, must-revalidate");
    await next();
  });

  app.get("/api/health", (c) => c.json({ ok: true, time: Date.now() }));

  app.get("/api/share-image", async c => {
    let url: URL;
    try { url = new URL(c.req.query("url") ?? ""); } catch { return c.text("Invalid URL", 400); }
    if (url.protocol !== "https:" || !/(^|\.)hdslb\.com$/.test(url.hostname) || url.port || url.username || url.password) return c.text("Unsupported image host", 400);
    try {
      const res = await fetch(url.toString(), { redirect: "error", signal: AbortSignal.timeout(12000) });
      const type = res.headers.get("content-type") ?? "";
      if (!res.ok || !/^image\/(jpeg|png|webp|gif|avif)(;|$)/i.test(type)) return c.text("Image unavailable", 502);
      if (Number(res.headers.get("content-length") ?? 0) > 10 * 1024 * 1024) return c.text("Image too large", 413);
      const bytes = await res.arrayBuffer();
      if (bytes.byteLength > 10 * 1024 * 1024) return c.text("Image too large", 413);
      return new Response(bytes, { headers: { "Content-Type": type, "Cache-Control": "public, max-age=86400" } });
    } catch { return c.text("Image unavailable", 502); }
  });

  app.get("/api/accounts", async (c) => {
    const rows = await db.select().from(accounts).all();
    return c.json({ accounts: rows });
  });

  app.get("/api/timeline", async (c) => {
    const cursor = Number(c.req.query("cursor") ?? 0);
    const limit = Math.min(Number(c.req.query("limit") ?? 20), 50);

    const conds: any[] = [];
    if (cursor) conds.push(lt(dynamics.createdAt, cursor));

    const rows = await db
      .select()
      .from(dynamics)
      .where(and(...conds))
      .orderBy(desc(dynamics.createdAt))
      .limit(limit)
      .all();

    const items = await timelineItems(rows);

    const nextCursor =
      items.length === limit && items.length > 0
        ? String(items[items.length - 1].createdAt)
        : null;

    return c.json({ items, nextCursor });
  });

  // 轮询接口：返回 since 时间戳之后的动态（供 QQ/微信等机器人轮询使用）
// 用法：GET /api/dynamics/recent?since=<毫秒时间戳>&limit=20
//   首次调用不带 since → 返回最新动态并记住返回的 latest 时间戳
//   之后每次带上一次响应中的 latest 作为 since → 只拿到增量
//   可选 uid=<uid> 只看某个成员；type=live_reserve 只看直播预约
app.get("/api/dynamics/recent", async (c) => {
    const since = Number(c.req.query("since") ?? 0);
    const uid = Number(c.req.query("uid") ?? 0);
    const type = c.req.query("type") ?? "";
    const limit = Math.min(Number(c.req.query("limit") ?? 20), 50);

    const conds: any[] = [];
    if (since > 0) conds.push(gt(dynamics.createdAt, since));
    if (uid) conds.push(eq(dynamics.uid, uid));
    if (type && ["normal", "live_reserve", "live_notice"].includes(type)) {
      conds.push(eq(dynamics.type, type as any));
    }

    const rows = await db
      .select()
      .from(dynamics)
      .where(conds.length ? and(...conds) : undefined)
      .orderBy(desc(dynamics.createdAt))
      .limit(limit)
      .all();

    const items = await timelineItems(rows);
    const latest = items.length > 0 ? items[0].createdAt : since > 0 ? since : Date.now();

    return c.json({
      items,
      latest,            // 把它存下来，下次作为 since 传回来即可
      count: items.length,
      hasMore: rows.length === limit,
    });
  });

  const scheduleFields = {
    id: liveSchedules.id,
    dynamicId: liveSchedules.dynamicId,
    uid: liveSchedules.uid,
    rid: liveSchedules.rid,
    title: liveSchedules.title,
    liveTime: liveSchedules.liveTime,
    status: liveSchedules.status,
    createdAt: liveSchedules.createdAt,
    authorName: dynamics.authorName,
    authorFace: dynamics.authorFace,
    dynamicUrl: dynamics.dynamicUrl,
    liveType: liveSchedules.liveType,
    participants: liveSchedules.participants,
    liveRoomUrl: liveSchedules.liveRoomUrl,
    source: liveSchedules.source,
  };

  app.get("/api/calendar", async (c) => {
    const month = c.req.query("month");
    const date = c.req.query("date");

    let start: number;
    let end: number;

    if (month) {
      const [y, m] = month.split("-").map(Number);
      start = new Date(y, m - 1, 1).getTime();
      end = new Date(y, m, 1).getTime();
    } else if (date) {
      const [y, m, d] = date.split("-").map(Number);
      start = new Date(y, m - 1, d).getTime();
      end = new Date(y, m - 1, d + 1).getTime();
    } else {
      return c.json({ error: "need month or date query" }, 400);
    }

    const schedules = await db
      .select(scheduleFields)
      .from(liveSchedules)
      .leftJoin(dynamics, eq(liveSchedules.dynamicId, dynamics.id))
      .where(and(ne(liveSchedules.status, "superseded"), gte(liveSchedules.liveTime, start), lt(liveSchedules.liveTime, end)))
      .orderBy(liveSchedules.liveTime)
      .all();

    return c.json({ schedules: visibleSchedules(schedules) });
  });

  app.get("/api/calendar/upcoming", async (c) => {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const weekLater = todayStart + 7 * 24 * 60 * 60 * 1000;

    const schedules = await db
      .select(scheduleFields)
      .from(liveSchedules)
      .leftJoin(dynamics, eq(liveSchedules.dynamicId, dynamics.id))
      .where(and(ne(liveSchedules.status, "superseded"), gte(liveSchedules.liveTime, todayStart), lt(liveSchedules.liveTime, weekLater)))
      .orderBy(liveSchedules.liveTime)
      .all();

    return c.json({ schedules: visibleSchedules(schedules) });
  });

  app.get("/api/calendar/ics", async (c) => {
    const now = Date.now();
    const threeMonthsAgo = now - 90 * 24 * 60 * 60 * 1000;
    const yearLater = now + 365 * 24 * 60 * 60 * 1000;

    const rows = await db
      .select(scheduleFields)
      .from(liveSchedules)
      .leftJoin(dynamics, eq(liveSchedules.dynamicId, dynamics.id))
      .where(and(ne(liveSchedules.status, "superseded"), gte(liveSchedules.liveTime, threeMonthsAgo), lt(liveSchedules.liveTime, yearLater)))
      .orderBy(liveSchedules.liveTime)
      .all();

    const lines: string[] = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//A-SOUL Timeline//CN",
      "CALSCALE:GREGORIAN",
      "METHOD:PUBLISH",
      "X-WR-CALNAME:A-SOUL 直播日历",
      "X-WR-CALDESC:A-SOUL女团直播日程 - 自动生成",
    ];

    for (const s of visibleSchedules(rows)) {
      const start = new Date(s.liveTime);
      const end = new Date(start.getTime() + 2 * 60 * 60 * 1000);

      const formatDT = (d: Date) =>
        d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

      const parts = s.participants as any[] | null;
      const authorName = s.authorName ?? parts?.[0]?.name ?? "A-SOUL";
      const participants = parts ? parts.map((p: any) => p.name).join(" + ") : authorName;
      const shortTitle = s.title.replace(/^直播预约：/, "").replace(/^【.+?】/, "").trim();
      const title = `${participants} - ${shortTitle}`;
      const url = s.liveRoomUrl ?? s.dynamicUrl ?? "";
      const desc = [
        `参与成员：${participants}`,
        url ? `直播间：${url}` : "",
        s.source === "schedule" ? "来源：日程表" : "来源：直播预约",
      ].filter(Boolean).join("\\n");

      const vevent = [
        "BEGIN:VEVENT",
        `DTSTART:${formatDT(start)}`,
        `DTEND:${formatDT(end)}`,
        `SUMMARY:${title}`,
        `DESCRIPTION:${desc}`,
      ];
      if (url) vevent.push(`URL:${url}`);
      if (s.status === "cancelled") vevent.push("STATUS:CANCELLED");
      vevent.push(`UID:${s.rid}@asoul-timeline`);
      vevent.push("END:VEVENT");
      lines.push(...vevent);
    }

    lines.push("END:VCALENDAR");

    return new Response(lines.join("\r\n"), {
      headers: {
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": 'attachment; filename="asoul_schedule.ics"',
      },
    });
  });

  app.get("/api/dynamic/:id", async (c) => {
    const id = c.req.param("id");
    const item = await db.select().from(dynamics).where(eq(dynamics.id, id)).get();
    if (!item) return c.json({ error: "not found" }, 404);
    return c.json({ item: (await timelineItems([item]))[0] });
  });
app.get("/api/live-status", async (c) => {
    const members = await getLiveStatus(db);
    return c.json({ members });
  });

  return app;
}
