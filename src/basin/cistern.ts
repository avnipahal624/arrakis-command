import * as T from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { waterHeight } from "./delta";
import type { Shape } from "./mesh";

// All channels are coplanar, so they share a single mirrored camera and clip plane.
export function cistern(
  shape: Shape,
  flow: T.Texture,
  sky: T.Color,
  hdr: boolean,
) {
  const g = shape.build();
  g.translate(0, -waterHeight, 0);
  g.rotateX(Math.PI / 2);
  const mirror = new Reflector(g, {
    textureWidth: 512,
    textureHeight: 288,
    multisample: 0,
    clipBias: 0.002,
    shader: {
      name: "Cistern",
      uniforms: {
        color: { value: null },
        textureMatrix: { value: null },
        tDiffuse: { value: null },
        current: { value: null },
        clock: { value: 0 },
        skyTint: { value: sky },
        reflecting: { value: true },
      },
      vertexShader: `
    uniform mat4 textureMatrix;
    varying vec4 mirrorUv;
    varying vec3 world;
    void main(){
      mirrorUv=textureMatrix*vec4(position,1.);
      world=(modelMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    }`,
      fragmentShader: `
    uniform sampler2D tDiffuse,current;
    uniform float clock;
    uniform vec3 skyTint;
    uniform bool reflecting;
    varying vec4 mirrorUv;
    varying vec3 world;
    void main(){
      vec2 p=world.xz*vec2(.38,.91);
      vec2 drift=(texture2D(current,world.xz*.115).gb-.5)*.44+vec2(0.,.18);
      // Cross-fade two advected noise fields so the phase wraps without a jump.
      float phase=fract(clock*.21);
      vec2 a=texture2D(current,p-drift*phase).gb;
      vec2 b=texture2D(current,p-drift*fract(phase+.5)).gb;
      vec2 waves=mix(a,b,abs(phase*2.-1.))-.5;
      vec3 eye=normalize(cameraPosition-world);
      vec3 normalWater=normalize(vec3(waves.x*.23,1.,waves.y*.29));
      float fresnel=pow(1.-clamp(dot(eye,normalWater),0.,1.),4.);
      vec3 reflection=skyTint*.57;
      if(reflecting){
        vec2 uv=mirrorUv.xy/mirrorUv.w+waves*vec2(.017,.039);
        vec4 sampleColor=texture2D(tDiffuse,clamp(uv,.001,.999));
        reflection=mix(reflection,sampleColor.rgb,sampleColor.a);
      }
      float spec=pow(max(dot(reflect(-eye,normalWater),normalize(vec3(-.21,.24,-.978))),0.),120.);
      vec3 deep=vec3(.013,.145,.153)+vec3(.04,.13,.13)*waves.y;
      vec3 water=mix(deep,reflection,.23+.57*fresnel)+vec3(2.,1.56,.98)*spec;
      float mist=smoothstep(24.,82.,length(cameraPosition-world));
      gl_FragColor=vec4(mix(water,skyTint,mist),1.);
    }`,
    },
  });
  mirror.position.y = waterHeight;
  mirror.rotation.x = -Math.PI / 2;
  const material = mirror.material as T.ShaderMaterial;
  material.side = T.DoubleSide;
  material.uniforms.current.value = flow;
  const render = mirror.onBeforeRender;
  let active = false;
  mirror.onBeforeRender = function (...args) {
    if (active) render.apply(this, args);
  };
  function update(z: number, age: number, low: boolean) {
    mirror.visible = z < 140;
    active = !low && hdr && z < 140;
    material.uniforms.clock.value = age;
    material.uniforms.reflecting.value = active;
  }
  return {
    mirror,
    update,
    dispose() {
      g.dispose();
      mirror.dispose();
    },
  };
}
