package dev.sveltenative.example

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp

class TwinActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            MaterialTheme {
                Surface(modifier = Modifier.fillMaxSize()) { TwinScreen() }
            }
        }
    }
}

@Immutable
private data class TwinRow(val id: Int, val label: String, val done: Boolean)

@Composable
private fun TwinScreen() {
    var rows by remember { mutableStateOf<List<TwinRow>>(emptyList()) }
    var status by remember { mutableStateOf("idle") }
    var nextId by remember { mutableIntStateOf(1) }

    Column(modifier = Modifier.fillMaxSize().padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Text("$status, ${rows.size} rows")
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            OutlinedButton(onClick = {
                val created = List(ROWS) { index ->
                    val id = nextId + index
                    TwinRow(id, "Row $id", id % 3 == 0)
                }
                nextId += ROWS
                rows = created
                status = "create"
            }) { Text("Create") }
            OutlinedButton(onClick = {
                rows = rows.map { it.copy(label = "${it.label}!") }
                status = "update"
            }) { Text("Update") }
            OutlinedButton(onClick = {
                rows = rows.map { it.copy(done = !it.done) }
                status = "toggle"
            }) { Text("Toggle") }
        }
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            OutlinedButton(onClick = {
                rows = rows.reversed()
                status = "reverse"
            }) { Text("Reverse") }
            OutlinedButton(onClick = {
                rows = emptyList()
                status = "clear"
            }) { Text("Clear") }
        }
        LazyColumn(modifier = Modifier.fillMaxWidth()) {
            items(rows, key = { it.id }) { row ->
                Row(
                    modifier = Modifier.fillMaxWidth().padding(12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(row.label)
                    Spacer(Modifier.weight(1f))
                    Switch(checked = row.done, onCheckedChange = null)
                }
            }
        }
    }
}

private const val ROWS = 1000
