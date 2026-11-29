#include <metal_stdlib>
#include <SwiftUI/SwiftUI_Metal.h>
using namespace metal;

[[ stitchable ]] half4 duotone(float2 position, half4 color, half4 dark, half4 light) {
    half luminance = dot(color.rgb, half3(0.2126h, 0.7152h, 0.0722h)) / max(color.a, 0.001h);
    return half4(mix(dark.rgb, light.rgb, luminance) * color.a, color.a);
}

[[ stitchable ]] float2 wave(float2 position, float time, float amplitude) {
    return position + float2(0, sin(time * 4 + position.x / 14) * amplitude);
}

[[ stitchable ]] half4 pixelate(float2 position, SwiftUI::Layer layer, float size) {
    return layer.sample((floor(position / size) + 0.5) * size);
}
