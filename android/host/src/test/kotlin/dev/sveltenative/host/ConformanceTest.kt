package dev.sveltenative.host

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.int
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File

class ConformanceTest {
    @Test
    fun replaysTheSharedFixtures() {
        val fixture = Json.parseToJsonElement(File(FIXTURE).readText()).jsonObject
        assertEquals(PROTOCOL, fixture["protocol"]!!.jsonPrimitive.int)
        val failures = ArrayList<String>()
        for (case in fixture["cases"]!!.jsonArray) {
            val caseObject = case.jsonObject
            val label = caseObject["label"]!!.jsonPrimitive.content
            val renderer = Renderer()
            for (batch in caseObject["batches"]!!.jsonArray) {
                val entry = batch.jsonObject
                val commit = entry["commit"]!!.jsonPrimitive.content
                val expected = entry["result"]!!.jsonPrimitive.content
                val outcome = runCatching { renderer.commit(commit) }
                val actual = outcome.exceptionOrNull()?.let { error ->
                    when (error) {
                        is ProtocolMismatchException -> "incompatible"
                        is BridgeException -> "malformed"
                        else -> "error: $error"
                    }
                } ?: "applied"
                if (actual != expected) failures += "$label: expected $expected, got $actual for $commit"
            }
            val tree = caseObject["tree"]?.jsonPrimitive?.content
            if (tree != null) {
                val actual = serialize(renderer.store.roots.maxByOrNull { it.key }?.value)
                if (actual != tree) failures += "$label: tree\n$actual\nexpected\n$tree"
            }
        }
        assertTrue(failures.joinToString("\n\n"), failures.isEmpty())
    }

    @Test
    fun reproducesTheRendererLog() {
        val log = Json.parseToJsonElement(File(RENDERER_LOG).readText()).jsonObject
        val renderer = Renderer()
        val failures = ArrayList<String>()
        for (step in log["steps"]!!.jsonArray) {
            val stepObject = step.jsonObject
            val label = stepObject["label"]!!.jsonPrimitive.content
            for (commit in stepObject["commits"]!!.jsonArray) {
                runCatching { renderer.commit(commit.jsonPrimitive.content) }
                    .onFailure { failures += "$label: $it" }
            }
            val expected = stepObject["tree"]!!.jsonPrimitive.content
            val actual = serialize(renderer.store.roots.maxByOrNull { it.key }?.value)
            if (actual != expected) failures += "$label: tree\n$actual\nexpected\n$expected"
        }
        assertTrue(failures.joinToString("\n\n"), failures.isEmpty())
    }

    private fun serialize(node: Node?, depth: Int = 0): String {
        if (node == null) return ""
        val indent = "  ".repeat(depth)
        val line = when (node.kind) {
            NodeKind.Fragment -> "${indent}#fragment"
            NodeKind.Element -> {
                val attributes = node.attributes.entries.sortedBy { it.key }
                    .joinToString("") { " ${it.key}=${canonical(it.value)}" }
                "$indent<${node.name}$attributes>"
            }
            NodeKind.Text -> "$indent#text ${JsonPrimitive(node.text)}"
        }
        return (listOf(line) + node.children.map { serialize(it, depth + 1) }).joinToString("\n")
    }

    private fun canonical(value: JsonElement): String = when (value) {
        is JsonArray -> "[${value.joinToString(",") { canonical(it) }}]"
        is JsonObject -> "{${value.entries.sortedBy { it.key }.joinToString(",") { "${JsonPrimitive(it.key)}:${canonical(it.value)}" }}}"
        is JsonPrimitive -> value.toString()
    }

    private companion object {
        const val FIXTURE = "../../conformance/batches.json"
        const val RENDERER_LOG = "../../conformance/renderer.json"
    }
}
