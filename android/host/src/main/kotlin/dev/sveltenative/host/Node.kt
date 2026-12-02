package dev.sveltenative.host

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshots.SnapshotStateList
import androidx.compose.runtime.snapshots.SnapshotStateMap
import kotlinx.serialization.json.JsonElement

internal enum class NodeKind { Fragment, Element, Text }

internal class Node(val id: Int, val kind: NodeKind, val name: String) {
    var parent: Node? = null
    val children: SnapshotStateList<Node> = mutableStateListOf()
    val attributes: SnapshotStateMap<String, JsonElement> = mutableStateMapOf()
    var text: String by mutableStateOf("")
}
