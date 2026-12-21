package app.asoul.timeline.client;

import android.app.Activity;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.widget.HorizontalScrollView;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.ScrollView;
import android.widget.TextView;

import java.util.ArrayList;
import java.util.List;

public class MainActivity extends Activity {
    private LinearLayout content;
    private LinearLayout navigation;
    private int selectedPage = 0;
    private final String[] labels = {"时间线", "日历", "正在直播", "关于"};
    private final String[] glyphs = {"⌂", "▦", "●", "ⓘ"};

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setStatusBarColor(Ui.SURFACE);
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR);
        showPage(0);
    }

    @Override public void onConfigurationChanged(Configuration configuration) { super.onConfigurationChanged(configuration); showPage(selectedPage); }

    private void showPage(int page) {
        selectedPage = page;
        boolean wide = getResources().getConfiguration().screenWidthDp >= 600;
        LinearLayout root = Ui.column(this); root.setBackgroundColor(Ui.SURFACE);
        if (wide) {
            LinearLayout body = Ui.row(this);
            navigation = createNavigation(true); body.addView(navigation, new LinearLayout.LayoutParams(Ui.dp(this, 208), -1));
            content = new LinearLayout(this); content.setOrientation(LinearLayout.VERTICAL); content.setBackgroundColor(Ui.SURFACE);
            body.addView(content, new LinearLayout.LayoutParams(0, -1, 1)); root.addView(body, new LinearLayout.LayoutParams(-1, 0, 1));
        } else {
            content = new LinearLayout(this); content.setOrientation(LinearLayout.VERTICAL); content.setBackgroundColor(Ui.SURFACE);
            root.addView(content, new LinearLayout.LayoutParams(-1, 0, 1));
            navigation = createNavigation(false); root.addView(navigation, new LinearLayout.LayoutParams(-1, Ui.dp(this, 76)));
        }
        setContentView(root); renderPage(page);
    }

    private LinearLayout createNavigation(boolean rail) {
        LinearLayout nav = Ui.column(this); nav.setPadding(Ui.dp(this, rail ? 20 : 4), Ui.dp(this, rail ? 28 : 6), Ui.dp(this, rail ? 20 : 4), Ui.dp(this, 8));
        nav.setBackgroundColor(Color.WHITE);
        TextView brand = Ui.text(this, "A-SOUL\nTimeline", rail ? 23 : 0, Ui.TEXT); brand.setTypeface(null, android.graphics.Typeface.BOLD);
        if (rail) { nav.addView(brand); Ui.margin(brand, 8, 0, 8, 26); }
        else { brand.setVisibility(View.GONE); }
        LinearLayout items = rail ? nav : Ui.row(this);
        if (!rail) nav.addView(items, new LinearLayout.LayoutParams(-1, -1));
        for (int i = 0; i < labels.length; i++) {
            final int index = i; LinearLayout item = Ui.row(this); item.setGravity(Gravity.CENTER); item.setPadding(Ui.dp(this, rail ? 14 : 2), Ui.dp(this, 8), Ui.dp(this, rail ? 14 : 2), Ui.dp(this, 8));
            item.setBackgroundResource(R.drawable.bg_selected_nav); item.setSelected(i == selectedPage);
            TextView icon = Ui.text(this, glyphs[i], rail ? 21 : 20, Ui.colorFor(i == 2 ? 672328094L : 0));
            TextView name = Ui.text(this, labels[i], rail ? 15 : 11, i == selectedPage ? Ui.PINK : Ui.SECONDARY); name.setGravity(Gravity.CENTER);
            if (rail) { item.addView(icon, new LinearLayout.LayoutParams(Ui.dp(this, 32), -2)); item.addView(name); }
            else { LinearLayout wrap = Ui.column(this); wrap.setGravity(Gravity.CENTER); wrap.addView(icon); wrap.addView(name); item.addView(wrap); }
            item.setOnClickListener(v -> showPage(index));
            if (rail) { Ui.margin(item, 0, 4, 0, 4); items.addView(item, new LinearLayout.LayoutParams(-1, Ui.dp(this, 52))); }
            else items.addView(item, new LinearLayout.LayoutParams(0, -1, 1));
        }
        return nav;
    }

    private void renderPage(int page) {
        content.removeAllViews();
        if (page == 0) renderTimeline(); else if (page == 1) renderCalendar(); else if (page == 2) renderLive(); else renderAbout();
    }

    private ScrollView scroll(LinearLayout page) { ScrollView scroll = new ScrollView(this); scroll.setFillViewport(true); scroll.addView(page); content.addView(scroll, new LinearLayout.LayoutParams(-1, -1)); return scroll; }
    private LinearLayout page(String heading, String subtitle) { LinearLayout page = Ui.column(this); int pad = getResources().getConfiguration().screenWidthDp >= 600 ? 36 : 20; page.setPadding(Ui.dp(this, pad), Ui.dp(this, 22), Ui.dp(this, pad), Ui.dp(this, 30)); TextView title = Ui.title(this, heading); page.addView(title); if (subtitle != null) { TextView sub = Ui.text(this, subtitle, 13, Ui.MUTED); Ui.margin(sub, 0, 3, 0, 12); page.addView(sub); } return page; }
    private void loading(LinearLayout page) { ProgressBar bar = new ProgressBar(this); bar.setIndeterminate(true); bar.setPadding(0, Ui.dp(this, 22), 0, Ui.dp(this, 22)); page.addView(bar); }
    private void error(LinearLayout page, String message, View.OnClickListener retry) { TextView t = Ui.text(this, message, 14, Ui.SECONDARY); t.setGravity(Gravity.CENTER); page.addView(t, new LinearLayout.LayoutParams(-1, Ui.dp(this, 120))); TextView r = Ui.text(this, "点击重试", 14, Ui.PINK); r.setGravity(Gravity.CENTER); r.setOnClickListener(retry); page.addView(r); }

    private void renderTimeline() {
        final LinearLayout p = page("动态时间线", "按时间倒序聚合 A-SOUL 成员与官方账号动态"); scroll(p); loading(p);
        new Thread(() -> { try { final List<Models.DynamicItem> items = ApiClient.timeline(null); runOnUiThread(() -> { p.removeViews(2, p.getChildCount() - 2); if (items.isEmpty()) p.addView(Ui.text(this, "暂无动态", 15, Ui.MUTED)); for (Models.DynamicItem item : items) addDynamic(p, item); }); } catch (Exception e) { runOnUiThread(() -> { p.removeViews(2, p.getChildCount() - 2); error(p, "动态加载失败，请检查网络后重试", v -> renderTimeline()); }); } }).start();
    }

    private void addDynamic(LinearLayout page, Models.DynamicItem item) {
        LinearLayout card = Ui.column(this); card.setBackgroundResource(R.drawable.bg_card); Ui.margin(card, 0, 0, 0, 12); card.setOnClickListener(v -> Ui.open(this, item.dynamicUrl));
        LinearLayout head = Ui.row(this); int color = Ui.colorFor(item.uid); TextView avatar = Ui.text(this, item.authorName.isEmpty() ? "A" : item.authorName.substring(0, 1), 16, Color.WHITE); avatar.setGravity(Gravity.CENTER); GradientDrawable circle = new GradientDrawable(); circle.setColor(color); circle.setShape(GradientDrawable.OVAL); avatar.setBackground(circle); head.addView(avatar, new LinearLayout.LayoutParams(Ui.dp(this, 40), Ui.dp(this, 40)));
        LinearLayout names = Ui.column(this); TextView author = Ui.text(this, item.authorName, 15, color); author.setTypeface(null, android.graphics.Typeface.BOLD); names.addView(author); names.addView(Ui.text(this, Ui.relativeTime(item.createdAt), 12, Ui.MUTED)); head.addView(names, new LinearLayout.LayoutParams(0, -2, 1));
        TextView type = Ui.text(this, item.biliType.equals("DYNAMIC_TYPE_AV") ? "视频" : item.type.equals("live_reserve") ? "直播预约" : "动态", 11, color); type.setBackgroundResource(R.drawable.bg_pill); head.addView(type); card.addView(head);
        if (!item.topic.isEmpty()) { TextView topic = Ui.text(this, "# " + item.topic, 12, color); Ui.margin(topic, 0, 9, 0, 0); card.addView(topic); }
        if (!item.reserveTitle.isEmpty()) { TextView reserve = Ui.text(this, "直播预告  ·  " + item.reserveTitle, 13, Ui.ORANGE); reserve.setBackgroundColor(0x12FC966E); Ui.margin(reserve, 0, 10, 0, 0); card.addView(reserve); }
        if (!item.text.isEmpty()) { TextView body = Ui.text(this, item.text, 15, Ui.TEXT); body.setLineSpacing(0, 1.25f); Ui.margin(body, 0, 10, 0, 0); card.addView(body); }
        if (!item.scheduleEntries.isEmpty()) { for (Models.Schedule schedule : item.scheduleEntries) addScheduleRow(card, schedule, false); }
        if (!item.videoCover.isEmpty()) { ImageView image = Ui.image(this, 1, 180); image.setLayoutParams(new LinearLayout.LayoutParams(-1, Ui.dp(this, 180))); Ui.margin(image, 0, 4, 0, 0); ImageLoader.load(image, item.videoCover, android.R.drawable.ic_menu_gallery); card.addView(image); }
        if (!item.images.isEmpty()) { LinearLayout images = Ui.row(this); images.setGravity(Gravity.CENTER); for (String url : item.images.subList(0, Math.min(3, item.images.size()))) { ImageView image = Ui.image(this, 96, 96); Ui.margin(image, 3, 4, 3, 0); ImageLoader.load(image, url, android.R.drawable.ic_menu_gallery); image.setOnClickListener(v -> showImage(url)); images.addView(image); } card.addView(images); }
        page.addView(card);
    }

    private void addScheduleRow(LinearLayout parent, Models.Schedule schedule, boolean compact) {
        TextView row = Ui.text(this, (schedule.status.equals("cancelled") ? "已取消  " : "直播预告  ") + Ui.dateTime(schedule.liveTime) + "\n" + schedule.title + participantText(schedule), 13, schedule.status.equals("cancelled") ? Ui.MUTED : Ui.ORANGE); row.setPadding(Ui.dp(this, 10), Ui.dp(this, 9), Ui.dp(this, 10), Ui.dp(this, 9)); row.setBackgroundColor(schedule.status.equals("cancelled") ? 0x12000000 : 0x12FC966E); row.setOnClickListener(v -> Ui.open(this, schedule.liveRoomUrl.isEmpty() ? schedule.dynamicUrl : schedule.liveRoomUrl)); Ui.margin(row, 0, 5, 0, 0); parent.addView(row);
    }

    private String participantText(Models.Schedule s) { if (s.participants.isEmpty()) return s.authorName.isEmpty() ? "" : "\n" + s.authorName; StringBuilder b = new StringBuilder("\n"); for (int i = 0; i < s.participants.size(); i++) { if (i > 0) b.append(" + "); b.append(s.participants.get(i).name); } if (!s.liveType.isEmpty()) b.append("  ·  ").append(s.liveType.equals("single") ? "单播" : s.liveType.equals("dual") ? "双播" : "团播"); return b.toString(); }

    private void showImage(String url) { android.app.Dialog d = new android.app.Dialog(this); ImageView image = new ImageView(this); image.setBackgroundColor(Color.BLACK); image.setAdjustViewBounds(true); ImageLoader.load(image, url, android.R.drawable.ic_menu_gallery); image.setOnClickListener(v -> d.dismiss()); d.setContentView(image); android.view.Window window = d.getWindow(); if (window != null) window.setBackgroundDrawableResource(android.R.color.black); d.show(); }

    private void renderCalendar() { java.util.Calendar now = java.util.Calendar.getInstance(); renderCalendar(now.get(java.util.Calendar.YEAR), now.get(java.util.Calendar.MONTH) + 1); }
    private void renderCalendar(int year, int month) {
        final LinearLayout p = page("直播日历", "月视图查看直播安排，点击条目进入对应直播间");
        LinearLayout bar = Ui.row(this); TextView label = Ui.text(this, year + "年" + month + "月", 18, Ui.TEXT); label.setTypeface(null, android.graphics.Typeface.BOLD); bar.addView(label, new LinearLayout.LayoutParams(0, -2, 1));
        TextView prev = Ui.text(this, "‹", 28, Ui.SECONDARY), next = Ui.text(this, "›", 28, Ui.SECONDARY); prev.setGravity(Gravity.CENTER); next.setGravity(Gravity.CENTER); bar.addView(prev, new LinearLayout.LayoutParams(Ui.dp(this, 46), Ui.dp(this, 48))); bar.addView(next, new LinearLayout.LayoutParams(Ui.dp(this, 46), Ui.dp(this, 48))); p.addView(bar);
        LinearLayout grid = Ui.column(this); Ui.margin(grid, 0, 12, 0, 0); p.addView(grid); loading(grid); LinearLayout upcoming = Ui.column(this); p.addView(Ui.section(this, "近期直播")); p.addView(upcoming); scroll(p);
        prev.setOnClickListener(v -> { java.util.Calendar c = java.util.Calendar.getInstance(); c.set(year, month - 2, 1); renderCalendar(c.get(java.util.Calendar.YEAR), c.get(java.util.Calendar.MONTH) + 1); });
        next.setOnClickListener(v -> { java.util.Calendar c = java.util.Calendar.getInstance(); c.set(year, month, 1); renderCalendar(c.get(java.util.Calendar.YEAR), c.get(java.util.Calendar.MONTH) + 1); });
        new Thread(() -> { try { final List<Models.Schedule> schedules = ApiClient.calendar(year, month); final List<Models.Schedule> recent = ApiClient.upcoming(); runOnUiThread(() -> { grid.removeAllViews(); buildMonthGrid(grid, year, month, schedules); if (recent.isEmpty()) upcoming.addView(Ui.text(this, "近期暂无直播安排", 14, Ui.MUTED)); else for (Models.Schedule s : recent) addScheduleRow(upcoming, s, true); }); } catch (Exception e) { runOnUiThread(() -> { grid.removeAllViews(); error(grid, "日历加载失败，请检查网络后重试", v -> renderCalendar(year, month)); }); } }).start();
    }
    private void buildMonthGrid(LinearLayout grid, int year, int month, List<Models.Schedule> schedules) {
        LinearLayout weekdays = Ui.row(this); String[] names = {"日", "一", "二", "三", "四", "五", "六"}; for (String name : names) { TextView day = Ui.text(this, name, 12, Ui.MUTED); day.setGravity(Gravity.CENTER); weekdays.addView(day, new LinearLayout.LayoutParams(0, Ui.dp(this, 32), 1)); } grid.addView(weekdays);
        java.util.Calendar first = java.util.Calendar.getInstance(); first.set(year, month - 1, 1); int offset = first.get(java.util.Calendar.DAY_OF_WEEK) - 1, max = first.getActualMaximum(java.util.Calendar.DAY_OF_MONTH); LinearLayout row = null;
        for (int slot = 0; slot < offset + max; slot++) { if (slot % 7 == 0) { row = Ui.row(this); grid.addView(row); } int date = slot - offset + 1; TextView cell = Ui.text(this, date > 0 && date <= max ? String.valueOf(date) : "", 13, date > 0 && date <= max ? Ui.TEXT : Ui.MUTED); cell.setGravity(Gravity.TOP | Gravity.CENTER_HORIZONTAL); cell.setPadding(0, Ui.dp(this, 8), 0, 0); final int selected = date; if (date > 0 && date <= max) { List<Models.Schedule> daySchedules = new ArrayList<>(); for (Models.Schedule s : schedules) { java.util.Calendar event = java.util.Calendar.getInstance(); event.setTimeInMillis(s.liveTime); if (event.get(java.util.Calendar.DAY_OF_MONTH) == date) daySchedules.add(s); } if (!daySchedules.isEmpty()) { String marker = date + "\n•" + (daySchedules.size() > 1 ? " " + daySchedules.size() : ""); cell.setText(marker); cell.setTextColor(Ui.colorFor(daySchedules.get(0).uid)); } cell.setOnClickListener(v -> showDaySchedule(year, month, selected, daySchedules)); } row.addView(cell, new LinearLayout.LayoutParams(0, Ui.dp(this, 58), 1)); }
        while (row != null && row.getChildCount() < 7) row.addView(Ui.text(this, "", 13, Ui.MUTED), new LinearLayout.LayoutParams(0, Ui.dp(this, 58), 1));
    }
    private void showDaySchedule(int year, int month, int date, List<Models.Schedule> schedules) { android.app.Dialog dialog = new android.app.Dialog(this); LinearLayout box = Ui.column(this); box.setPadding(Ui.dp(this, 20), Ui.dp(this, 18), Ui.dp(this, 20), Ui.dp(this, 18)); TextView heading = Ui.text(this, year + "年" + month + "月" + date + "日", 18, Ui.TEXT); heading.setTypeface(null, android.graphics.Typeface.BOLD); box.addView(heading); if (schedules.isEmpty()) box.addView(Ui.text(this, "当天暂无直播", 14, Ui.MUTED)); else for (Models.Schedule s : schedules) addScheduleRow(box, s, true); TextView close = Ui.text(this, "关闭", 14, Ui.PINK); close.setGravity(Gravity.CENTER); close.setPadding(0, Ui.dp(this, 14), 0, 0); close.setOnClickListener(v -> dialog.dismiss()); box.addView(close); dialog.setContentView(box); dialog.show(); }
    private void renderLive() { final LinearLayout p = page("正在直播", "数据由网站服务同步，点击卡片进入 B 站直播间"); scroll(p); loading(p); new Thread(() -> { try { final List<Models.LiveMember> members = ApiClient.liveMembers(); runOnUiThread(() -> { p.removeViews(2, p.getChildCount() - 2); if (members.isEmpty()) p.addView(Ui.text(this, "暂无成员数据", 15, Ui.MUTED)); for (Models.LiveMember m : members) addLiveCard(p, m); }); } catch (Exception e) { runOnUiThread(() -> { p.removeViews(2, p.getChildCount() - 2); error(p, "直播状态加载失败，请检查网络后重试", v -> renderLive()); }); } }).start(); }
    private void addLiveCard(LinearLayout page, Models.LiveMember member) { boolean live = member.liveStatus == 1; int color = Ui.colorFor(member.uid); LinearLayout card = Ui.row(this); card.setBackgroundResource(R.drawable.bg_card); Ui.margin(card, 0, 0, 0, 12); card.setPadding(Ui.dp(this, 14), Ui.dp(this, 12), Ui.dp(this, 14), Ui.dp(this, 12)); card.setOnClickListener(v -> Ui.open(this, "https://live.bilibili.com/" + member.roomId)); ImageView avatar = Ui.image(this, 72, 72); ImageLoader.load(avatar, member.cover, android.R.drawable.ic_menu_gallery); card.addView(avatar); LinearLayout body = Ui.column(this); Ui.margin(body, 14, 0, 0, 0); TextView name = Ui.text(this, member.name, 16, live ? color : Ui.MUTED); name.setTypeface(null, android.graphics.Typeface.BOLD); body.addView(name); if (live && !member.title.isEmpty()) body.addView(Ui.text(this, member.title, 13, Ui.SECONDARY)); if (live && member.online > 0) body.addView(Ui.text(this, formatOnline(member.online) + " 人观看", 12, Ui.MUTED)); if (!live) body.addView(Ui.text(this, member.liveStatus == 2 ? "回放中" : "未开播", 12, Ui.MUTED)); card.addView(body, new LinearLayout.LayoutParams(0, -2, 1)); if (live) { TextView badge = Ui.text(this, "LIVE", 11, Color.WHITE); badge.setGravity(Gravity.CENTER); GradientDrawable bg = new GradientDrawable(); bg.setColor(color); bg.setCornerRadius(Ui.dp(this, 12)); badge.setBackground(bg); card.addView(badge, new LinearLayout.LayoutParams(Ui.dp(this, 52), Ui.dp(this, 30))); } page.addView(card); }
    private String formatOnline(int online) { return online >= 10000 ? String.format(java.util.Locale.CHINA, "%.1f万", online / 10000f) : String.valueOf(online); }
    private void renderAbout() { LinearLayout p = page("关于本站", "A-SOUL Timeline 原生 Android 客户端"); scroll(p); addAboutSection(p, "这是什么？", "A-SOUL Timeline 是一个为 A-SOUL 粉丝打造的动态聚合与直播日历工具，聚合嘉然、贝拉、乃琳以及官方账号的最新动态，并整理直播安排。"); addAboutSection(p, "主要功能", "动态时间线：按时间倒序展示成员动态，支持视频封面、图文图片、话题和直播预约。\n\n正在直播：展示成员当前直播状态、直播标题与观看人数。\n\n直播日历：按月查看直播安排，点击日期查看当天场次，并可直接进入直播间。\n\n适配体验：手机采用底部导航，平板采用侧边导航，横竖屏均可使用。"); addAboutSection(p, "数据来源", "应用直接读取网站公开 API，网站数据更新后客户端刷新即可同步显示。图片会按需加载，网络失败时提供重试入口。"); addAboutSection(p, "项目结构", "android-client/ 是独立的原生客户端工程。现有 android-app/ 继续作为数据库同步工具保留，两个应用使用不同的包名和代码目录。"); }
    private void addAboutSection(LinearLayout p, String heading, String body) { p.addView(Ui.section(this, heading)); TextView text = Ui.text(this, body, 14, Ui.SECONDARY); text.setLineSpacing(0, 1.45f); p.addView(text); }
}
