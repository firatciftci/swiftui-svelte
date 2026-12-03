package dev.sveltenative.host

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertSame
import org.junit.Assert.assertThrows
import org.junit.Test

class NodeStoreTest {
    private val renderer = Renderer()
    private val store = renderer.store

    private fun commit(json: String) = renderer.commit(json)

    private fun mount() = commit("[0,1,$PROTOCOL,1,7,\"div\",1,1,0,2,0,0,0]")

    private fun assertMalformed(json: String) {
        val before = store.size
        assertThrows(BridgeException::class.java) { commit(json) }
        assertEquals(before, store.size)
        assertEquals(1, store.node(1)?.children?.size)
    }

    @Test
    fun rollsBackEveryOperationOfAMalformedBatch() {
        mount()
        assertMalformed("[7,\"span\",1,1,0,5,0,0,0,1,1,0,2,0,0,0]")
        assertNull(store.node(5))
        assertNotNull(store.node(2))
        assertThrows(BridgeException::class.java) { commit("[1,1,0,6,1,0,0]") }
    }

    @Test
    fun keepsNativeStateAcrossAMoveAndRejectsAMoveIntoItsOwnSubtree() {
        mount()
        commit("[1,2,0,3,0,0,0]")
        val moved = store.node(3)
        commit("[2,1,0,3]")
        assertSame(moved, store.node(3))
        assertEquals(2, store.node(1)?.children?.size)
        assertThrows(BridgeException::class.java) { commit("[2,2,0,1]") }
        assertEquals(2, store.node(1)?.children?.size)
    }

    @Test
    fun rejectsNegativeAndOverlongCounts() {
        mount()
        assertMalformed("[1,1,0,5,0,-1,0]")
        assertMalformed("[1,1,0,5,0,0,-1]")
        assertMalformed("[1,1,0,5,0,9,0]")
        assertMalformed("[1,1,0,5,0,0,3,-6,\"a\"]")
    }

    @Test
    fun rejectsValuesNestedMoreThan512Levels() {
        mount()
        val nested = { depth: Int -> "[".repeat(depth) + "]".repeat(depth) }
        commit("[7,\"style\",4,2,1,${nested(512)}]")
        assertMalformed("[4,2,1,${nested(513)}]")
        assertMalformed("[1,1,0,5,0,1,1,${nested(513)},0]")
    }

    @Test
    fun rejectsNodesNestedMoreThan1024Levels() {
        mount()
        val nested = { depth: Int ->
            (0 until depth).joinToString(",") { "${100 + it},0,0,${if (it == depth - 1) 0 else 1}" }
        }
        commit("[1,1,0,${nested(1024)}]")
        commit("[3,100]")
        assertMalformed("[1,1,0,${nested(1025)}]")
    }

    @Test
    fun rejectsAnInsertOrAdoptIntoAnUnknownParent() {
        mount()
        assertMalformed("[1,9,0,5,0,0,0]")
        assertMalformed("[8,9,0,5,0,0,0]")
        assertMalformed("[2,9,0,2]")
    }

    @Test
    fun rejectsAnAdoptOfALiveNodeAndAdoptsLikeAnInsertWithoutASnapshot() {
        mount()
        assertMalformed("[8,1,0,2,0,0,0]")
        assertMalformed("[8,1,0,5,0,0,2,-6,\"a\",-6,\"b\"]")
        commit("[8,1,2,5,0,0,1,-6,\"a\"]")
        assertEquals(listOf(5, 2), store.node(1)?.children?.map { it.id })
        assertEquals("a", store.node(6)?.text)
    }

    @Test
    fun refusesAnotherProtocolWithoutApplyingItsNames() {
        assertThrows(ProtocolMismatchException::class.java) {
            commit("[7,\"div\",0,1,${PROTOCOL - 1},1,1,1,0,2,0,0,0]")
        }
        assertEquals(0, store.size)
        assertThrows(BridgeException::class.java) { commit("[0,1,$PROTOCOL,1,1,1,0,2,0,0,0]") }
    }
}
