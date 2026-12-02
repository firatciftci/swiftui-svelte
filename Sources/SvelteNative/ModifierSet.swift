struct ModifierSet: OptionSet, Hashable {
    let rawValue: UInt64

    static let framing = Self(rawValue: 1 << 0)
    static let typography = Self(rawValue: 1 << 1)
    static let appearance = Self(rawValue: 1 << 2)
    static let decorations = Self(rawValue: 1 << 3)
    static let glass = Self(rawValue: 1 << 4)
    static let transforms = Self(rawValue: 1 << 5)
    static let layers = Self(rawValue: 1 << 6)
    static let accessible = Self(rawValue: 1 << 7)
    static let lifecycle = Self(rawValue: 1 << 8)
    static let gestures = Self(rawValue: 1 << 9)
    static let measured = Self(rawValue: 1 << 10)
    static let gridCell = Self(rawValue: 1 << 11)
    static let resizing = Self(rawValue: 1 << 12)
    static let localized = Self(rawValue: 1 << 13)
    static let preferences = Self(rawValue: 1 << 14)
    static let availability = Self(rawValue: 1 << 15)
    static let animated = Self(rawValue: 1 << 16)
    static let attachments = Self(rawValue: 1 << 17)
    static let rowTraits = Self(rawValue: 1 << 18)
    static let safeArea = Self(rawValue: 1 << 19)
    static let pointer = Self(rawValue: 1 << 20)
    static let scrolling = Self(rawValue: 1 << 21)
    static let shared = Self(rawValue: 1 << 22)
    static let margins = Self(rawValue: 1 << 23)
    static let tinted = Self(rawValue: 1 << 24)
    static let weighted = Self(rawValue: 1 << 25)
    static let designed = Self(rawValue: 1 << 26)
    static let italicized = Self(rawValue: 1 << 27)
    static let colored = Self(rawValue: 1 << 28)
    static let bounded = Self(rawValue: 1 << 29)
    static let centered = Self(rawValue: 1 << 30)
    static let scrollEffects = Self(rawValue: 1 << 31)
    static let sequenced = Self(rawValue: 1 << 32)
    static let aligned = Self(rawValue: 1 << 33)
    static let keyboard = Self(rawValue: 1 << 34)
    static let dragDrop = Self(rawValue: 1 << 35)
    static let accessibilityFocused = Self(rawValue: 1 << 36)
    static let traits: Self = [.gridCell, .rowTraits, .aligned]

    static let byValue: [String: Self] = [
        "tint": .tinted, "weight": .weighted, "design": .designed, "italic": .italicized, "color": .colored,
        "minwidth": .bounded, "idealwidth": .bounded, "maxwidth": .bounded, "minheight": .bounded, "idealheight": .bounded,
        "maxheight": .bounded,
    ]

    static let byAttribute: [String: Self] = {
        let groups: [Self: Array<String>] = [
            .framing: [
                "framealignment", "width", "height", "linebox", "minwidth", "idealwidth", "maxwidth", "minheight", "idealheight",
                "maxheight", "aspectratio", "padding", "fixedsize", "layoutpriority", "boxsizing", "border", "containerrelativeframe",
                "grow", "shrink",
            ],
            .margins: ["margin"],
            .typography: [
                "font", "fontname", "fontfallbacks", "size", "design", "weight", "italic", "color", "tint", "controlsize", "textcase",
                "imagescale",
            ],
            .appearance: [
                "background", "opacity", "radius", "cornerstyle", "brightness", "colormultiply", "blendmode", "compositinggroup", "lighten",
                "boxshadow", "drawinggroup", "geometrygroup", "grayscale", "saturation", "contrast", "huerotation", "colorinvert",
                "luminancetoalpha", "shader",
            ],
            .decorations: [
                "clipshape", "clipped", "backgroundextensioneffect", "border", "shadow", "boxshadow", "blur", "contentshape", "ring",
                "boxsizing", "radius",
                "cornerstyle",
            ],
            .glass: ["glasseffect", "glassid", "glassunion"],
            .transforms: ["offset", "position", "rotation", "rotationanchor", "scale", "scaleanchor"],
            .accessible: [
                "a11ychildren", "a11yhidden", "testid", "a11yheading", "a11yhint", "a11yinputlabels", "a11ylabel",
                "a11yremovetraits", "a11ysortpriority", "a11ytraits", "a11yvalue", "a11yactions", "a11yrotor", "a11yrotors",
                "a11ylinkedgroup",
            ],
            .accessibilityFocused: ["a11yfocused"],
            .lifecycle: ["taskid"],
            .gestures: ["dragdistance", "gesture", "tapcount", "longpressduration"],
            .pointer: ["hovereffect"],
            .attachments: ["toolbarrole", "popovertip"],
            .keyboard: ["focus", "focusable", "focused", "focusid", "keys", "submitscope"],
            .dragDrop: ["draggable"],
            .gridCell: ["cellanchor", "colspan", "columnalignment"],
            .localized: ["dir", "lang"],
            .preferences: [
                "colorscheme", "dynamictypesize", "feedbacktrigger", "preferredcolorscheme", "scrolldismisseskeyboard",
                "sensoryfeedback", "redacted", "unredacted", "privacysensitive",
                "labelshidden",
            ],
            .availability: ["disabled", "hidden", "removed", "ignoressafearea", "hittestable"],
            .animated: ["animated", "animation", "disablesanimations", "contenttransition"],
            .safeArea: ["safeareapadding", "contentmargins"],
            .scrolling: ["visibilitythreshold"],
            .scrollEffects: ["scrolltransition", "parallax"],
            .sequenced: ["phases", "keyframes"],
            .aligned: ["alignmentguide"],
            .resizing: ["container"],
            .shared: ["namespace", "matchedid", "matchedtransitionsource"],
            .rowTraits: [
                "transition", "in", "out", "zindex", "deletedisabled", "movedisabled", "rowbackground", "rowinsets", "rowseparator",
                "rowseparatortint", "selectiondisabled", "tag",
            ],
        ]
        var map: [String: Self] = [:]
        for (group, names) in groups {
            for name in names { map[name, default: []].insert(group) }
        }
        return map
    }()

    static let byEvent: [String: Self] = [
        "a11yactivate": .accessible, "a11yadjust": .accessible, "a11yescape": .accessible, "a11ymagictap": .accessible,
        "a11yfocusedchange": .accessibilityFocused,
        "appear": .lifecycle, "disappear": .lifecycle, "task": .lifecycle,
        "longpress": .gestures, "tap": .gestures, "drag": .gestures, "magnify": .gestures, "rotate": .gestures,
        "hover": .pointer,
        "keypress": .keyboard, "submit": .keyboard, "focus": .keyboard, "blur": .keyboard, "focuschange": .keyboard,
        "drop": .dragDrop, "droptargetchange": .dragDrop,
        "scrollvisibility": .scrolling,
        "resize": .resizing, "reservedregionschange": .resizing,
        "tipaction": .attachments,
    ]

    static let byAttachment: [String: Self] = [
        "background": .layers, "overlay": .layers, "maskview": .decorations, "safeareainset": .safeArea, "safeareabar": .safeArea,
        "searchable": .attachments, "contextmenu": .attachments, "dragpreview": .dragDrop, "swipeactions": .rowTraits,
        "toolbar": .attachments,
        "toolbarspacer": .attachments,
        "sceneaccessory": .attachments,
        "a11yrepresentation": .attachments,
    ]

    init(rawValue: UInt64) {
        self.rawValue = rawValue
    }

    init(attribute name: String, value: JSONValue) {
        self = Self.byAttribute[name] ?? []
        if value != .null { formUnion(Self.valued(name, value)) }
        guard name == "listens", case let .array(types) = value else { return }
        for case let .string(type) in types { formUnion(Self.byEvent[type] ?? []) }
    }

    private static func valued(_ name: String, _ value: JSONValue) -> Self {
        switch name {
        case "width", "height": value == .string("infinity") ? .bounded : []
        case "margin": Margin(value).isCentered ? .centered : []
        case "signals": SignalSource.all(in: value).contains { $0.kind == .drag } ? .gestures : []
        default: byValue[name] ?? []
        }
    }

    init(attributes: [String: JSONValue]) {
        self = []
        for (name, value) in attributes { formUnion(Self(attribute: name, value: value)) }
    }
}
