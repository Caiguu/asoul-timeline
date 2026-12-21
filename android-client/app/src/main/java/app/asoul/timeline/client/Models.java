package app.asoul.timeline.client;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

final class Models {
    private Models() {}

    static String text(JSONObject object, String key) { return object.optString(key, ""); }
    static long number(JSONObject object, String key) { return object.optLong(key, 0L); }

    static List<DynamicItem> dynamics(JSONArray array) {
        List<DynamicItem> result = new ArrayList<>();
        if (array == null) return result;
        for (int i = 0; i < array.length(); i++) result.add(dynamic(array.optJSONObject(i)));
        return result;
    }

    static DynamicItem dynamic(JSONObject o) {
        DynamicItem item = new DynamicItem();
        if (o == null) return item;
        item.id = text(o, "id");
        item.uid = o.optLong("uid", 0);
        item.type = text(o, "type");
        item.biliType = text(o, "biliType");
        item.text = text(o, "text");
        item.authorName = text(o, "authorName");
        item.authorFace = text(o, "authorFace");
        item.authorUrl = text(o, "authorUrl");
        item.dynamicUrl = text(o, "dynamicUrl");
        item.videoCover = text(o, "videoCover");
        item.videoTitle = text(o, "videoTitle");
        item.createdAt = number(o, "createdAt");
        item.images = strings(o.optJSONArray("images"));
        item.scheduleEntries = schedules(o.optJSONArray("resolvedSchedules"));
        if (item.scheduleEntries.isEmpty()) item.scheduleEntries = schedules(o.optJSONArray("scheduleEntries"));
        JSONObject topic = o.optJSONObject("topic");
        if (topic != null) item.topic = text(topic, "name");
        JSONObject reserve = o.optJSONObject("reserve");
        if (reserve != null) item.reserveTitle = text(reserve, "title");
        return item;
    }

    static List<Schedule> schedules(JSONArray array) {
        List<Schedule> result = new ArrayList<>();
        if (array == null) return result;
        for (int i = 0; i < array.length(); i++) {
            JSONObject o = array.optJSONObject(i);
            if (o == null) continue;
            Schedule s = new Schedule();
            s.title = text(o, "title");
            s.liveTime = number(o, "liveTime");
            s.status = text(o, "status");
            s.liveType = text(o, "liveType");
            s.liveRoomUrl = text(o, "liveRoomUrl");
            s.dynamicUrl = text(o, "dynamicUrl");
            s.authorName = text(o, "authorName");
            s.uid = o.optLong("uid", 0);
            s.participants = participants(o.optJSONArray("participants"));
            result.add(s);
        }
        return result;
    }

    static List<Participant> participants(JSONArray array) {
        List<Participant> result = new ArrayList<>();
        if (array == null) return result;
        for (int i = 0; i < array.length(); i++) {
            JSONObject o = array.optJSONObject(i);
            if (o == null) continue;
            Participant p = new Participant();
            p.uid = o.optLong("uid", 0);
            p.name = text(o, "name");
            p.face = text(o, "face");
            result.add(p);
        }
        return result;
    }

    static List<String> strings(JSONArray array) {
        List<String> result = new ArrayList<>();
        if (array == null) return result;
        for (int i = 0; i < array.length(); i++) if (!array.optString(i).isEmpty()) result.add(array.optString(i));
        return result;
    }

    static class DynamicItem {
        String id = "", type = "", biliType = "", text = "", authorName = "A-SOUL";
        String authorFace = "", authorUrl = "", dynamicUrl = "", videoCover = "", videoTitle = "";
        String topic = "", reserveTitle = "";
        long uid, createdAt;
        List<String> images = new ArrayList<>();
        List<Schedule> scheduleEntries = new ArrayList<>();
    }

    static class Schedule {
        String title = "", status = "", liveType = "", liveRoomUrl = "", dynamicUrl = "", authorName = "";
        long uid, liveTime;
        List<Participant> participants = new ArrayList<>();
    }

    static class Participant { long uid; String name = "", face = ""; }

    static class LiveMember {
        long uid, roomId, liveTime;
        String name = "", title = "", cover = "";
        int liveStatus, online;
    }
}
