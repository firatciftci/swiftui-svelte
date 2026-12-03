package dev.sveltenative.host

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.intOrNull

internal const val PROTOCOL = 5

internal class BridgeException(message: String) : RuntimeException(message)

internal class ProtocolMismatchException(val bundled: Int) :
    RuntimeException("The bundle uses bridge protocol $bundled, but this host implements protocol $PROTOCOL.")

internal sealed interface BridgeOp {
    data class Root(val id: Int, val protocol: Int, val mount: Int) : BridgeOp
    data class Insert(val parent: Int, val before: Int, val node: NodeRecord) : BridgeOp
    data class Move(val parent: Int, val before: Int, val id: Int) : BridgeOp
    data class Remove(val id: Int) : BridgeOp
    data class Attribute(val id: Int, val name: String, val value: JsonElement) : BridgeOp
    data class Unattribute(val id: Int, val name: String) : BridgeOp
    data class Text(val id: Int, val text: String) : BridgeOp
}

internal sealed interface NodeRecord {
    val id: Int

    data class Text(override val id: Int, val text: String) : NodeRecord

    data class Element(
        override val id: Int,
        val name: String,
        val attributes: List<Pair<String, JsonElement>>,
        val children: List<NodeRecord>,
    ) : NodeRecord
}

internal class Batch(val ops: List<BridgeOp>, val names: List<String>)

internal class BridgeReader {
    private val names = ArrayList<String>()

    fun read(json: String): Batch {
        val tokens = try {
            PARSER.parseToJsonElement(json) as? JsonArray
                ?: throw BridgeException("A batch must be a JSON array.")
        } catch (error: IllegalArgumentException) {
            throw BridgeException("A batch is not valid JSON: ${error.message}")
        }
        checkStrings(json)
        checkLiterals(tokens)
        val cursor = Cursor(tokens, names)
        val ops = ArrayList<BridgeOp>()
        while (!cursor.isDone) cursor.operation()?.let { ops += it }
        return Batch(ops, cursor.pendingNames)
    }

    fun accept(batch: Batch) {
        names += batch.names
    }

    private class Cursor(private val tokens: JsonArray, private val names: List<String>) {
        private var index = 0
        val pendingNames = ArrayList<String>()

        val isDone: Boolean get() = index >= tokens.size

        private fun next(): JsonElement {
            if (isDone) throw BridgeException("The batch ended in the middle of an operation.")
            return tokens[index++]
        }

        private fun int(): Int {
            val value = next()
            val primitive = value as? JsonPrimitive
            if (primitive == null || primitive.isString) throw BridgeException("Expected an integer, got $value.")
            return primitive.intOrNull ?: throw BridgeException("Expected an integer, got $value.")
        }

        private fun string(): String {
            val primitive = next() as? JsonPrimitive
            if (primitive == null || !primitive.isString) throw BridgeException("Expected a string.")
            return primitive.content
        }

        private fun name(): String {
            val reference = int()
            if (reference < 0) throw BridgeException("Unknown name index $reference.")
            if (reference < names.size) return names[reference]
            return pendingNames.getOrNull(reference - names.size)
                ?: throw BridgeException("Unknown name index $reference.")
        }

        private fun count(): Int {
            val count = int()
            if (count < 0) throw BridgeException("Expected a count, got $count.")
            if (count > tokens.size - index) throw BridgeException("A count of $count runs past the end of the batch.")
            return count
        }

        private fun value(): JsonElement {
            val value = next()
            if (depthOf(value) > MAX_VALUE_DEPTH) {
                throw BridgeException("An attribute value is nested more than $MAX_VALUE_DEPTH levels deep.")
            }
            return value
        }

        private fun nodeId(): Int {
            val id = int()
            if (id == 0) throw BridgeException("Node ID 0 is reserved.")
            return id
        }

        fun operation(): BridgeOp? {
            return when (val opcode = int()) {
                0 -> BridgeOp.Root(id = int(), protocol = int(), mount = int())
                1, 8 -> BridgeOp.Insert(parent = int(), before = int(), node = record(depth = 1))
                2 -> BridgeOp.Move(parent = int(), before = int(), id = nodeId())
                3 -> BridgeOp.Remove(id = nodeId())
                4 -> BridgeOp.Attribute(id = nodeId(), name = name(), value = value())
                5 -> BridgeOp.Unattribute(id = nodeId(), name = name())
                6 -> BridgeOp.Text(id = nodeId(), text = string())
                7 -> {
                    pendingNames += string()
                    null
                }
                else -> throw BridgeException("Unknown opcode $opcode.")
            }
        }

        private fun record(depth: Int): NodeRecord {
            if (depth > MAX_DEPTH) throw BridgeException("A node is nested more than $MAX_DEPTH levels deep.")
            val id = int()
            if (id < 0) return NodeRecord.Text(-id, string())
            if (id == 0) throw BridgeException("Node ID 0 is reserved.")
            val name = name()
            val attributeCount = count()
            val attributes = ArrayList<Pair<String, JsonElement>>(attributeCount)
            repeat(attributeCount) { attributes += name() to value() }
            val childCount = count()
            val children = ArrayList<NodeRecord>(childCount)
            repeat(childCount) { children += record(depth + 1) }
            return NodeRecord.Element(id, name, attributes, children)
        }
    }

    private companion object {
        const val MAX_DEPTH = 1024
        const val MAX_VALUE_DEPTH = 512
        val PARSER = Json { maxNestingDepth = MAX_VALUE_DEPTH + 1 }
        val NUMBER = Regex("-?(0|[1-9][0-9]*)(\\.[0-9]+)?([eE][+-]?[0-9]+)?")
        val KEYWORDS = setOf("true", "false", "null")

        fun checkStrings(json: String) {
            var isInString = false
            var isEscaped = false
            for (char in json) {
                when {
                    isEscaped -> isEscaped = false
                    char == '\\' -> isEscaped = isInString
                    char == '"' -> isInString = !isInString
                    isInString && char < ' ' -> throw BridgeException("A string in the batch holds a raw control character.")
                }
            }
        }

        fun checkLiterals(tokens: JsonArray) {
            val pending = ArrayDeque<JsonElement>(tokens)
            while (pending.isNotEmpty()) {
                when (val element = pending.removeLast()) {
                    is JsonArray -> pending.addAll(element)
                    is JsonObject -> pending.addAll(element.values)
                    is JsonPrimitive -> if (!element.isString && element.content !in KEYWORDS && !NUMBER.matches(element.content)) {
                        throw BridgeException("The batch holds ${element.content}, which isn't a JSON value.")
                    }
                }
            }
        }

        fun depthOf(value: JsonElement): Int {
            var deepest = 0
            val pending = ArrayDeque<Pair<JsonElement, Int>>()
            pending.addLast(value to 0)
            while (pending.isNotEmpty()) {
                val (element, depth) = pending.removeLast()
                val children = when (element) {
                    is JsonArray -> element
                    is JsonObject -> element.values
                    else -> continue
                }
                deepest = maxOf(deepest, depth + 1)
                for (child in children) pending.addLast(child to depth + 1)
            }
            return deepest
        }
    }
}
