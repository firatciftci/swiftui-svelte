package dev.sveltenative.host

import android.content.Context
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.unit.dp
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.doubleOrNull
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive

internal object IconRegistry {
    private const val ASSET = "svelte-native/icons.json"
    private const val DEFAULT_SET = "material-symbols"

    private var sources: JsonObject? = null
    private val vectors = HashMap<String, ImageVector>()

    fun resolve(context: Context, name: String): ImageVector? {
        val key = if (name.contains(':')) name else "$DEFAULT_SET:$name"
        vectors[key]?.let { return it }
        val source = (sources ?: load(context).also { sources = it })[key]?.jsonObject ?: return null
        val vector = build(key, source)
        vectors[key] = vector
        return vector
    }

    private fun load(context: Context): JsonObject =
        runCatching { context.assets.open(ASSET).bufferedReader().use { Json.parseToJsonElement(it.readText()) } }
            .getOrNull()
            ?.jsonObject
            ?: JsonObject(emptyMap())

    private fun build(name: String, source: JsonObject): ImageVector {
        val width = source.number("width") ?: 24f
        val height = source.number("height") ?: 24f
        val builder = ImageVector.Builder(
            name = name,
            defaultWidth = width.dp,
            defaultHeight = height.dp,
            viewportWidth = width,
            viewportHeight = height,
        )
        val paths = source["paths"] as? JsonArray ?: JsonArray(emptyList())
        for (path in paths) {
            builder.addPath(
                pathData = PathParser().parsePathString((path as JsonPrimitive).content).toNodes(),
                fill = SolidColor(Color.Black),
            )
        }
        return builder.build()
    }

    private fun JsonObject.number(key: String): Float? = (this[key] as? JsonPrimitive)?.doubleOrNull?.toFloat()
}
