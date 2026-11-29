#include <metal_stdlib>
#include <SwiftUI/SwiftUI_Metal.h>
using namespace metal;

[[ stitchable ]] half4 paint(float2 position, half4 color, half4 tint) {
    return half4(tint.rgb * color.a, color.a);
}

[[ stitchable ]] float2 shift(float2 position, float offset) {
    return position + float2(offset, 0);
}

[[ stitchable ]] half4 borrow(float2 position, SwiftUI::Layer layer, float offset) {
    return layer.sample(position + float2(offset, 0));
}
