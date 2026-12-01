struct Registry {
    var modules: [String: NativeModule] = [:]
    var components: [String: NativeComponent] = [:]
    var warnings: Array<String> = []

    init(builtIn: Array<NativeModule>, modules: Array<NativeModule>, components: Array<NativeComponent>) {
        for module in builtIn { self.modules[module.name] = module }
        for module in modules {
            if self.modules[module.name] != nil {
                warnings.append("The native module \(module.name) replaces another module with that name.")
            }
            self.modules[module.name] = module
        }
        for component in components {
            if NodeShape.isBuiltIn(component.name) {
                warnings.append("The native component \(component.name) never renders, because <\(component.name)> is a built-in element.")
            }
            self.components[component.name] = component
        }
    }
}
