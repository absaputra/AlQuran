# Proguard rules - keep WebView JS interface
-keepattributes JavascriptInterface
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keep class com.qurandigital.app.AndroidBridge { *; }
-dontwarn okhttp3.**
