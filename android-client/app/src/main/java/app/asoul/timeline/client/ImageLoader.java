package app.asoul.timeline.client;

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.util.LruCache;
import android.widget.ImageView;

import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

final class ImageLoader {
    private static final LruCache<String, Bitmap> CACHE = new LruCache<>(20);
    private ImageLoader() {}

    static void load(final ImageView view, final String url, final int placeholder) {
        view.setImageResource(placeholder);
        if (url == null || url.isEmpty()) return;
        Bitmap cached = CACHE.get(url);
        if (cached != null) { view.setImageBitmap(cached); return; }
        view.setTag(url);
        new Thread(() -> {
            Bitmap bitmap = null;
            try {
                HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
                c.setConnectTimeout(10000); c.setReadTimeout(15000); c.setRequestProperty("User-Agent", "A-SOUL-Timeline-Android");
                if (c.getResponseCode() / 100 == 2) { InputStream in = c.getInputStream(); bitmap = BitmapFactory.decodeStream(in); in.close(); }
                c.disconnect();
            } catch (Exception ignored) {}
            final Bitmap result = bitmap;
            if (result != null) {
                CACHE.put(url, result);
                view.post(() -> { if (url.equals(view.getTag())) view.setImageBitmap(result); });
            }
        }).start();
    }
}
