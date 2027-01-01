package ca.clk.biketrainer;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.graphics.Color;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.ByteArrayInputStream;
import java.io.IOException;

/**
 * The new badges on the summary of a ride just finished: a small page of the app's own (badges.html), so the rules
 * and medals are the ones the world picker uses. It stays hidden unless the ride earned something.
 */
@SuppressLint({"SetJavaScriptEnabled", "ViewConstructor"})
final class BadgeCard extends WebView {
    BadgeCard(Activity activity, String rideFile, Runnable shown) {
        super(activity);
        setVisibility(View.GONE);
        setBackgroundColor(Color.TRANSPARENT);
        getSettings().setJavaScriptEnabled(true);
        getSettings().setDomStorageEnabled(true); // where "Show badges" is kept, shared with the world page
        getSettings().setTextZoom(100);
        addJavascriptInterface(new Object() {
            @JavascriptInterface public String rides() { return RideRecord.forBadges(activity, rideFile); }

            @JavascriptInterface public void shown() { post(() -> { setVisibility(View.VISIBLE); shown.run(); }); }
        }, "App");
        setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                if (WorldView.HOST.equals(r.getUrl().getHost()) && "/badges.html".equals(r.getUrl().getPath())) {
                    try {
                        return new WebResourceResponse("text/html", "utf-8", activity.getAssets().open("world/badges.html"));
                    } catch (IOException e) { DiagLog.add("Badges: " + e); }
                }
                return new WebResourceResponse("text/plain", "utf-8", 404, "Not found", null, new ByteArrayInputStream(new byte[0]));
            }

            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return true; }
        });
        loadUrl("https://" + WorldView.HOST + "/badges.html");
    }
}
