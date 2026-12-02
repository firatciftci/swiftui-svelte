package dev.sveltenative.example

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import dev.sveltenative.host.SvelteApp
import dev.sveltenative.host.SvelteScreen

class MainActivity : ComponentActivity() {
    private var app: SvelteApp? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        val bytecode = assets.open("app.hbc").use { it.readBytes() }
        val svelte = SvelteApp(this, bytecode).also { it.start() }
        app = svelte
        setContent { SvelteScreen(svelte) }
    }

    override fun onDestroy() {
        app?.close()
        super.onDestroy()
    }
}
