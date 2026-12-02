package dev.sveltenative.example

import androidx.compose.ui.test.isToggleable
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onFirst
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.test.ext.junit.runners.AndroidJUnit4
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

    private companion object {
        const val TIMEOUT_MS = 15_000L
    }
}
