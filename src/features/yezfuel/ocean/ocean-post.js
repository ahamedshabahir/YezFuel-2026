import * as T from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import vertexShader from "./shaders/fxaaVertex.glsl?raw";
import fragmentShader from "./shaders/fxaaFragment.glsl?raw";
import compositeSource from "./shaders/compositeFragment.glsl?raw";

// Original OceanX FXAA and final composite, with only the required source
// shader chunks inlined. Clouds are rendered afterward in their own scene.
const softLight = `float blendSoftLight(float base,float blend){return(blend<0.5)?(2.0*base*blend+base*base*(1.0-2.0*blend)):(sqrt(base)*(2.0*blend-1.0)+2.0*base*(1.0-blend));}
vec3 blendSoftLight(vec3 base,vec3 blend,float opacity){return mix(base,vec3(blendSoftLight(base.r,blend.r),blendSoftLight(base.g,blend.g),blendSoftLight(base.b,blend.b)),opacity);}`;

export class OceanPost {
  constructor(renderer, scene, camera) {
    this.renderer = renderer;
    this.composer = new EffectComposer(renderer);
    this.composer.addPass(new RenderPass(scene, camera));
    this.resolution = { value: new T.Vector2() };
    this.fxaa = new ShaderPass({
      vertexShader, fragmentShader,
      defines: { EDGE_THRESHOLD_MIN: .009, EDGE_THRESHOLD_MAX: .125, SUBPIXEL_QUALITY: .85 },
      uniforms: { tDiffuse: { value: null }, uSamples: { value: 8 }, uResolution: this.resolution },
    });
    this.composite = new ShaderPass({
      vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: compositeSource
        .replace("#include <default_pars>", "#include <common>\nuniform float uSceneReveal;uniform vec3 uLoadingColor;")
        .replace("#include <default_frag_pars>", softLight)
        .replace("#include <colorspace_fragment>", "gl_FragColor.rgb=mix(uLoadingColor,gl_FragColor.rgb,uSceneReveal);\n#include <colorspace_fragment>"),
      uniforms: {
        tDiffuse: { value: null }, uEnabled: { value: true },
        uSceneReveal: { value: 0 }, uLoadingColor: { value: new T.Color("#07192d") },
        uChromaticAberration: { value: false }, uVignette: { value: true }, uNoise: { value: true },
        uResolution: this.resolution, uTime: { value: 0 },
        uMaxDistort: { value: .449 }, uBendAmount: { value: -.0779 },
        uVignetteStrength: { value: 1 }, uVignetteInnerStrength: { value: 0 },
        uVignetteOuterStrength: { value: 1.1 }, uVignetteColor: { value: new T.Color("#000c19") },
        uNoiseStrength: { value: .02 },
      },
    });
    this.composer.addPass(this.fxaa);
    this.composer.addPass(this.composite);
  }
  resize(width, height) {
    const dpr = this.renderer.getPixelRatio();
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(width, height);
    this.fxaa.uniforms.uResolution.value.set(width * dpr, height * dpr);
    this.composite.uniforms.uResolution.value.set(width * dpr, height * dpr);
  }
  render(progress) {
    this.composite.uniforms.uVignetteStrength.value = T.MathUtils.smoothstep(progress, .35, 1);
    this.composite.uniforms.uSceneReveal.value = T.MathUtils.smoothstep(progress, 0, .12);
    this.composer.render();
  }
  dispose() {
    this.fxaa.dispose();
    this.composite.dispose();
    this.composer.dispose();
  }
}
