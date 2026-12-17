package nl.tulipday.app;

import android.os.Bundle;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    // Sluit een open sheet of fotoviewer (die luisteren op het web al naar Escape).
    // Antwoord: "closed", "root" (Home of taalscherm: verder terug verlaat de app) of "page".
    private static final String BACK_JS =
        "(function () {" +
        "  if (document.querySelector('[role=\"dialog\"]')) {" +
        "    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));" +
        "    return 'closed';" +
        "  }" +
        "  return /^\\/([a-z]{2}\\/home\\/?)?$/.test(location.pathname) ? 'root' : 'page';" +
        "})()";

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // Capacitor regelt de terugknop alleen met @capacitor/app; zonder dit sluit Android de app
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView webView = getBridge().getWebView();
                webView.evaluateJavascript(BACK_JS, (result) -> {
                    if ("\"closed\"".equals(result)) return;
                    if (!"\"root\"".equals(result) && webView.canGoBack()) webView.goBack();
                    // Naar de achtergrond in plaats van afsluiten, zodat de app blijft staan waar je was
                    else moveTaskToBack(true);
                });
            }
        });
    }
}
