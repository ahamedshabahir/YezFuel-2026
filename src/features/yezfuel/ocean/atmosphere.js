import * as T from "three";

// Fixed world-space cloud banks: parallax comes from the descending camera.
// Fade before crossing a bank so its near plane can never slice the texture.
export function cloudOpacity(cameraHeight, cloudHeight) {
  return T.MathUtils.smoothstep(cameraHeight - cloudHeight, 8, 42);
}

export class AtmosphereClouds {
  constructor(texture, renderer) {
    this.scene = new T.Scene();
    this.renderer = renderer;
    texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const geometry = new T.PlaneGeometry();
    this.banks = [
      [-9, 89, -2, 27, -.15],
      [10, 73, 1, 27, .12],
      [-7, 55, -5, 23, -.3],
    ].map(([x, y, z, size, rotation]) => {
      const material = new T.ShaderMaterial({
        uniforms: { uMap: { value: texture }, uOpacity: { value: 1 } },
        vertexShader: `varying vec2 vUv;
          void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader: `uniform sampler2D uMap; uniform float uOpacity; varying vec2 vUv;
          void main(){
            // Near clouds become soft vapor instead of magnified alpha texels.
            vec2 pixel=max(fwidth(vUv)*.65,vec2(.0006+pow(1.-uOpacity,2.)*.016));
            vec4 cloud=texture2D(uMap,vUv)*.24;
            cloud+=(texture2D(uMap,vUv+vec2(pixel.x,0.))+texture2D(uMap,vUv-vec2(pixel.x,0.))
              +texture2D(uMap,vUv+vec2(0.,pixel.y))+texture2D(uMap,vUv-vec2(0.,pixel.y)))*.12;
            cloud+=(texture2D(uMap,vUv+pixel)+texture2D(uMap,vUv-pixel)
              +texture2D(uMap,vUv+vec2(pixel.x,-pixel.y))+texture2D(uMap,vUv+vec2(-pixel.x,pixel.y)))*.07;
            // Broad skylight fills dark folds without flattening their detail.
            cloud.rgb=mix(cloud.rgb,vec3(1.,.99,.97),.26);
            // Bright skylight at the translucent fringes avoids blue cutout halos.
            cloud.rgb=mix(vec3(.93,.96,1.),cloud.rgb,smoothstep(.08,.55,cloud.a));
            gl_FragColor=vec4(cloud.rgb,cloud.a*uOpacity);
            #include <colorspace_fragment>
          }`,
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
      });
      const bank = new T.Mesh(geometry, material);
      bank.position.set(x, y, z);
      bank.scale.setScalar(size);
      bank.rotation.set(-Math.PI / 2, 0, rotation);
      bank.renderOrder = 2000 + y;
      bank.userData = { x, z };
      this.scene.add(bank);
      return bank;
    });
    this.haze = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
      uniforms: { uOpacity: { value: .16 } },
      vertexShader: `void main(){gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `uniform float uOpacity;void main(){gl_FragColor=vec4(.83,.9,.96,uOpacity);
        #include <colorspace_fragment>
      }`,
      transparent: true, depthTest: false, depthWrite: false,
    }));
    this.haze.frustumCulled = false;
    this.haze.renderOrder = -1;
    this.scene.add(this.haze);
  }

  update(camera, time, reduced) {
    this.haze.material.uniforms.uOpacity.value = reduced ? 0 : .16 * T.MathUtils.smoothstep(camera.position.y, 48, 140);
    for (const bank of this.banks) {
      bank.position.x = bank.userData.x + time * .06;
      bank.position.z = bank.userData.z + time * .018;
      bank.material.uniforms.uOpacity.value = reduced ? 0 : cloudOpacity(camera.position.y, bank.position.y);
      bank.visible = bank.material.uniforms.uOpacity.value > 0;
    }
  }

  render(camera) {
    if (!this.banks.some(bank => bank.visible) && this.haze.material.uniforms.uOpacity.value === 0) return;
    const autoClear = this.renderer.autoClear;
    this.renderer.autoClear = false;
    this.renderer.clearDepth();
    this.renderer.render(this.scene, camera);
    this.renderer.autoClear = autoClear;
  }

  dispose() {
    this.scene.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
  }
}
