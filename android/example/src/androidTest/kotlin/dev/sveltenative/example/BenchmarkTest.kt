package dev.sveltenative.example

import android.util.Log
import androidx.compose.ui.test.junit4.createEmptyComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.test.core.app.ActivityScenario
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class BenchmarkTest {
    @get:Rule
    val rule = createEmptyComposeRule()

    @Test
    fun svelteNative() {
        val cold = ArrayList<Long>()
        repeat(COLD_RUNS) {
            val start = System.nanoTime()
            ActivityScenario.launch(MainActivity::class.java).use {
                awaitText("Hello, Svelte Native")
                cold += elapsedMs(start)
            }
        }
        report("svelte", "cold-start", cold)
        ActivityScenario.launch(MainActivity::class.java).use {
            awaitText("Hello, Svelte Native")
            rule.onNodeWithText("Bench").performClick()
            awaitText("idle, 0 rows")
            runScenarios("svelte")
        }
    }

    @Test
    fun plainCompose() {
        val cold = ArrayList<Long>()
        repeat(COLD_RUNS) {
            val start = System.nanoTime()
            ActivityScenario.launch(TwinActivity::class.java).use {
                awaitText("idle, 0 rows")
                cold += elapsedMs(start)
            }
        }
        report("compose", "cold-start", cold)
        ActivityScenario.launch(TwinActivity::class.java).use {
            awaitText("idle, 0 rows")
            runScenarios("compose")
        }
    }

    private fun runScenarios(app: String) {
        val timings = mapOf(
            "create" to ArrayList<Long>(),
            "update" to ArrayList<Long>(),
            "toggle" to ArrayList<Long>(),
            "reverse" to ArrayList<Long>(),
        )
        repeat(SCENARIO_RUNS) {
            for (name in timings.keys) {
                val start = System.nanoTime()
                rule.onNodeWithText(name.replaceFirstChar { it.uppercase() }).performClick()
                awaitText("$name, $ROWS rows")
                timings.getValue(name).add(elapsedMs(start))
            }
        }
        for ((name, values) in timings) report(app, name, values)
    }

    private fun awaitText(text: String) {
        rule.waitUntil(TIMEOUT_MS) {
            rule.onAllNodesWithText(text).fetchSemanticsNodes().isNotEmpty()
        }
    }

    private fun elapsedMs(start: Long): Long = (System.nanoTime() - start) / 1_000_000

    private fun report(app: String, scenario: String, values: List<Long>) {
        val sorted = values.sorted()
        val median = sorted[sorted.size / 2]
        Log.i(TAG, "BENCH|$app|$scenario|median_ms=$median|runs_ms=${values.joinToString(",")}")
    }

    private companion object {
        const val TAG = "SvelteBench"
        const val ROWS = 1000
        const val COLD_RUNS = 5
        const val SCENARIO_RUNS = 3
        const val TIMEOUT_MS = 60_000L
    }
}
