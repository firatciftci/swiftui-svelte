package dev.sveltenative.host

import androidx.compose.runtime.mutableStateMapOf
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull

internal class NodeStore {
    private val nodes = HashMap<Int, Node>()
    val roots = mutableStateMapOf<Int, Node>()

    fun apply(ops: List<BridgeOp>) {
        for (op in ops) {
            if (op is BridgeOp.Root && op.protocol != PROTOCOL) throw ProtocolMismatchException(op.protocol)
        }
        val journal = ArrayList<() -> Unit>()
        try {
            for (op in ops) apply(op, journal)
        } catch (error: RuntimeException) {
            for (undo in journal.asReversed()) undo()
            throw error
        }
    }

    private fun apply(op: BridgeOp, journal: MutableList<() -> Unit>) {
        when (op) {
            is BridgeOp.Root -> root(op, journal)
            is BridgeOp.Insert -> {
                val parent = nodes[op.parent] ?: throw BridgeException("Insert into unknown parent ${op.parent}.")
                val created = build(op.node, HashSet())
                register(created)
                journal += { unregister(created) }
                place(parent, created, op.before, journal)
            }
            is BridgeOp.Move -> {
                val node = nodes[op.id] ?: throw BridgeException("Move of unknown node ${op.id}.")
                val parent = nodes[op.parent] ?: throw BridgeException("Move into unknown parent ${op.parent}.")
                if (contains(node, parent)) throw BridgeException("Node ${op.id} moved into its own subtree.")
                detach(node, journal)
                place(parent, node, op.before, journal)
            }
            is BridgeOp.Remove -> {
                val node = nodes[op.id] ?: return
                detach(node, journal)
                unregister(node, journal)
            }
            is BridgeOp.Attribute -> {
                val node = nodes[op.id] ?: return
                if (op.value is JsonNull) unset(node, op.name, journal) else set(node, op.name, op.value, journal)
            }
            is BridgeOp.Unattribute -> {
                val node = nodes[op.id] ?: return
                unset(node, op.name, journal)
            }
            is BridgeOp.Text -> {
                val node = nodes[op.id] ?: return
                val previous = node.text
                node.text = op.text
                journal += { node.text = previous }
            }
        }
    }

    private fun root(op: BridgeOp.Root, journal: MutableList<() -> Unit>) {
        val fragment = Node(op.id, NodeKind.Fragment, "")
        register(fragment)
        val previous = roots.put(op.mount, fragment)
        journal += {
            unregister(fragment)
            if (previous == null) roots.remove(op.mount) else roots[op.mount] = previous
        }
    }

    private fun build(record: NodeRecord, seen: MutableSet<Int>): Node {
        if (nodes.containsKey(record.id) || !seen.add(record.id)) {
            throw BridgeException("Node ${record.id} was inserted while still in the tree.")
        }
        return when (record) {
            is NodeRecord.Text -> Node(record.id, NodeKind.Text, "").also { it.text = record.text }
            is NodeRecord.Element -> {
                val node = Node(record.id, NodeKind.Element, record.name)
                for ((name, value) in record.attributes) {
                    if (value !is JsonNull) node.attributes[name] = value
                }
                for (child in record.children) {
                    val built = build(child, seen)
                    built.parent = node
                    node.children += built
                }
                node
            }
        }
    }

    private fun place(parent: Node, node: Node, before: Int, journal: MutableList<() -> Unit>) {
        val index = if (before == 0) {
            parent.children.size
        } else {
            parent.children.indexOfFirst { it.id == before }.takeIf { it >= 0 }
                ?: throw BridgeException("Anchor $before is not a child of ${parent.id}.")
        }
        parent.children.add(index, node)
        node.parent = parent
        journal += {
            parent.children.remove(node)
            node.parent = null
        }
    }

    private fun detach(node: Node, journal: MutableList<() -> Unit>) {
        val parent = node.parent ?: return
        val index = parent.children.indexOf(node)
        parent.children.removeAt(index)
        node.parent = null
        journal += {
            parent.children.add(index, node)
            node.parent = parent
        }
    }

    private fun unregister(node: Node, journal: MutableList<() -> Unit>) {
        val mounts = roots.entries.filter { it.value === node }.map { it.key to it.value }
        mounts.forEach { roots.remove(it.first) }
        unregister(node)
        journal += {
            register(node)
            for ((mount, root) in mounts) roots[mount] = root
        }
    }

    private fun set(node: Node, name: String, value: JsonElement, journal: MutableList<() -> Unit>) {
        val previous = node.attributes.put(name, value)
        journal += {
            if (previous == null) node.attributes.remove(name) else node.attributes[name] = previous
        }
    }

    private fun unset(node: Node, name: String, journal: MutableList<() -> Unit>) {
        val previous = node.attributes.remove(name) ?: return
        journal += { node.attributes[name] = previous }
    }

    private fun register(node: Node) {
        nodes[node.id] = node
        for (child in node.children) register(child)
    }

    private fun unregister(node: Node) {
        nodes.remove(node.id)
        for (child in node.children) unregister(child)
    }

    private fun contains(ancestor: Node, candidate: Node): Boolean {
        var current: Node? = candidate
        while (current != null) {
            if (current === ancestor) return true
            current = current.parent
        }
        return false
    }

    fun node(id: Int): Node? = nodes[id]

    val size: Int get() = nodes.size
}

internal class Renderer {
    private val reader = BridgeReader()
    val store = NodeStore()

    fun commit(json: String) {
        val batch = reader.read(json)
        store.apply(batch.ops)
        reader.accept(batch)
    }
}
