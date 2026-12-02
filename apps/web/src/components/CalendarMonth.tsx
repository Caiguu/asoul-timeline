import { createSignal, createEffect, onCleanup, onMount, createMemo, For, Show } from "solid-js";
import type { LiveSchedule, ScheduleParticipant } from "@asoul-timeline/shared";
import { apiUrl } from "../api";

const WEEKDAYS = ["日", "一", "二", "三", "四", "五", "六"];
const ACCOUNT_COLORS: Record<number, string> = {
  703007996: "#FC966E",
  672328094: "#E799B0",
  672353429: "#DB7D74",
  672342685: "#576690",
};
const ACCOUNT_AVATARS: Record<number, string> = {};

const LIVE_TYPE_LABELS: Record<string, string> = {
  single: "单播",
  dual: "双播",
  group: "团播",
};

function colorForUid(uid: number): string {
  return ACCOUNT_COLORS[uid] ?? "#888";
}

function primaryUid(s: LiveSchedule): number {
  if (s.liveType === "group" || s.liveType === "dual") return 703007996;
  if (s.participants && s.participants.length > 0) return s.participants[0].uid;
  return s.uid;
}

function allUids(s: LiveSchedule): number[] {
  if (s.participants && s.participants.length > 0) return s.participants.map((p) => p.uid);
  return [s.uid];
}

function fmtMonthLabel(y: number, m: number): string {
  return `${y}年${m + 1}月`;
}

function fmtTime(ts: number): string {
  return new Date(ts).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" });
}

function fmtDate(ts: number): string {
  return new Date(ts).toLocaleDateString("zh-CN", { month: "2-digit", day: "2-digit" });
}

function fmtFull(ts: number): string {
  return new Date(ts).toLocaleString("zh-CN");
}

interface DayCell {
  date: Date;
  inMonth: boolean;
  schedules: LiveSchedule[];
}

function buildMonthGrid(year: number, month: number, schedules: LiveSchedule[]): DayCell[] {
  const firstDay = new Date(year, month, 1);
  const startWeekday = firstDay.getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: DayCell[] = [];

  // 上月填充
  const prevDays = new Date(year, month, 0).getDate();
  for (let i = startWeekday - 1; i >= 0; i--) {
    const d = new Date(year, month - 1, prevDays - i);
    cells.push({ date: d, inMonth: false, schedules: schedulesForDay(schedules, d) });
  }
  // 本月
  for (let i = 1; i <= daysInMonth; i++) {
    const d = new Date(year, month, i);
    cells.push({ date: d, inMonth: true, schedules: schedulesForDay(schedules, d) });
  }
  // 下月填充到 42 格
  const remaining = 42 - cells.length;
  for (let i = 1; i <= remaining; i++) {
    const d = new Date(year, month + 1, i);
    cells.push({ date: d, inMonth: false, schedules: schedulesForDay(schedules, d) });
  }
  return cells;
}

function schedulesForDay(schedules: LiveSchedule[], date: Date): LiveSchedule[] {
  const y = date.getFullYear();
  const m = date.getMonth();
  const d = date.getDate();
  return schedules.filter((s) => {
    const sd = new Date(s.liveTime);
    return sd.getFullYear() === y && sd.getMonth() === m && sd.getDate() === d;
  });
}

function Participants(props: { s: LiveSchedule }) {
  const link = () => props.s.liveRoomUrl ?? props.s.dynamicUrl ?? "#";
  const participants = (): ScheduleParticipant[] => {
    if (props.s.participants && props.s.participants.length > 0) {
      return props.s.participants.map((p) => ({
        ...p,
        face: p.face ?? (props.s.authorFace && props.s.uid === p.uid ? props.s.authorFace : null) ?? ACCOUNT_AVATARS[p.uid] ?? null,
      }));
    }
    return [{ uid: props.s.uid, name: props.s.authorName ?? "", face: props.s.authorFace }];
  };
  return (
    <span class="sced-author">
      <For each={participants()}>
        {(p, i) => (
          <>
            <Show when={i() > 0}><span class="sced-plus">+</span></Show>
            <Show when={p.face} fallback={<span class="sced-avatar-fallback" style={{ background: colorForUid(p.uid) }}>{p.name[0]}</span>}>
              <img src={p.face!} class="sced-avatar" alt={p.name} referrerpolicy="no-referrer" />
            </Show>
            <span class="sced-author-name">{p.name}</span>
          </>
        )}
      </For>
    </span>
  );
}

function ScheduleItem(props: { s: LiveSchedule }) {
  const title = () => props.s.title.replace(/^直播预约：/, "");
  const dotColor = () => colorForUid(primaryUid(props.s));
  const link = () => props.s.liveRoomUrl ?? props.s.dynamicUrl ?? "#";

  return (
    <a href={link()} target="_blank" class="sced-item" classList={{ "sced-cancelled": props.s.status === "cancelled" }} style={{ "--dot-color": dotColor() }}>
      <div class="sced-dot" style={{ "--dot-color": dotColor() }} />
      <div class="sced-body">
        <div class="sced-time-row">
          <span class="sced-time">{fmtTime(props.s.liveTime)}</span>
          <Show when={props.s.liveType}>
            <span class={`sced-type sced-type-${props.s.liveType}`}>{LIVE_TYPE_LABELS[props.s.liveType!]}</span>
          </Show>
        </div>
        <div class="sced-title"><span style={{ "text-decoration": props.s.status === "cancelled" ? "line-through" : undefined }}>{title()}</span>{props.s.status === "cancelled" ? "（已取消）" : ""}</div>
        <Participants s={props.s} />
      </div>
    </a>
  );
}

export default function CalendarMonth() {
  const now = new Date();
  const [viewYear, setViewYear] = createSignal(now.getFullYear());
  const [viewMonth, setViewMonth] = createSignal(now.getMonth());
  const [monthSchedules, setMonthSchedules] = createSignal<LiveSchedule[]>([]);
  const [upcoming, setUpcoming] = createSignal<LiveSchedule[]>([]);
  const [selectedDate, setSelectedDate] = createSignal<Date | null>(new Date(now.getFullYear(), now.getMonth(), now.getDate()));
  const monday = (date: Date) => { const d = new Date(date.getFullYear(), date.getMonth(), date.getDate()); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d; };
  const [weekStart, setWeekStart] = createSignal(monday(now));
  const [weekSchedules, setWeekSchedules] = createSignal<LiveSchedule[]>([]);
  const [weekLoading, setWeekLoading] = createSignal(false);
  const [weekError, setWeekError] = createSignal("");
  const weekDays = createMemo(() => Array.from({ length: 7 }, (_, i) => { const d = new Date(weekStart()); d.setDate(d.getDate() + i); return d; }));
  let weekRequest = 0;
  async function loadWeek() {
    const request = ++weekRequest;
    setWeekLoading(true); setWeekError("");
    try {
      const keys = [...new Set(weekDays().map(d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`))];
      const data = await Promise.all(keys.map(async month => { const res = await fetch(apiUrl(`/api/calendar?month=${month}`)); if (!res.ok) throw Error(); return res.json(); }));
      if (request === weekRequest) setWeekSchedules(data.flatMap(d => d.schedules ?? []));
    } catch { if (request === weekRequest) { setWeekSchedules([]); setWeekError("周日程加载失败，请重试"); } }
    finally { if (request === weekRequest) setWeekLoading(false); }
  }
  function moveWeek(delta: number) { const d = new Date(weekStart()); d.setDate(d.getDate() + delta * 7); setWeekStart(d); loadWeek(); }
  function selectDay(date: Date) {
    setSelectedDate(date);
    if (date.getFullYear() !== viewYear() || date.getMonth() !== viewMonth()) {
      setViewYear(date.getFullYear()); setViewMonth(date.getMonth()); loadMonth();
    }
  }
  const [loading, setLoading] = createSignal(true);
  const [monthError, setMonthError] = createSignal("");
  let monthRequest = 0;
  const [showPicker, setShowPicker] = createSignal(false);
  const [pickerYear, setPickerYear] = createSignal(now.getFullYear());
  const [pickerMonth, setPickerMonth] = createSignal(now.getMonth());
  const [pickerMode, setPickerMode] = createSignal<"month" | "decade">("month");

  async function loadMonth() {
    const request = ++monthRequest;
    setLoading(true); setMonthError(""); setMonthSchedules([]);
    const y = viewYear();
    const m = viewMonth();
    const monthStr = `${y}-${String(m + 1).padStart(2, "0")}`;
    try {
      const res = await fetch(apiUrl(`/api/calendar?month=${monthStr}`));
      if (!res.ok) throw Error();
      const data = await res.json();
      if (request === monthRequest) setMonthSchedules(data.schedules ?? []);
    } catch { if (request === monthRequest) setMonthError("月日程加载失败，请重试"); }
    finally { if (request === monthRequest) setLoading(false); }
  }

  async function loadUpcoming() {
    try {
      const res = await fetch(apiUrl("/api/calendar/upcoming"));
      if (!res.ok) throw Error();
      const data = await res.json();
      setUpcoming(data.schedules ?? []);
    } catch { setUpcoming([]); }
  }

  async function copyICS() {
    const url = "https://timeline.asoul.app/calendar/asoul_schedule.ics";
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const el = document.createElement("textarea");
      el.value = url;
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      document.body.removeChild(el);
    }
  }

  onMount(() => {
    loadMonth();
    loadUpcoming();
    loadWeek();
  });

  const grid = createMemo(() => buildMonthGrid(viewYear(), viewMonth(), monthSchedules()));
  const selectedDaySchedules = createMemo(() => {
    const d = selectedDate();
    if (!d) return [];
    return schedulesForDay(monthSchedules(), d);
  });

  function prevMonth() {
    let m = viewMonth() - 1;
    let y = viewYear();
    if (m < 0) { m = 11; y--; }
    setViewMonth(m); setViewYear(y);
    setSelectedDate(null);
    loadMonth();
  }
  function nextMonth() {
    let m = viewMonth() + 1;
    let y = viewYear();
    if (m > 11) { m = 0; y++; }
    setViewMonth(m); setViewYear(y);
    setSelectedDate(null);
    loadMonth();
  }
  function pickMonth(m: number) {
    setViewYear(pickerYear());
    setViewMonth(m);
    setSelectedDate(null);
    setShowPicker(false);
    loadMonth();
  }

  // 年代视图的起点（如 2025 → 2020，显示 2020-2029）
  const decadeStart = () => Math.floor(pickerYear() / 10) * 10;

  // 打开选择器时同步到当前视图的年月
  function togglePicker(e: MouseEvent) {
    e.stopPropagation();
    if (!showPicker()) {
      setPickerYear(viewYear());
      setPickerMonth(viewMonth());
      setPickerMode("month");
    }
    setShowPicker(!showPicker());
  }

  // 点击选择器外部关闭
  createEffect(() => {
    if (showPicker()) {
      const close = (e: MouseEvent) => {
        const t = e.target as HTMLElement;
        // 选择器内部点击引发 DOM 重排时，target 可能已脱离文档树（closest 会返回 null 被误判为外部点击）
        if (t.isConnected === false) return;
        if (!t.closest(".cal-picker") && !t.closest(".cal-nav-title")) {
          setShowPicker(false);
        }
      };
      document.addEventListener("click", close);
      onCleanup(() => document.removeEventListener("click", close));
    }
  });

  return (
    <div class="cal">
      {/* ICS 下载按钮 */}
      <div class="cal-header">
        <h1>直播日历</h1>
        <button onClick={copyICS} class="cal-ics-btn" title="复制订阅链接，可导入苹果/Google日历">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
          </svg>
          复制订阅链接
        </button>
      </div>

      <section class="cal-week" aria-label="每周直播安排">
        <div class="week-toolbar"><div><h2>每周直播</h2><span>{weekStart().getFullYear()} · {fmtDate(weekStart().getTime())} — {fmtDate(weekDays()[6].getTime())}</span></div>
          <div class="week-controls"><button onClick={() => moveWeek(-1)} aria-label="上一周">‹</button><button onClick={() => { setWeekStart(monday(new Date())); loadWeek(); }}>本周</button><button onClick={() => moveWeek(1)} aria-label="下一周">›</button></div>
        </div>
        <Show when={weekError()}><p role="alert">{weekError()} <button onClick={loadWeek}>重试</button></p></Show>
        <Show when={weekLoading()}><p role="status">加载周日程…</p></Show>
        <div class="week-scroll"><div class="week-grid">
          <For each={weekDays()}>{day => (
            <div class="week-day" classList={{ "week-today": day.toDateString() === now.toDateString() }}>
              <button class="week-day-heading" onClick={() => selectDay(day)}><span>周{WEEKDAYS[day.getDay()]}</span><strong>{day.getDate()}</strong><small>{day.getMonth() + 1}月</small></button>
              <For each={schedulesForDay(weekSchedules(), day)}>{s => (
                <a class="week-event" classList={{ "week-event-cancelled": s.status === "cancelled" }} href={s.liveRoomUrl ?? s.dynamicUrl ?? "#"} target="_blank" style={{ "--event-color": s.status === "cancelled" ? "#999" : colorForUid(primaryUid(s)) }}>
                  <time>{fmtTime(s.liveTime)}</time><strong>{s.title.replace(/^直播预约：/, "")}</strong><span>{s.participants?.map(p => p.name).join(" / ") ?? s.authorName}</span><small>{s.status === "cancelled" ? "已取消" : LIVE_TYPE_LABELS[s.liveType ?? ""]}</small>
                </a>
              )}</For>
              <Show when={!weekLoading() && !schedulesForDay(weekSchedules(), day).length}><span class="week-empty">暂无安排</span></Show>
            </div>
          )}</For>
        </div></div>
      </section>
      <div class="cal-workspace"><aside class="cal-sidebar">
      {/* 月份导航（包含浮动选择器锚点） */}
      <div class="cal-nav-wrap">
        <div class="cal-nav">
          <button class="cal-nav-btn" onClick={prevMonth}>&lt;</button>
          <div class="cal-nav-title" onClick={togglePicker}>
            {fmtMonthLabel(viewYear(), viewMonth())}
            <span class="cal-nav-arrow">{showPicker() ? "▲" : "▼"}</span>
          </div>
          <button class="cal-nav-btn" onClick={nextMonth}>&gt;</button>
        </div>

        {/* 浮动月份/年代选择器 */}
        <Show when={showPicker()}>
          {/* 点击选择器内部不触发“点击外部关闭”逻辑 */}
          <div class="cal-picker" onClick={(e) => e.stopPropagation()}>
            <div class="cal-picker-years">
              <button onClick={() => setPickerYear(pickerYear() - (pickerMode() === "decade" ? 10 : 1))}>&lt;</button>
              <span class="cal-picker-label" onClick={() => setPickerMode(pickerMode() === "month" ? "decade" : "month")}>
                {pickerMode() === "month" ? `${pickerYear()}年` : `${decadeStart()}年 - ${decadeStart() + 9}年`}
              </span>
              <button onClick={() => setPickerYear(pickerYear() + (pickerMode() === "decade" ? 10 : 1))}>&gt;</button>
            </div>

            {pickerMode() === "month" ? (
              <div class="cal-picker-months">
                <For each={Array.from({ length: 12 }, (_, i) => i)}>
                  {(m) => (
                    <button
                      classList={{
                        "cal-pm": true,
                        "cal-pm-active": m === pickerMonth() && pickerYear() === viewYear(),
                        "cal-pm-current": m === now.getMonth() && pickerYear() === now.getFullYear(),
                      }}
                      onClick={() => pickMonth(m)}
                    >
                      {m + 1}月
                    </button>
                  )}
                </For>
              </div>
            ) : (
              <div class="cal-picker-months cal-picker-decades">
                <For each={Array.from({ length: 10 }, (_, i) => decadeStart() + i)}>
                  {(y) => (
                    <button
                      classList={{
                        "cal-pm": true,
                        "cal-pm-active": y === viewYear(),
                        "cal-pm-current": y === now.getFullYear(),
                      }}
                      onClick={() => { setPickerYear(y); setPickerMode("month"); }}
                    >
                      {y}
                    </button>
                  )}
                </For>
              </div>
            )}
          </div>
        </Show>
      </div>

      {/* 月视图 */}
      <Show when={monthError()}><p role="alert">{monthError()} <button onClick={loadMonth}>重试</button></p></Show>
      <div class="cal-grid" classList={{ "cal-loading": loading() }}>
        <For each={WEEKDAYS}>
          {(w) => <div class="cal-weekday">{w}</div>}
        </For>
        <For each={grid()}>
          {(cell) => {
            const isToday = cell.date.toDateString() === now.toDateString();
            const activeSchedules = cell.schedules.filter(s => s.status !== "cancelled");
            const uids = [...new Set(activeSchedules.map((s) => primaryUid(s)))];
            return (
              <div
                class="cal-cell"
                classList={{
                  "cal-cell-out": !cell.inMonth,
                  "cal-cell-today": isToday,
                }}
                data-selected={selectedDate() && cell.date.toDateString() === selectedDate()?.toDateString() || undefined}
                onClick={() => {
                  if (!cell.inMonth) {
                    // 点击非本月日期：跳转到对应月份、加载该月数据并选中当天
                    setViewYear(cell.date.getFullYear());
                    setViewMonth(cell.date.getMonth());
                    setSelectedDate(cell.date);
                    loadMonth();
                  } else {
                    setSelectedDate(cell.date);
                  }
                }}
              >
                <span class="cal-date">{cell.date.getDate()}</span>
                <Show when={activeSchedules.length > 0}>
                  <div class="cal-dots">
                    <For each={uids.slice(0, 4)}>
                      {(uid) => <span class="cal-dot" style={{ background: colorForUid(uid) }} />}
                    </For>
                  </div>
                </Show>
              </div>
            );
          }}
        </For>
      </div>

      </aside><div class="cal-details">
      {/* 日视图 */}
      <Show when={selectedDate()}>
        <div class="cal-day-view">
          <div class="cal-section-title">
            {selectedDate()!.toLocaleDateString("zh-CN", { year: "numeric", month: "long", day: "numeric", weekday: "long" })}
            <span class="cal-section-count">{selectedDaySchedules().filter(s => s.status !== "cancelled").length}场直播</span>
          </div>
          <Show when={selectedDaySchedules().length > 0} fallback={<p class="cal-empty">当天暂无直播</p>}>
            <div class="sced-list">
              <For each={selectedDaySchedules()}>
                {(s) => <ScheduleItem s={s} />}
              </For>
            </div>
          </Show>
        </div>
      </Show>

      {/* 近期直播 */}
      <div class="cal-upcoming">
        <div class="cal-section-title">
          近期直播
          <span class="cal-section-count">{upcoming().filter(s => s.status !== "cancelled").length}场</span>
        </div>
        <Show when={upcoming().length > 0} fallback={<p class="cal-empty">近期暂无直播安排</p>}>
          <div class="sced-list">
            <For each={upcoming()}>
              {(s) => (
                <div class="sced-item-group">
                  <div class="sced-date-label">{fmtDate(s.liveTime)}</div>
                  <ScheduleItem s={s} />
                </div>
              )}
            </For>
          </div>
        </Show>
      </div>

      </div></div>
      {/* 图例 */}
      <div class="cal-legend">
        <For each={Object.entries(ACCOUNT_COLORS)}>
          {([uid, color]) => {
            const names: Record<number, string> = {
              703007996: "A-SOUL",
              672328094: "嘉然",
              672353429: "贝拉",
              672342685: "乃琳",
            };
            return (
              <span class="cal-legend-item">
                <span class="cal-dot" style={{ background: color }} />
                {names[Number(uid)] ?? uid}
              </span>
            );
          }}
        </For>
      </div>
    </div>
  );
}
