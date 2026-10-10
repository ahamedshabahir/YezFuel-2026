// Rotate the reference's two wave octaves and depth field together. Keep the
// world-space wake coordinates, source normal lighting response and parallax intact.
export function verticalWaterShader(source) {
  return source
    .replace("vec2 parallaxMap(", "vec2 verticalUv(vec2 uv){return vec2(uv.y,-uv.x);}\nvec2 parallaxMap(")
    .replace("vUv*0.4+uGlobalMovementDelta*0.06", "verticalUv(vUv*0.4+uGlobalMovementDelta*0.06)")
    .replace("return vUv*0.4-texCoordOffset;", "return verticalUv(vUv*0.4-texCoordOffset);")
    .replace("mapUv+uGlobalMovementDelta*0.06", "mapUv+verticalUv(uGlobalMovementDelta)*0.06")
    .replace("vNormalMapUv+vec2(uTime*0.01,0.)+uGlobalMovementDelta", "verticalUv(vNormalMapUv+uGlobalMovementDelta)+vec2(uTime*0.01,0.)")
    .replace("vNormalMapUv*0.5+vec2(uTime*0.02,0.)+uGlobalMovementDelta*0.5", "verticalUv(vNormalMapUv*0.5+uGlobalMovementDelta*0.5)+vec2(uTime*0.02,0.)");
}
