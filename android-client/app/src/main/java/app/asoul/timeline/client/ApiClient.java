package app.asoul.timeline.client;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.util.List;
import java.util.Locale;

final class ApiClient {
    static final String BASE_URL = "https://asoul-timeline-api.caiguu.workers.dev";
    private ApiClient() {}

    static JSONObject get(String path) throws Exception {
        HttpURLConnection connection = (HttpURLConnection) new URL(BASE_URL + path).openConnection();
        connection.setConnectTimeout(12000);
        connection.setReadTimeout(18000);
        connection.setRequestMethod("GET");
        connection.setRequestProperty("Accept", "application/json");
        try {
            int code = connection.getResponseCode();
            if (code < 200 || code >= 300) throw new IOException("HTTP " + code);
            return new JSONObject(read(connection.getInputStream()));
        } finally { connection.disconnect(); }
    }

    static List<Models.DynamicItem> timeline(String cursor) throws Exception {
        String path = "/api/timeline?limit=20" + (cursor == null || cursor.isEmpty() ? "" : "&cursor=" + URLEncoder.encode(cursor, "UTF-8"));
        return Models.dynamics(get(path).optJSONArray("items"));
    }

    static List<Models.Schedule> calendar(int year, int month) throws Exception {
        String value = String.format(Locale.US, "%04d-%02d", year, month);
        return Models.schedules(get("/api/calendar?month=" + value).optJSONArray("schedules"));
    }

    static List<Models.Schedule> upcoming() throws Exception { return Models.schedules(get("/api/calendar/upcoming").optJSONArray("schedules")); }

    static List<Models.LiveMember> liveMembers() throws Exception {
        JSONArray array = get("/api/live-status").optJSONArray("members");
        java.util.ArrayList<Models.LiveMember> result = new java.util.ArrayList<>();
        if (array == null) return result;
        for (int i = 0; i < array.length(); i++) {
            JSONObject o = array.optJSONObject(i);
            if (o == null) continue;
            Models.LiveMember m = new Models.LiveMember();
            m.uid = o.optLong("uid"); m.roomId = o.optLong("roomId"); m.liveStatus = o.optInt("liveStatus");
            m.online = o.optInt("online"); m.liveTime = o.optLong("liveTime");
            m.name = o.optString("name", "A-SOUL"); m.title = o.optString("title", ""); m.cover = o.optString("cover", "");
            result.add(m);
        }
        return result;
    }

    private static String read(InputStream input) throws IOException {
        BufferedReader reader = new BufferedReader(new InputStreamReader(input, "UTF-8"));
        StringBuilder builder = new StringBuilder(); String line;
        while ((line = reader.readLine()) != null) builder.append(line);
        reader.close(); return builder.toString();
    }
}
