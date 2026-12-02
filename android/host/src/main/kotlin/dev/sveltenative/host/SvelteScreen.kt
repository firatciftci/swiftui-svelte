package dev.sveltenative.host

import android.content.Context
import android.os.Build
import android.provider.Settings
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.asPaddingValues
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.ColorScheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.dynamicDarkColorScheme
import androidx.compose.material3.dynamicLightColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import java.util.Locale
import java.util.TimeZone
import kotlin.math.roundToInt

@Composable
public fun SvelteScreen(app: SvelteApp, modifier: Modifier = Modifier) {
    val context = LocalContext.current
    val density = LocalDensity.current
    val configuration = LocalConfiguration.current
    val direction = LocalLayoutDirection.current
    val isDark = androidx.compose.foundation.isSystemInDarkTheme()
    MaterialTheme(colorScheme = colorSchemeOf(context, isDark)) {
        Surface(modifier = modifier.fillMaxSize()) {
            BoxWithConstraints(modifier = Modifier.fillMaxSize().windowInsetsPadding(WindowInsets.safeDrawing)) {
                val environment = environmentJson(
                    context = context,
                    isDark = isDark,
                    fontScale = configuration.fontScale,
                    density = density.density,
                    viewportWidth = maxWidth.value,
                    viewportHeight = maxHeight.value,
                    insets = WindowInsets.safeDrawing.asPaddingValues(),
                    direction = direction,
                )
                LaunchedEffect(environment) { app.setEnvironment(environment) }
                val failure = app.failure
                val root = app.renderer.store.roots[1]
                val lastError = app.lastError
                if (failure != null) {
                    Text(
                        failure,
                        color = MaterialTheme.colorScheme.error,
                        modifier = Modifier.padding(16.dp).verticalScroll(rememberScrollState()),
                    )
                } else if (root != null) {
                    Column(modifier = Modifier.fillMaxSize()) {
                        NodeView(root, app, Modifier.weight(1f))
                        if (lastError != null) {
                            Text(
                                lastError,
                                color = MaterialTheme.colorScheme.onErrorContainer,
                                maxLines = 4,
                                modifier = Modifier.fillMaxWidth().background(MaterialTheme.colorScheme.errorContainer).padding(8.dp),
                            )
                        }
                    }
                }
            }
        }
    }
}

private fun colorSchemeOf(context: Context, isDark: Boolean): ColorScheme =
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        if (isDark) dynamicDarkColorScheme(context) else dynamicLightColorScheme(context)
    } else {
        if (isDark) darkColorScheme() else lightColorScheme()
    }

internal fun environmentJson(
    context: Context,
    isDark: Boolean,
    fontScale: Float,
    density: Float,
    viewportWidth: Float,
    viewportHeight: Float,
    insets: androidx.compose.foundation.layout.PaddingValues,
    direction: LayoutDirection,
): String {
    val locale = Locale.getDefault()
    val reduceMotion = Settings.Global.getFloat(context.contentResolver, Settings.Global.ANIMATOR_DURATION_SCALE, 1f) == 0f
    val environment = JsonObject(
        mapOf(
            "colorScheme" to JsonPrimitive(if (isDark) "dark" else "light"),
            "systemColorScheme" to JsonPrimitive(if (isDark) "dark" else "light"),
            "reduceMotion" to JsonPrimitive(reduceMotion),
            "dynamicTypeSize" to JsonPrimitive(dynamicTypeSize(fontScale)),
            "fontScale" to JsonPrimitive(fontScale),
            "pixelRatio" to JsonPrimitive(density),
            "locale" to JsonPrimitive(locale.toLanguageTag()),
            "languages" to JsonArray(listOf(JsonPrimitive(locale.toLanguageTag()))),
            "timeZone" to JsonPrimitive(TimeZone.getDefault().id),
            "layoutDirection" to JsonPrimitive(if (direction == LayoutDirection.Rtl) "rightToLeft" else "leftToRight"),
            "horizontalSizeClass" to kotlinx.serialization.json.JsonNull,
            "verticalSizeClass" to kotlinx.serialization.json.JsonNull,
            "scenePhase" to JsonPrimitive("active"),
            "safeAreaInsets" to JsonObject(
                mapOf(
                    "top" to JsonPrimitive(insets.calculateTopPadding().value),
                    "leading" to JsonPrimitive(insets.calculateLeftPadding(LayoutDirection.Ltr).value),
                    "bottom" to JsonPrimitive(insets.calculateBottomPadding().value),
                    "trailing" to JsonPrimitive(insets.calculateRightPadding(LayoutDirection.Ltr).value),
                ),
            ),
            "keyboardHeight" to JsonPrimitive(0),
            "viewportWidth" to JsonPrimitive(viewportWidth.roundToInt()),
            "viewportHeight" to JsonPrimitive(viewportHeight.roundToInt()),
            "platform" to JsonPrimitive("android"),
            "idiom" to JsonPrimitive("phone"),
            "onLine" to JsonPrimitive(true),
            "userAgent" to JsonPrimitive("SvelteNative Android"),
        ),
    )
    return environment.toString()
}

private fun dynamicTypeSize(fontScale: Float): String = when {
    fontScale < 0.9f -> "small"
    fontScale < 1.1f -> "large"
    fontScale < 1.3f -> "xLarge"
    fontScale < 1.6f -> "xxLarge"
    else -> "accessibility1"
}
