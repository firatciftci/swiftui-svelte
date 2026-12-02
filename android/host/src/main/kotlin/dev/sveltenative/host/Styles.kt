package dev.sveltenative.host

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.doubleOrNull

internal fun Node.attributeNumber(name: String): Float? {
    val primitive = attributes[name] as? JsonPrimitive ?: return null
    if (primitive.isString) return null
    return primitive.doubleOrNull?.toFloat()
}

internal fun Node.attributeText(name: String): String? {
    val primitive = attributes[name] as? JsonPrimitive ?: return null
    return primitive.content
}

internal fun Node.attributeFlag(name: String): Boolean = attributes[name]?.isTruthy() ?: false

internal fun Node.hasAttributeFlag(name: String): Boolean = attributes[name] != null && attributeFlag(name)

internal fun Node.isRemoved(): Boolean = attributeFlag("removed") || attributeFlag("hidden")

internal fun Node.listens(type: String): Boolean {
    val events = attributes["listens"] as? JsonArray ?: return false
    return events.any { (it as? JsonPrimitive)?.content == type }
}

internal fun parseColor(text: String?): Color? {
    if (text == null || !text.startsWith("#")) return null
    val digits = text.substring(1)
    val value = digits.toLongOrNull(16) ?: return null
    return when (digits.length) {
        6 -> Color(
            red = ((value shr 16) and 0xFF).toInt() / 255f,
            green = ((value shr 8) and 0xFF).toInt() / 255f,
            blue = (value and 0xFF).toInt() / 255f,
        )
        8 -> Color(
            red = ((value shr 24) and 0xFF).toInt() / 255f,
            green = ((value shr 16) and 0xFF).toInt() / 255f,
            blue = ((value shr 8) and 0xFF).toInt() / 255f,
            alpha = (value and 0xFF).toInt() / 255f,
        )
        else -> null
    }
}

internal fun Node.edges(name: String): PaddingValues? {
    val edges = attributes[name] as? JsonObject ?: return null
    return PaddingValues(
        start = edges.dp("leading"),
        top = edges.dp("top"),
        end = edges.dp("trailing"),
        bottom = edges.dp("bottom"),
    )
}

private fun JsonObject.dp(key: String): Dp {
    val value = (this[key] as? JsonPrimitive)?.doubleOrNull ?: 0.0
    return value.toFloat().dp
}

internal fun Node.spacing(): Dp = (attributeNumber("spacing") ?: 0f).dp

internal fun Node.isHorizontal(): Boolean = attributeText("direction") == "horizontal"

internal fun Node.horizontalAlignment(): Alignment.Horizontal = when (attributeText("alignment")) {
    "leading" -> Alignment.Start
    "trailing" -> Alignment.End
    else -> Alignment.CenterHorizontally
}

internal fun Node.verticalAlignment(): Alignment.Vertical = when (attributeText("alignment")) {
    "top" -> Alignment.Top
    "bottom" -> Alignment.Bottom
    else -> Alignment.CenterVertically
}

internal fun Node.grows(): Boolean = attributeFlag("grow")

internal fun Modifier.boxModifier(node: Node): Modifier {
    var modifier = this
    node.edges("margin")?.let { modifier = modifier.padding(it) }
    node.attributeNumber("opacity")?.let { modifier = modifier.alpha(it) }
    val radius = node.attributeNumber("radius")?.dp
    if (radius != null) modifier = modifier.clip(RoundedCornerShape(radius))
    parseColor(node.attributeText("background"))?.let { modifier = modifier.background(it) }
    node.edges("padding")?.let { modifier = modifier.padding(it) }
    return modifier
}

@Composable
internal fun textStyleOf(node: Node, base: TextStyle): TextStyle {
    val size = node.attributeNumber("size")
    val color = parseColor(node.attributeText("color"))
    return base.copy(
        fontSize = size?.sp ?: base.fontSize,
        fontWeight = fontWeightOf(node.attributeText("weight")) ?: base.fontWeight,
        color = color ?: base.color,
    )
}

internal fun fontWeightOf(name: String?): FontWeight? = when (name) {
    "ultraLight" -> FontWeight.ExtraLight
    "thin" -> FontWeight.Thin
    "light" -> FontWeight.Light
    "regular" -> FontWeight.Normal
    "medium" -> FontWeight.Medium
    "semibold" -> FontWeight.SemiBold
    "bold" -> FontWeight.Bold
    "heavy" -> FontWeight.ExtraBold
    "black" -> FontWeight.Black
    else -> null
}

@Composable
internal fun headingStyle(name: String, typography: Typography = MaterialTheme.typography): TextStyle = when (name) {
    "h1" -> typography.headlineLarge
    "h2" -> typography.headlineMedium
    "h3" -> typography.headlineSmall
    "h4" -> typography.titleLarge
    "h5" -> typography.titleMedium
    "h6" -> typography.titleSmall
    "small" -> typography.bodySmall
    else -> typography.bodyLarge
}
