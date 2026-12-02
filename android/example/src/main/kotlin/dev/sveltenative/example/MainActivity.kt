package dev.sveltenative.example

import android.app.Application
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.lifecycle.AndroidViewModel
import dev.sveltenative.host.SvelteApp
import dev.sveltenative.host.SvelteScreen

class AppModel(application: Application) : AndroidViewModel(application) {
    val app = SvelteApp(application, application.assets.open("app.hbc").use { it.readBytes() }).also { it.start() }

    override fun onCleared() {
        app.close()
    }
}

class MainActivity : ComponentActivity() {
    private val model: AppModel by viewModels()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent { SvelteScreen(model.app) }
    }
}
