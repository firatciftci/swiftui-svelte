package dev.sveltenative.example

import android.os.SystemClock
import androidx.compose.ui.test.isToggleable
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onFirst
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.lifecycle.ViewModelProvider
import androidx.test.core.app.ActivityScenario
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.junit.Assert.assertSame
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class AppScreensTest {
    @get:Rule
    val rule = createAndroidComposeRule<MainActivity>()

    private fun awaitText(text: String, substring: Boolean = false) {
        rule.waitUntil(TIMEOUT_MS) {
            rule.onAllNodesWithText(text, substring = substring).fetchSemanticsNodes().isNotEmpty()
        }
    }

    @Test
    fun rendersTheHomeScreenAndCountsTaps() {
        awaitText("Hello, Svelte Native")
        rule.onNodeWithText("Tap me").performClick()
        awaitText("You tapped 1 times.", substring = true)
        awaitText("Open for 1 s")
    }

    @Test
    fun keepsTheEngineAcrossARecreation() {
        awaitText("Hello, Svelte Native")
        rule.onNodeWithText("Tap me").performClick()
        awaitText("You tapped 1 times.", substring = true)
        val before = appOf(rule.activityRule.scenario)
        rule.activityRule.scenario.recreate()
        awaitText("You tapped 1 times.", substring = true)
        assertSame(before, appOf(rule.activityRule.scenario))
    }

    @Test
    fun closesWhileTimersArePending() {
        awaitText("Open for 1 s")
        ActivityScenario.launch(MainActivity::class.java).use { awaitText("Open for 1 s") }
        SystemClock.sleep(CLOSED_WAIT_MS)
        ActivityScenario.launch(MainActivity::class.java).use {
            awaitText("Tap me")
            rule.onNodeWithText("Tap me").performClick()
            awaitText("You tapped 1 times.", substring = true)
        }
    }

    @Test
    fun listsLanguagesInASectionOfTheListTab() {
        awaitText("Hello, Svelte Native")
        rule.onNodeWithText("Languages").performClick()
        awaitText("Spoken in Anatolia")
        awaitText("Turkish")
    }

    @Test
    fun togglesTheSwitchAndPresentsTheSheet() {
        awaitText("Hello, Svelte Native")
        rule.onNodeWithText("Controls").performClick()
        awaitText("Dark preview")
        rule.onAllNodes(isToggleable()).onFirst().performClick()
        rule.onNodeWithText("Show sheet").performClick()
        awaitText("A modal bottom sheet, presented from script.")
    }

    private fun appOf(scenario: ActivityScenario<MainActivity>): Any {
        var app: Any? = null
        scenario.onActivity { app = ViewModelProvider(it)[AppModel::class.java].app }
        return checkNotNull(app)
    }

    private companion object {
        const val TIMEOUT_MS = 15_000L
        const val CLOSED_WAIT_MS = 2_500L
    }
}
