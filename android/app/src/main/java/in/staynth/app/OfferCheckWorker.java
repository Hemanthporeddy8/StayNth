package in.staynth.app;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;

import androidx.annotation.NonNull;
import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;
import androidx.work.Worker;
import androidx.work.WorkerParameters;

import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;

/**
 * Periodic background worker that polls StayNth's edge-cached /api/offers/latest endpoint
 * without Firebase or paid push services, deduplicating offers locally via SharedPreferences.
 */
public class OfferCheckWorker extends Worker {

    public static final String PREFS_NAME = "staynth_prefs";
    public static final String KEY_LAST_OFFER_ID = "last_seen_offer_id";
    public static final String KEY_PREFERRED_CITY = "preferred_city";
    public static final String CHANNEL_ID = "staynth_offers";
    public static final String EXTRA_TARGET_URL = "extra_target_url";
    private static final String BASE_OFFERS_ENDPOINT = "https://staynth.staynthofficial.workers.dev/api/offers/latest";

    public OfferCheckWorker(@NonNull Context context, @NonNull WorkerParameters params) {
        super(context, params);
    }

    @NonNull
    @Override
    public Result doWork() {
        Context context = getApplicationContext();

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS)
                    != PackageManager.PERMISSION_GRANTED) {
                return Result.success();
            }
        }

        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String city = prefs.getString(KEY_PREFERRED_CITY, "");
        String lastSeenId = prefs.getString(KEY_LAST_OFFER_ID, "");

        HttpURLConnection conn = null;
        try {
            String endpoint = BASE_OFFERS_ENDPOINT;
            if (city != null && !city.trim().isEmpty()) {
                endpoint += "?city=" + URLEncoder.encode(city.trim(), StandardCharsets.UTF_8.name());
            }

            URL url = new URL(endpoint);
            conn = (HttpURLConnection) url.openConnection();
            conn.setRequestMethod("GET");
            conn.setConnectTimeout(8000);
            conn.setReadTimeout(8000);

            if (conn.getResponseCode() != 200) {
                return Result.retry();
            }

            StringBuilder sb = new StringBuilder();
            try (BufferedReader reader = new BufferedReader(
                    new InputStreamReader(conn.getInputStream(), StandardCharsets.UTF_8))) {
                String line;
                while ((line = reader.readLine()) != null) {
                    sb.append(line);
                }
            }

            JSONObject root = new JSONObject(sb.toString());
            if (root.isNull("offer")) {
                return Result.success();
            }

            JSONObject offer = root.optJSONObject("offer");
            if (offer == null) {
                return Result.success();
            }

            String offerId = offer.optString("id", "");
            String title = offer.optString("title", "StayNth Travel Deal");
            String body = offer.optString("body", "Explore verified 3D homestays near you!");
            String targetUrl = offer.optString("targetUrl", "/");

            if (offerId.isEmpty() || offerId.equals(lastSeenId)) {
                return Result.success();
            }

            showOfferNotification(context, title, body, targetUrl, offerId.hashCode());
            prefs.edit().putString(KEY_LAST_OFFER_ID, offerId).apply();
            return Result.success();
        } catch (Exception e) {
            return Result.retry();
        } finally {
            if (conn != null) {
                conn.disconnect();
            }
        }
    }

    public static void showOfferNotification(
            Context context,
            String title,
            String body,
            String targetUrl,
            int notificationId
    ) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS)
                    != PackageManager.PERMISSION_GRANTED) {
                return;
            }
        }

        NotificationManager manager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager == null) return;

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                    CHANNEL_ID,
                    "StayNth Offers & City Alerts",
                    NotificationManager.IMPORTANCE_HIGH
            );
            channel.setDescription("Daily travel deals, weekend getaways, and newly promoted homestays.");
            manager.createNotificationChannel(channel);
        }

        Intent intent = new Intent(context, MainActivity.class);
        intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        intent.putExtra(EXTRA_TARGET_URL, normalizeTargetUrl(targetUrl));

        int pendingFlags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            pendingFlags |= PendingIntent.FLAG_IMMUTABLE;
        }
        PendingIntent pendingIntent = PendingIntent.getActivity(context, notificationId, intent, pendingFlags);

        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, CHANNEL_ID)
                .setSmallIcon(R.mipmap.ic_launcher)
                .setContentTitle(title)
                .setContentText(body)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setAutoCancel(true)
                .setContentIntent(pendingIntent);

        manager.notify(notificationId, builder.build());
    }

    private static String normalizeTargetUrl(String targetUrl) {
        if (targetUrl == null || targetUrl.trim().isEmpty()) {
            return "https://staynth.staynthofficial.workers.dev/";
        }
        String trimmed = targetUrl.trim();
        if (trimmed.startsWith("https://") || trimmed.startsWith("http://")) {
            return trimmed;
        }
        if (!trimmed.startsWith("/")) {
            trimmed = "/" + trimmed;
        }
        return "https://staynth.staynthofficial.workers.dev" + trimmed;
    }
}
