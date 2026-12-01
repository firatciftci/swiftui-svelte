import SwiftUI

struct NativeRegistrations {
    var modules: Array<NativeModule> = []
    var components: Array<NativeComponent> = []
}

extension EnvironmentValues {
    @Entry var nativeRegistrations = NativeRegistrations()
}

extension View {
    public func nativeModules(_ modules: Array<NativeModule>) -> some View {
        transformEnvironment(\.nativeRegistrations) { $0.modules += modules }
    }

    public func nativeComponents(_ components: Array<NativeComponent>) -> some View {
        transformEnvironment(\.nativeRegistrations) { $0.components += components }
    }
}
