@file:OptIn(ExperimentalMaterial3Api::class)

package dev.sveltenative.host

import android.graphics.BitmapFactory
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Button
import androidx.compose.material3.Checkbox
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Slider
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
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
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.graphics.Color
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.doubleOrNull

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
        "p", "span", "strong", "em", "small", "code" -> InlineText(node, modifier, MaterialTheme.typography.bodyLarge)
        "h1", "h2", "h3", "h4", "h5", "h6" -> InlineText(node, modifier, headingStyle(node.name))
        "button" -> ButtonView(node, app, modifier)
        "input" -> InputView(node, app, modifier)
        "img" -> ImageView(node, modifier)
        "sn-icon" -> IconView(node, modifier)
        "sn-stack" -> StackView(node, app, modifier)
        "sn-screen" -> ScreenView(node, app, modifier)
        "sn-tabs" -> TabsView(node, app, modifier)
        "dialog" -> DialogView(node, app)
        "sn-list" -> ListView(node, app, modifier)
        else -> LayoutView(node, app, modifier)
    }
}

@Composable
private fun LayoutView(node: Node, app: SvelteApp, modifier: Modifier) {
    val base = modifier.boxModifier(node)
    if (node.isHorizontal()) {
        Row(
            modifier = base,
            horizontalArrangement = Arrangement.spacedBy(node.spacing()),
            verticalAlignment = node.verticalAlignment(),
        ) { RowChildren(node, app) }
    } else {
        Column(
            modifier = base,
            verticalArrangement = Arrangement.spacedBy(node.spacing()),
            horizontalAlignment = node.horizontalAlignment(),
        ) { ColumnChildren(node, app) }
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
            NodeView(child, app, if (child.grows()) Modifier.weight(1f) else Modifier)
        }
    }
}

@Composable
private fun InlineText(node: Node, modifier: Modifier, base: TextStyle) {
    val text = buildAnnotatedString { appendInline(node) }
    Text(text = text, modifier = modifier.boxModifier(node), style = textStyleOf(node, base))
}

private fun AnnotatedString.Builder.appendInline(node: Node) {
    for (child in node.children) {
        when (child.kind) {
            NodeKind.Text -> append(child.text)
            NodeKind.Element -> when (child.name) {
                "strong" -> withStyle(SpanStyle(fontWeight = FontWeight.Bold)) { appendInline(child) }
                "em" -> withStyle(SpanStyle(fontStyle = FontStyle.Italic)) { appendInline(child) }
                else -> appendInline(child)
            }
            NodeKind.Fragment -> appendInline(child)
        }
    }
}

@Composable
private fun ButtonView(node: Node, app: SvelteApp, modifier: Modifier) {
    val label = node.attributeText("aria-label")
    Button(
        onClick = { app.dispatch(node.id, "click") },
        enabled = !node.attributeFlag("disabled"),
        modifier = modifier.boxModifier(node).semantics { if (label != null) contentDescription = label },
    ) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            RowChildren(node, app)
        }
    }
}

@Composable
private fun InputView(node: Node, app: SvelteApp, modifier: Modifier) {
    val type = node.attributeText("type") ?: "text"
    val enabled = !node.attributeFlag("disabled")
    val styled = modifier.boxModifier(node)
    when {
        type == "checkbox" && node.attributeFlag("switch") -> Switch(
            checked = node.attributeFlag("checked"),
            onCheckedChange = { app.dispatch(node.id, "change", JsonPrimitive(it)) },
            enabled = enabled,
            modifier = styled,
        )
        type == "checkbox" -> Checkbox(
            checked = node.attributeFlag("checked"),
            onCheckedChange = { app.dispatch(node.id, "change", JsonPrimitive(it)) },
            enabled = enabled,
            modifier = styled,
        )
        type == "range" -> {
            val min = node.attributeNumber("min") ?: 0f
            val max = node.attributeNumber("max") ?: 100f
            val value = (node.attributes["value"] as? JsonPrimitive)?.doubleOrNull?.toFloat() ?: min
            Slider(
                value = value,
                onValueChange = { app.dispatch(node.id, "input", JsonPrimitive(it.toDouble())) },
                valueRange = min..max,
                enabled = enabled,
                modifier = styled,
            )
        }
        else -> TextInput(node, app, type, enabled, styled)
    }
}

@Composable
private fun TextInput(node: Node, app: SvelteApp, type: String, enabled: Boolean, modifier: Modifier) {
    val value = node.attributeText("value") ?: ""
    val hint = node.attributeText("placeholder")
    var draft by remember(value) { mutableStateOf(value) }
    TextField(
        value = draft,
        onValueChange = {
            draft = it
            app.dispatch(node.id, "input", JsonPrimitive(it))
        },
        enabled = enabled,
        placeholder = { if (hint != null) Text(hint) },
        singleLine = type != "textarea",
        visualTransformation = if (type == "password") PasswordVisualTransformation() else VisualTransformation.None,
        keyboardOptions = KeyboardOptions(keyboardType = keyboardTypeOf(type)),
        modifier = modifier.fillMaxWidth(),
    )
}

private fun keyboardTypeOf(type: String): KeyboardType = when (type) {
    "email" -> KeyboardType.Email
    "number" -> KeyboardType.Number
    "password" -> KeyboardType.Password
    "tel" -> KeyboardType.Phone
    "url" -> KeyboardType.Uri
    else -> KeyboardType.Text
}

@Composable
private fun ImageView(node: Node, modifier: Modifier) {
    val context = LocalContext.current
    val source = node.attributeText("src") ?: return
    val bitmap = remember(source) {
        runCatching { context.assets.open(source).use { BitmapFactory.decodeStream(it) } }.getOrNull()
    } ?: return
    Image(
        bitmap = bitmap.asImageBitmap(),
        contentDescription = node.attributeText("alt"),
        modifier = modifier.boxModifier(node),
    )
}

@Composable
private fun IconView(node: Node, modifier: Modifier) {
    val name = node.attributeText("name") ?: return
    val vector = IconRegistry.resolve(LocalContext.current, name) ?: return
    val size = node.attributeNumber("size")?.dp
    Icon(
        imageVector = vector,
        contentDescription = node.attributeText("aria-label"),
        tint = parseColor(node.attributeText("color")) ?: Color.Unspecified,
        modifier = modifier.boxModifier(node).let { if (size != null) it.size(size) else it },
    )
}

@Composable
private fun StackView(node: Node, app: SvelteApp, modifier: Modifier) {
    val top = node.children.lastOrNull()
    BackHandler(enabled = node.children.size > 1) { app.dispatch(node.id, "pop", JsonPrimitive(1)) }
    Box(modifier = modifier.boxModifier(node).fillMaxSize()) {
        if (top != null) key(top.id) { NodeView(top, app, Modifier.fillMaxSize()) }
    }
}

@Composable
private fun ScreenView(node: Node, app: SvelteApp, modifier: Modifier) {
    val stack = node.parent
    val canGoBack = (stack?.children?.size ?: 0) > 1
    val title = node.attributeText("title") ?: ""
    Scaffold(
        modifier = modifier.boxModifier(node),
        topBar = {
            TopAppBar(
                title = { Text(title) },
                navigationIcon = {
                    if (stack != null && canGoBack) {
                        val back = IconRegistry.resolve(LocalContext.current, "material-symbols:arrow-back")
                        IconButton(onClick = { app.dispatch(stack.id, "pop", JsonPrimitive(1)) }) {
                            if (back != null) Icon(back, contentDescription = "Back")
                        }
                    }
                },
            )
        },
    ) { padding ->
        Column(modifier = Modifier.padding(padding).fillMaxSize()) { ColumnChildren(node, app) }
    }
}

@Composable
private fun TabsView(node: Node, app: SvelteApp, modifier: Modifier) {
    val tabs = node.children.filter { it.kind == NodeKind.Element && it.name == "sn-tab" }
    val selected = node.attributeNumber("selected")?.toInt() ?: 0
    Scaffold(
        modifier = modifier.boxModifier(node),
        bottomBar = {
            NavigationBar {
                for ((index, tab) in tabs.withIndex()) {
                    NavigationBarItem(
                        selected = index == selected,
                        onClick = { app.dispatch(node.id, "change", JsonPrimitive(index)) },
                        icon = {
                            val icon = tab.attributeText("icon")?.let { IconRegistry.resolve(LocalContext.current, it) }
                            if (icon != null) Icon(icon, contentDescription = null)
                        },
                        label = { Text(tab.attributeText("label") ?: "") },
                    )
                }
            }
        },
    ) { padding ->
        Box(modifier = Modifier.padding(padding).fillMaxSize()) {
            val current = tabs.getOrNull(selected)
            if (current != null) key(current.id) { NodeView(current, app, Modifier.fillMaxSize()) }
        }
    }
}

@Composable
private fun ListView(node: Node, app: SvelteApp, modifier: Modifier) {
    LazyColumn(modifier = modifier.boxModifier(node).fillMaxSize()) {
        for (child in node.children) {
            if (child.kind == NodeKind.Element && child.name == "sn-section") {
                val header = child.attributeText("header")
                if (header != null) {
                    item(key = "header-${child.id}") {
                        Text(header, style = MaterialTheme.typography.titleSmall, modifier = Modifier.padding(16.dp))
                    }
                }
                items(child.children, key = { it.id }) { row -> NodeView(row, app) }
            } else {
                item(key = child.id) { NodeView(child, app) }
            }
        }
    }
}

@Composable
private fun DialogView(node: Node, app: SvelteApp) {
    if (!node.attributeFlag("open")) return
    ModalBottomSheet(onDismissRequest = { app.dispatch(node.id, "presentedchange", JsonPrimitive(false)) }) {
        Column(modifier = Modifier.padding(PaddingValues(horizontal = 16.dp, vertical = 8.dp))) {
            ColumnChildren(node, app)
        }
    }
}
