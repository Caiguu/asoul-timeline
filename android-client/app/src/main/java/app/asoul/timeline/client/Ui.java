package app.asoul.timeline.client;

import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.Space;
import android.widget.TextView;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

final class Ui {
    static final int PINK = Color.rgb(255, 107, 157);
    static final int ORANGE = Color.rgb(252, 150, 110);
    static final int TEXT = Color.rgb(41, 35, 35);
    static final int SECONDARY = Color.rgb(115, 106, 104);
    static final int MUTED = Color.rgb(166, 155, 152);
    static final int SURFACE = Color.rgb(255, 249, 247);
    static final int[] MEMBER_COLORS = {Color.rgb(231, 153, 176), Color.rgb(219, 125, 116), Color.rgb(87, 102, 144), ORANGE};

    private Ui() {}
    static int dp(Context c, int value) { return Math.round(value * c.getResources().getDisplayMetrics().density); }
    static TextView text(Context c, String value, float sp, int color) {
        TextView v = new TextView(c); v.setText(value); v.setTextSize(sp); v.setTextColor(color); v.setIncludeFontPadding(true); return v;
    }
    static TextView title(Context c, String value) { TextView v = text(c, value, 26, TEXT); v.setTypeface(null, android.graphics.Typeface.BOLD); return v; }
    static TextView section(Context c, String value) { TextView v = text(c, value, 18, TEXT); v.setTypeface(null, android.graphics.Typeface.BOLD); v.setPadding(0, dp(c, 18), 0, dp(c, 8)); return v; }
    static Space space(Context c, int height) { Space s = new Space(c); s.setLayoutParams(new LinearLayout.LayoutParams(1, dp(c, height))); return s; }
    static LinearLayout column(Context c) { LinearLayout l = new LinearLayout(c); l.setOrientation(LinearLayout.VERTICAL); return l; }
    static LinearLayout row(Context c) { LinearLayout l = new LinearLayout(c); l.setOrientation(LinearLayout.HORIZONTAL); l.setGravity(Gravity.CENTER_VERTICAL); return l; }
    static void margin(View view, int l, int t, int r, int b) { LinearLayout.LayoutParams p = (LinearLayout.LayoutParams) view.getLayoutParams(); if (p == null) p = new LinearLayout.LayoutParams(-1, -2); p.setMargins(dp(view.getContext(), l), dp(view.getContext(), t), dp(view.getContext(), r), dp(view.getContext(), b)); view.setLayoutParams(p); }
    static Button button(Context c, String label) { Button b = new Button(c); b.setText(label); b.setTextColor(PINK); b.setTextSize(14); b.setAllCaps(false); b.setMinHeight(dp(c, 44)); return b; }
    static ImageView image(Context c, int w, int h) { ImageView i = new ImageView(c); i.setLayoutParams(new LinearLayout.LayoutParams(dp(c, w), dp(c, h))); i.setScaleType(ImageView.ScaleType.CENTER_CROP); return i; }
    static int colorFor(long uid) { if (uid == 672328094L) return MEMBER_COLORS[0]; if (uid == 672353429L) return MEMBER_COLORS[1]; if (uid == 672342685L) return MEMBER_COLORS[2]; return ORANGE; }
    static String relativeTime(long timestamp) { if (timestamp == 0) return ""; long diff = System.currentTimeMillis() - timestamp; if (diff < 60000) return "刚刚"; if (diff < 3600000) return diff / 60000 + "分钟前"; if (diff < 86400000) return diff / 3600000 + "小时前"; return new SimpleDateFormat("MM月dd日", Locale.CHINA).format(new Date(timestamp)); }
    static String dateTime(long timestamp) { return new SimpleDateFormat("MM月dd日 HH:mm", Locale.CHINA).format(new Date(timestamp)); }
    static String time(long timestamp) { return new SimpleDateFormat("HH:mm", Locale.CHINA).format(new Date(timestamp)); }
    static void open(Context c, String url) { if (url == null || url.isEmpty()) return; try { c.startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); } catch (Exception ignored) {} }
}
