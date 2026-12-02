package dev.sveltenative.example

import android.util.Log
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createEmptyComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.lifecycle.ViewModelProvider
import androidx.test.core.app.ActivityScenario
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import dev.sveltenative.host.SvelteApp
import dev.sveltenative.host.threadInstructions
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.longOrNull
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class BenchmarkTest {
    @get:Rule
    val rule = createEmptyComposeRule()

    @Test
    fun svelteNative() {
        val launched = mainInstructions()
        ActivityScenario.launch(MainActivity::class.java).use { scenario ->
            awaitText("Hello, Svelte Native")
            var app: SvelteApp? = null
            scenario.onActivity { app = ViewModelProvider(it)[AppModel::class.java].app }
            val svelte = checkNotNull(app)
            report("svelte", "startup", "first", subtract(mainInstructions(), launched), counters(svelte))
            rule.onNodeWithText("Bench").performClick()
            awaitText("idle, 0 rows")
            runScenarios("svelte") { counters(svelte) }
        }
    }

    @Test
    fun plainCompose() {
        val launched = mainInstructions()
        ActivityScenario.launch(TwinActivity::class.java).use {
            awaitText("idle, 0 rows")
            report("compose", "startup", "first", subtract(mainInstructions(), launched), emptyMap())
            runScenarios("compose") { emptyMap() }
        }
    }

    private fun runScenarios(app: String, read: () -> Map<String, Long>) {
        for (pass in listOf("cold", "warm")) {
            for (name in SCENARIOS) {
                rule.waitForIdle()
                val mainBefore = mainInstructions()
                val before = read()
                rule.onNodeWithText(name.replaceFirstChar { it.uppercase() }).assertIsDisplayed().performClick()
                awaitText("$name, ${if (name == "clear") 0 else ROWS} rows")
                rule.waitForIdle()
                val after = read()
                report(app, name, pass, subtract(mainInstructions(), mainBefore), after.mapValues { (key, value) -> value - (before[key] ?: 0) })
            }
        }
    }

    private fun counters(app: SvelteApp): Map<String, Long> =
        Json.parseToJsonElement(app.counters()).jsonObject.mapNotNull { (key, value) ->
            (value as? JsonPrimitive)?.longOrNull?.let { key to it }
        }.toMap()

    private fun mainInstructions(): Long {
        var count = -1L
        InstrumentationRegistry.getInstrumentation().runOnMainSync { count = threadInstructions() }
        return count
    }

    private fun subtract(after: Long, before: Long): Long = if (after < 0 || before < 0) -1 else after - before

    private fun awaitText(text: String) {
        rule.waitUntil(TIMEOUT_MS) {
            rule.onAllNodesWithText(text).fetchSemanticsNodes().isNotEmpty()
        }
    }

    private fun report(app: String, scenario: String, pass: String, main: Long, counters: Map<String, Long>) {
        val javascript = counters["instructions"]?.let { if (it < 0) -1 else it } ?: -1
        val fields = listOf(
            "main=$main",
            "js=$javascript",
            "batches=${counters["batches"] ?: 0}",
            "bytes=${counters["batchBytes"] ?: 0}",
            "jsAllocated=${counters["hermes_totalAllocatedBytes"] ?: 0}",
            "collections=${counters["hermes_numCollections"] ?: 0}",
            "nodes=${counters["nodes"] ?: 0}",
        )
        Log.i(TAG, "BENCH|$app|$scenario|$pass|${fields.joinToString("|")}")
    }

    private companion object {
        const val TAG = "SvelteBench"
        const val ROWS = 1000
        const val TIMEOUT_MS = 60_000L
        val SCENARIOS = listOf("create", "update", "toggle", "reverse", "clear")
    }
}
