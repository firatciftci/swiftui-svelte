package dev.sveltenative.host

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.size
import androidx.compose.material3.LocalContentColor
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.RoundRect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.graphics.drawscope.translate
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.doubleOrNull

private class Paint(
    val fill: Color?,
    val stroke: Color?,
    val strokeWidth: Float,
    val cap: StrokeCap,
    val join: StrokeJoin,
    val opacity: Float,
)

@Composable
internal fun SvgView(node: Node, modifier: Modifier) {
    val current = LocalContentColor.current
    val box = node.attributeText("viewBox")?.split(' ', ',')?.mapNotNull { it.toFloatOrNull() }?.takeIf { it.size == 4 }
    val width = node.svgNumber("width") ?: box?.get(2) ?: DEFAULT_SIZE
    val height = node.svgNumber("height") ?: box?.get(3) ?: DEFAULT_SIZE
    val label = node.attributeText("aria-label")
    val root = Paint(Color.Black, null, 1f, StrokeCap.Butt, StrokeJoin.Miter, 1f)
    Canvas(
        modifier = modifier.boxModifier(node).size(width.dp, height.dp).semantics { if (label != null) contentDescription = label },
    ) {
        val origin = box ?: listOf(0f, 0f, width, height)
        scale(size.width / origin[2], size.height / origin[3], pivot = Offset.Zero) {
            translate(-origin[0], -origin[1]) { drawShape(node, inherit(node, root, current), current) }
        }
    }
}

private fun DrawScope.drawShape(node: Node, paint: Paint, current: Color) {
    for (child in node.children) {
        if (child.kind != NodeKind.Element || child.attributeText("display") == "none") continue
        val own = inherit(child, paint, current)
        if (child.name == "g") {
            drawShape(child, own, current)
            continue
        }
        val path = child.toPath() ?: continue
        own.fill?.let { drawPath(path, it, alpha = own.opacity) }
        own.stroke?.let { drawPath(path, it, alpha = own.opacity, style = Stroke(own.strokeWidth, cap = own.cap, join = own.join)) }
    }
}

private fun inherit(node: Node, parent: Paint, current: Color) = Paint(
    fill = node.attributeText("fill")?.let { paintColor(it, current) } ?: parent.fill.takeIf { node.attributes["fill"] == null },
    stroke = node.attributeText("stroke")?.let { paintColor(it, current) } ?: parent.stroke.takeIf { node.attributes["stroke"] == null },
    strokeWidth = node.svgNumber("stroke-width") ?: parent.strokeWidth,
    cap = when (node.attributeText("stroke-linecap")) {
        "round" -> StrokeCap.Round
        "square" -> StrokeCap.Square
        "butt" -> StrokeCap.Butt
        else -> parent.cap
    },
    join = when (node.attributeText("stroke-linejoin")) {
        "round" -> StrokeJoin.Round
        "bevel" -> StrokeJoin.Bevel
        "miter" -> StrokeJoin.Miter
        else -> parent.join
    },
    opacity = parent.opacity * (node.svgNumber("opacity") ?: 1f),
)

private fun paintColor(text: String, current: Color): Color? = when (text) {
    "none", "transparent" -> null
    "currentColor" -> current
    else -> parseColor(text) ?: runCatching { Color(android.graphics.Color.parseColor(text)) }.getOrNull()
}

private fun Node.svgNumber(name: String): Float? {
    val primitive = attributes[name] as? JsonPrimitive ?: return null
    return primitive.doubleOrNull?.toFloat() ?: primitive.content.removeSuffix("px").toFloatOrNull()
}

private fun Node.toPath(): Path? {
    fun number(name: String) = svgNumber(name) ?: 0f
    return when (name) {
        "path" -> attributeText("d")?.let { runCatching { PathParser().parsePathString(it).toPath() }.getOrNull() }
        "rect" -> Path().apply {
            val rx = svgNumber("rx") ?: svgNumber("ry") ?: 0f
            val ry = svgNumber("ry") ?: rx
            val bounds = Rect(number("x"), number("y"), number("x") + number("width"), number("y") + number("height"))
            addRoundRect(RoundRect(bounds, CornerRadius(rx, ry)))
        }
        "circle" -> Path().apply {
            val r = number("r")
            addOval(Rect(number("cx") - r, number("cy") - r, number("cx") + r, number("cy") + r))
        }
        "ellipse" -> Path().apply {
            addOval(Rect(number("cx") - number("rx"), number("cy") - number("ry"), number("cx") + number("rx"), number("cy") + number("ry")))
        }
        "line" -> Path().apply {
            moveTo(number("x1"), number("y1"))
            lineTo(number("x2"), number("y2"))
        }
        "polyline", "polygon" -> {
            val points = attributeText("points")?.split(' ', ',')?.mapNotNull { it.toFloatOrNull() } ?: return null
            if (points.size < 2) return null
            Path().apply {
                moveTo(points[0], points[1])
                for (index in 2 until points.size - 1 step 2) lineTo(points[index], points[index + 1])
                if (name == "polygon") close()
            }
        }
        else -> null
    }
}

private const val DEFAULT_SIZE = 24f
