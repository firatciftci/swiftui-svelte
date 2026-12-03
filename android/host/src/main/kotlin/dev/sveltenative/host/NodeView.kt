package dev.sveltenative.host

import androidx.compose.foundation.layout.Column
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.key
import androidx.compose.ui.Modifier

@Composable
internal fun NodeView(node: Node, app: SvelteApp, modifier: Modifier = Modifier) {
    when (node.kind) {
        NodeKind.Text -> Text(node.text, modifier = modifier, style = MaterialTheme.typography.bodyLarge)
        NodeKind.Fragment -> Children(node, app, modifier)
        NodeKind.Element -> {
            app.unsupported(node.name)
            Children(node, app, modifier)
        }
    }
}

@Composable
private fun Children(node: Node, app: SvelteApp, modifier: Modifier) {
    Column(modifier = modifier) {
        for (child in node.children) key(child.id) { NodeView(child, app) }
    }
}
