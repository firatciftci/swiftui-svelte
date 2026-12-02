@file:OptIn(ExperimentalMaterial3Api::class)

package dev.sveltenative.host

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.Button
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Slider
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TextField
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import kotlinx.serialization.json.JsonPrimitive

internal val renderedElements: Set<String> = setOf(
    "tabview", "tab", "navstack", "screen", "vstack", "hstack", "spacer", "list", "sectionview",
    "txt", "btn", "textfield", "toggle", "slider", "sheet",
    "p", "span", "h1", "h2", "h3", "h4", "h5", "h6", "strong", "b", "em", "i", "u", "s", "del", "code",
    "svg", "g", "path", "rect", "circle", "ellipse", "line", "polyline", "polygon",
)

private val textBlocks = setOf("txt", "p", "span", "h1", "h2", "h3", "h4", "h5", "h6")

@Composable
internal fun NodeView(node: Node, app: SvelteApp, modifier: Modifier = Modifier) {
    if (node.isRemoved()) return
    when (node.kind) {
        NodeKind.Text -> Text(node.text, modifier = modifier, style = MaterialTheme.typography.bodyLarge)
        NodeKind.Fragment -> Column(modifier = modifier) { ColumnChildren(node, app) }
        NodeKind.Element -> Element(node, app, modifier)
    }
}

@Composable
private fun Element(node: Node, app: SvelteApp, modifier: Modifier) {
    when (node.name) {
        in textBlocks -> TextBlock(node, modifier, headingStyle(node.name))
        "vstack" -> Column(
            modifier = modifier.boxModifier(node),
            verticalArrangement = Arrangement.spacedBy(node.spacing()),
            horizontalAlignment = node.horizontalAlignment(),
        ) { ColumnChildren(node, app) }
        "hstack" -> Row(
            modifier = modifier.boxModifier(node),
            horizontalArrangement = Arrangement.spacedBy(node.spacing()),
            verticalAlignment = node.verticalAlignment(),
        ) { RowChildren(node, app) }
        "spacer" -> Spacer(modifier = modifier)
        "btn" -> ButtonView(node, app, modifier)
        "textfield" -> TextFieldView(node, app, modifier)
        "toggle" -> ToggleView(node, app, modifier)
        "slider" -> SliderView(node, app, modifier)
        "svg" -> SvgView(node, modifier)
        "navstack" -> StackView(node, app, modifier)
        "screen" -> ScreenView(node, app, modifier)
        "tabview" -> TabsView(node, app, modifier)
        "sheet" -> SheetView(node, app)
        "list" -> ListView(node, app, modifier)
        else -> app.unsupported(node.name)
    }
}

@Composable
private fun ColumnScope.ColumnChildren(node: Node, app: SvelteApp) {
    for (child in node.children) {
        key(child.id) {
            NodeView(child, app, if (child.grows()) Modifier.weight(1f) else Modifier)
        }
    }
}

@Composable
private fun RowScope.RowChildren(node: Node, app: SvelteApp) {
    for (child in node.children) {
        key(child.id) {
            val grows = child.grows() || (child.kind == NodeKind.Element && child.name == "spacer")
            NodeView(child, app, if (grows) Modifier.weight(1f) else Modifier)
        }
    }
}

@Composable
private fun TextBlock(node: Node, modifier: Modifier, base: TextStyle) {
    Text(text = inlineText(node), modifier = modifier.boxModifier(node), style = textStyleOf(node, base))
}

private fun inlineText(node: Node): AnnotatedString = buildAnnotatedString { appendInline(node) }

private fun AnnotatedString.Builder.appendInline(node: Node) {
    for (child in node.children) {
        when (child.kind) {
            NodeKind.Text -> append(child.text)
            NodeKind.Fragment -> appendInline(child)
            NodeKind.Element -> withStyle(spanStyleOf(child.name)) { appendInline(child) }
        }
    }
}

private fun spanStyleOf(name: String): SpanStyle = when (name) {
    "strong", "b" -> SpanStyle(fontWeight = FontWeight.Bold)
    "em", "i" -> SpanStyle(fontStyle = FontStyle.Italic)
    "u" -> SpanStyle(textDecoration = TextDecoration.Underline)
    "s", "del" -> SpanStyle(textDecoration = TextDecoration.LineThrough)
    else -> SpanStyle()
}

@Composable
private fun ButtonView(node: Node, app: SvelteApp, modifier: Modifier) {
    val enabled = !node.attributeFlag("disabled")
    val styled = modifier.boxModifier(node)
    val onClick = { app.dispatch(node, "click") }
    val label = @Composable { Text(inlineText(node)) }
    when (node.attributeText("variant")) {
        "prominent", "glassProminent" -> Button(onClick = onClick, enabled = enabled, modifier = styled) { label() }
        "bordered", "glass" -> OutlinedButton(onClick = onClick, enabled = enabled, modifier = styled) { label() }
        else -> TextButton(onClick = onClick, enabled = enabled, modifier = styled) { label() }
    }
}

@Composable
private fun TextFieldView(node: Node, app: SvelteApp, modifier: Modifier) {
    val value = node.attributeText("value") ?: ""
    val hint = node.attributeText("placeholder")
    var draft by remember(value) { mutableStateOf(value) }
    TextField(
        value = draft,
        onValueChange = {
            draft = it
            app.edit(node, "value", JsonPrimitive(it), "input")
        },
        enabled = !node.attributeFlag("disabled"),
        placeholder = { if (hint != null) Text(hint) },
        singleLine = true,
        modifier = modifier.boxModifier(node).fillMaxWidth(),
    )
}

@Composable
private fun ToggleView(node: Node, app: SvelteApp, modifier: Modifier) {
    Row(modifier = modifier.boxModifier(node), verticalAlignment = Alignment.CenterVertically) {
        if (node.children.isNotEmpty()) Text(inlineText(node), modifier = Modifier.weight(1f))
        Switch(
            checked = node.attributeFlag("checked"),
            onCheckedChange = { app.edit(node, "checked", JsonPrimitive(it), "change") },
            enabled = !node.attributeFlag("disabled"),
        )
    }
}

@Composable
private fun SliderView(node: Node, app: SvelteApp, modifier: Modifier) {
    val min = node.attributeNumber("min") ?: 0f
    val max = node.attributeNumber("max") ?: 1f
    Slider(
        value = (node.attributeNumber("value") ?: min).coerceIn(min, max),
        onValueChange = { app.edit(node, "value", JsonPrimitive(it.toDouble()), "input") },
        onValueChangeFinished = { node.attributes["value"]?.let { app.dispatch(node, "change", it) } },
        valueRange = min..max,
        enabled = !node.attributeFlag("disabled"),
        modifier = modifier.boxModifier(node),
    )
}

@Composable
private fun StackView(node: Node, app: SvelteApp, modifier: Modifier) {
    val top = node.children.lastOrNull()
    BackHandler(enabled = node.children.size > 1) { app.dispatch(node, "pop", JsonPrimitive(1)) }
    Box(modifier = modifier.boxModifier(node).fillMaxSize()) {
        if (top != null) key(top.id) { NodeView(top, app, Modifier.fillMaxSize()) }
    }
}

@Composable
private fun ScreenView(node: Node, app: SvelteApp, modifier: Modifier) {
    Scaffold(
        modifier = modifier.boxModifier(node),
        topBar = { TopAppBar(title = { Text(node.attributeText("title") ?: "") }) },
    ) { padding ->
        Column(modifier = Modifier.padding(padding).fillMaxSize()) { ColumnChildren(node, app) }
    }
}

@Composable
private fun TabsView(node: Node, app: SvelteApp, modifier: Modifier) {
    val tabs = node.children.filter { it.kind == NodeKind.Element && it.name == "tab" }
    val selection = node.attributes["selection"]
    val selected = tabs.indices.firstOrNull { tabValue(tabs, it) == selection } ?: 0
    Scaffold(
        modifier = modifier.boxModifier(node),
        bottomBar = {
            NavigationBar {
                for ((index, tab) in tabs.withIndex()) {
                    NavigationBarItem(
                        selected = index == selected,
                        onClick = { app.edit(node, "selection", tabValue(tabs, index), "selectionchange") },
                        icon = {},
                        label = { Text(tab.attributeText("title") ?: "") },
                    )
                }
            }
        },
    ) { padding ->
        Box(modifier = Modifier.padding(padding).fillMaxSize()) {
            val current = tabs.getOrNull(selected)
            if (current != null) key(current.id) { Column(Modifier.fillMaxSize()) { ColumnChildren(current, app) } }
        }
    }
}

private fun tabValue(tabs: List<Node>, index: Int) = tabs[index].attributes["value"] ?: JsonPrimitive(index)

@Composable
private fun ListView(node: Node, app: SvelteApp, modifier: Modifier) {
    LazyColumn(modifier = modifier.boxModifier(node).fillMaxSize()) {
        for (child in node.children) {
            if (child.kind == NodeKind.Element && child.name == "sectionview") {
                val header = child.attributeText("header")
                if (header != null) {
                    item(key = "header-${child.id}") {
                        Text(header, style = MaterialTheme.typography.titleSmall, modifier = Modifier.padding(16.dp))
                    }
                }
                items(child.children, key = { it.id }) { row -> NodeView(row, app, Modifier.padding(horizontal = 16.dp, vertical = 8.dp)) }
            } else {
                item(key = child.id) { NodeView(child, app, Modifier.padding(horizontal = 16.dp, vertical = 8.dp)) }
            }
        }
    }
}

@Composable
private fun SheetView(node: Node, app: SvelteApp) {
    if (!node.attributeFlag("presented")) return
    ModalBottomSheet(onDismissRequest = { app.edit(node, "presented", JsonPrimitive(false), "presentedchange") }) {
        Column { ColumnChildren(node, app) }
    }
}
