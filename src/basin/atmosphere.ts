import * as T from "three";
import { grades } from "./lighting";
import { seedRandom } from "./delta";

// Work in scene-linear colour through the reflection, light and bloom passes.
// The final pass grades the scene once, leaving the HTML HUD untouched.
const vertexShader = `
varying vec2 coord;
void main(){
  coord=uv;
  gl_Position=vec4(position.xy,0.,1.);
}`;
const bloomShader = `
varying vec2 coord;
uniform sampler2D source;
uniform vec2 axis;
uniform bool extract;
vec3 tap(float k){
  vec3 c=texture2D(source,coord+axis*k).rgb;
  if(extract)c*=smoothstep(.68,1.2,max(c.r,max(c.g,c.b)));
  return c;
}
void main(){
  vec3 c=.22*tap(0.)+.245*(tap(1.38)+tap(-1.38))+.115*(tap(3.3)+tap(-3.3))+.03*(tap(5.35)+tap(-5.35));
  gl_FragColor=vec4(c,1.);
}`;
const gradeShader = `
#include <packing>
varying vec2 coord;
uniform sampler2D source,depthImage,halo,sunDepth,dust;
uniform mat4 clipToView,viewToWorld,sunMatrix;
uniform vec3 tint;
uniform float clock;
uniform bool detailed;
vec3 viewPoint(vec2 uv){
  vec4 q=clipToView*vec4(2.*uv-1.,texture2D(depthImage,uv).x*2.-1.,1.);
  return q.xyz/q.w;
}
// Short-range diffuse interreflection and contact occlusion share the same
// reconstructed positions. Reject distant samples across silhouettes.
vec3 indirect(vec3 here,vec3 n,vec3 c,float jitter){
  vec2 ray=vec2(cos(jitter),sin(jitter));
  vec3 bounce=vec3(0.);
  float ao=0.;
  for(int i=0;i<8;i++){
    ray=mat2(-.737,.676,-.676,-.737)*ray;
    vec2 uv=coord+ray*(.18+.24*float(i))*vec2(clipToView[1][1]/clipToView[0][0],1.)/max(6.,-here.z);
    if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))continue;
    vec3 d=viewPoint(uv)-here;
    float range=length(d);
    float w=max(0.,dot(n,d)/max(.001,range)-.09)*(1.-smoothstep(.18,3.8,range));
    ao+=w;
    bounce+=min(texture2D(source,uv).rgb,vec3(2.))*w;
  }
  return c*(1.-min(.53,ao*.19))+sqrt(max(c,vec3(.0)))*bounce*.125;
}
// Integrate sunlight scattered toward the camera along the visible ray.
// Each sample tests the same shadow map used on solid geometry.
vec3 shafts(vec3 eyeRay,float jitter){
  float path=min(length(eyeRay),72.);
  vec3 dir=normalize(mat3(viewToWorld)*eyeRay);
  vec3 eye=viewToWorld[3].xyz;
  float sum=0.;
  for(int i=0;i<12;i++){
    vec3 p=eye+dir*((float(i)+jitter)*(path/12.));
    vec3 q=(sunMatrix*vec4(p,1.)).xyz;
    if(any(lessThan(q,vec3(0.)))||any(greaterThan(q,vec3(1.))))continue;
    float lit=step(q.z-.001,unpackRGBAToDepth(texture2D(sunDepth,q.xy)));
    float cloud=texture2D(dust,(p.xz+vec2(clock*.53,p.y))/54.).a;
    sum+=lit*(.45+.98*cloud)*exp(-.052*max(p.y,0.));
  }
  float forward=pow(max(0.,dot(dir,normalize(vec3(-.21,.24,-.978)))),5.);
  return vec3(1.,.7,.37)*sum*path*(.000063+.00019*forward);
}
void main(){
  vec3 c=texture2D(source,coord).rgb;
  vec3 p=viewPoint(coord);
  vec3 n=normalize(cross(dFdx(p),dFdy(p)));
  if(detailed){
    float j=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
    if(-p.z<83.)c=indirect(p,n,c,j*6.283);
    c+=shafts(p,j);
    c+=texture2D(halo,coord).rgb*.245;
  }
  // Gentle highlight rolloff, warm speculars and cool recessed stone.
  c*=mix(vec3(.92,1.,1.07),tint,smoothstep(.025,.44,dot(c,vec3(.3,.59,.11))));
  c=c*(1.26+.28*c)/(1.+.74*c);
  c*=1.-.18*dot(coord-.5,coord-.5);
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
}`;

export function atmosphere(
  renderer: T.WebGLRenderer,
  scene: T.Scene,
  cam: T.PerspectiveCamera,
  area: number,
  clouds: HTMLCanvasElement,
  noise: T.Texture,
  hdr: boolean,
) {
  const grade = grades[area],
    tint = new T.Color().fromArray(grade.fog.map((x) => x / 255));
  const sun = new T.DirectionalLight(0xffebce, 3.65);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  Object.assign(sun.shadow.camera, {
    left: -66,
    right: 66,
    bottom: -66,
    top: 66,
    near: 1,
    far: 330,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.00025;
  sun.shadow.normalBias = 0.045;
  sun.shadow.intensity = 0.87;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const air = new T.HemisphereLight(0xfff5ea, 0xde9b67, 2.43);
  air.color.lerp(tint, 0.28);
  const lamp = new T.PointLight(0xff9636, 0, 12, 1.65);
  scene.add(sun, sun.target, air, lamp);

  // Make the panorama visible to the reflected camera too.
  const skyTex = new T.CanvasTexture(clouds);
  skyTex.colorSpace = T.SRGBColorSpace;
  skyTex.wrapS = T.RepeatWrapping;
  const sky = new T.Mesh(
    new T.SphereGeometry(590, 40, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: {
        skyTex: { value: skyTex },
        horizon: { value: new T.Color(scene.fog!.color) },
      },
      vertexShader: `varying vec3 ray;
   void main(){
     ray=position;
     gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*ray,1.);
     gl_Position.z=gl_Position.w;
   }`,
      fragmentShader: `varying vec3 ray;uniform sampler2D skyTex;uniform vec3 horizon;
   void main(){
     vec3 d=normalize(ray);
     vec2 uv=vec2(.5+atan(d.x,-d.z)/6.283185,asin(d.y)/1.17);
     vec3 c=mix(horizon,texture2D(skyTex,uv).rgb,smoothstep(0.,.024,uv.y));
     gl_FragColor=vec4(c*(1.+.87*smoothstep(.76,.99,c.g)),1.);
   }`,
    }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = 10;
  scene.add(sky);
  const target = new T.WebGLRenderTarget(1, 1, {
    type: hdr ? T.HalfFloatType : T.UnsignedByteType,
    depthTexture: new T.DepthTexture(1, 1),
  });
  const ping = new T.WebGLRenderTarget(1, 1, {
      depthBuffer: false,
      type: target.texture.type,
    }),
    pong = ping.clone();
  const plane = new T.PlaneGeometry(2, 2),
    passCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const blur = new T.ShaderMaterial({
    vertexShader,
    fragmentShader: bloomShader,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      source: { value: target.texture },
      axis: { value: new T.Vector2() },
      extract: { value: true },
    },
  });
  const uniforms = {
    source: { value: target.texture },
    depthImage: { value: target.depthTexture },
    halo: { value: pong.texture },
    sunDepth: { value: null as T.Texture | null },
    sunMatrix: { value: sun.shadow.matrix },
    dust: { value: noise },
    clipToView: { value: cam.projectionMatrixInverse },
    viewToWorld: { value: cam.matrixWorld },
    clock: { value: 0 },
    detailed: { value: true },
    tint: { value: new T.Color(1, 1, 1).lerp(tint, 0.16) },
  };
  const finish = new T.ShaderMaterial({
    vertexShader,
    fragmentShader: gradeShader,
    depthTest: false,
    depthWrite: false,
    uniforms,
  });
  const screen = new T.Mesh(plane, finish);
  screen.frustumCulled = false;
  const size = new T.Vector2();
  function resize(low: boolean) {
    renderer.getDrawingBufferSize(size);
    target.setSize(size.x, size.y);
    for (const t of [ping, pong])
      t.setSize(
        low ? 1 : Math.ceil(size.x / 4),
        low ? 1 : Math.ceil(size.y / 4),
      );
    renderer.shadowMap.enabled = !low;
    uniforms.detailed.value = !low;
  }
  function render(
    x: number,
    z: number,
    age: number,
    cargo: T.Object3D,
    fullness: number,
  ) {
    // Snap the moving shadow window to texels so distant rock edges stay still.
    const grid = 132 / 1536;
    sun.target.position.set(
      Math.round(x / grid) * grid,
      0,
      -Math.round(z / grid) * grid,
    );
    sun.position.copy(sun.target.position).addScaledVector(sunDirection, 150);
    lamp.intensity = fullness * 36;
    cargo.getWorldPosition(lamp.position);
    lamp.position.y += 0.65;
    renderer.setRenderTarget(target);
    renderer.render(scene, cam);
    if (uniforms.detailed.value) {
      uniforms.sunDepth.value = sun.shadow.map?.texture ?? null;
      screen.material = blur;
      blur.uniforms.source.value = target.texture;
      blur.uniforms.axis.value.set(1 / ping.width, 0);
      blur.uniforms.extract.value = true;
      renderer.setRenderTarget(ping);
      renderer.render(screen, passCam);
      blur.uniforms.source.value = ping.texture;
      blur.uniforms.axis.value.set(0, 1 / ping.height);
      blur.uniforms.extract.value = false;
      renderer.setRenderTarget(pong);
      renderer.render(screen, passCam);
    }
    uniforms.clock.value = age;
    screen.material = finish;
    renderer.setRenderTarget(null);
    renderer.render(screen, passCam);
  }
  const sunDirection = new T.Vector3(-0.21, 0.24, -0.978).normalize();
  return {
    resize,
    render,
    dispose() {
      for (const item of [
        sun.shadow,
        skyTex,
        sky.geometry,
        sky.material,
        target,
        ping,
        pong,
        plane,
        blur,
        finish,
      ])
        item.dispose();
    },
  };
}

// The GPU depth-tests dust against the player, the canopy and the walls.
export function pollen() {
  const rand = seedRandom(931);
  const points = new T.BufferGeometry(),
    data = new Float32Array(3 * 720);
  for (let i = 0; i < data.length; i++) data[i] = rand();
  points.setAttribute("position", new T.BufferAttribute(data, 3));
  const mat = new T.ShaderMaterial({
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    uniforms: {
      offset: { value: new T.Vector2() },
      clock: { value: 0 },
      wind: { value: 1 },
    },
    vertexShader: `uniform vec2 offset;uniform float clock,wind; varying float light;
  void main(){
    vec3 p=vec3(position.x*50.+clock*wind,position.y*8.+.22*sin(clock+position.x*35.),position.z*50.-25.);
    p.xz=mod(p.xz-offset,50.)-25.;
    vec4 view=modelViewMatrix*vec4(p+vec3(offset.x,0.,offset.y),1.);
    light=(1.-smoothstep(13.,25.,length(p.xz)))*smoothstep(1.,5.,-view.z)*(.23+.16*sin(clock*1.5+position.x*104.));
    gl_Position=projectionMatrix*view; gl_PointSize=clamp(19./max(1.,-view.z),1.3,4.);
  }`,
    fragmentShader: `varying float light;
    void main(){gl_FragColor=vec4(1.,.78,.43,light*(1.-smoothstep(.08,.5,length(gl_PointCoord-.5))));}`,
  });
  const motes = new T.Points(points, mat);
  motes.frustumCulled = false;
  return {
    motes,
    update(
      x: number,
      y: number,
      z: number,
      age: number,
      storm: boolean,
      low: boolean,
    ) {
      motes.position.set(0, y, 0);
      // Scroll the sampling volume with the camera, not the particles.
      const offset = mat.uniforms.offset;
      offset.value.set(x, -z);
      mat.uniforms.clock.value = age;
      mat.uniforms.wind.value = storm ? 7 : 1.8;
      points.setDrawRange(0, low ? 170 : 720);
    },
    dispose() {
      points.dispose();
      mat.dispose();
    },
  };
}
