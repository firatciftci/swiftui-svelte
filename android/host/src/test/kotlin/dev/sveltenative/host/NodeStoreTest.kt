package dev.sveltenative.host

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertSame
import org.junit.Assert.assertThrows
import org.junit.Test

class NodeStoreTest {
    private val reader = BridgeReader()
    private val store = NodeStore()

    private fun commit(json: String) = store.apply(reader.read(json))

    @Test
    fun rollsBackEveryOperationOfAMalformedBatch() {
        commit("[0,1,4,1,7,\"div\",1,1,0,2,0,0,0]")
        assertThrows(BridgeException::class.java) {
            commit("[7,\"span\",1,1,0,5,0,0,0,1,1,0,2,0,0,0]")
        }
        assertNull(store.node(5))
        assertNotNull(store.node(2))
        assertEquals(1, store.node(1)?.children?.size)
    }

    @Test
    fun keepsNativeStateAcrossAMoveAndRejectsAMoveIntoItsOwnSubtree() {
        commit("[0,1,4,1,7,\"div\",1,1,0,2,0,0,0]")
        commit("[1,2,0,3,0,0,0]")
        val moved = store.node(3)
        commit("[2,1,0,3]")
        assertSame(moved, store.node(3))
        assertEquals(2, store.node(1)?.children?.size)
        assertThrows(BridgeException::class.java) {
            commit("[2,2,0,1]")
        }
        assertEquals(2, store.node(1)?.children?.size)
    }
}
