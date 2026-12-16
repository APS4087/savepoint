import {
  BufferGeometry, CanvasTexture, ClampToEdgeWrapping, ExtrudeGeometry, Frustum,
  Float32BufferAttribute, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, MeshBasicMaterial,
  NoColorSpace, Path, PerspectiveCamera, PlaneGeometry, Raycaster, Scene, ShaderMaterial,
  Shape, ShapeGeometry, Texture, Vector2, WebGLRenderer,
} from './vendor/three.module.min.js';
import { CAMERA_Z, openingLayout, shelfCardPose } from './shelf-layout.js';

const clamp = (value, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, value));
const mix = (a, b, weight) => a + (b - a) * weight;
const radians = Math.PI / 180;
const LABEL_WIDTH = 1.306;
const LABEL_HEIGHT = LABEL_WIDTH * 1.25;
const LABEL_Y = -.024;
const parts = { shell: 0, seam: 1, well: 2, gold: 3, print: 4, emboss: 5, grip: 6 };

// Dimensions are relative to a 2-unit-tall compact game card. The cut shoulder
// and keyed lower corner continue through both molded halves, including the edge.
const profile = [
  [-.746, -.923], [-.746, .60], [-.683, .60], [-.683, .828],
  [-.535, .99], [.625, .99], [.746, .884], [.746, -.757],
  [.684, -.819], [.684, -.925], [.617, -.99], [-.679, -.99],
];

function roundedLoop(points, radius, hole = false) {
  const result = hole ? new Path() : new Shape();
  const loop = hole ? points.slice().reverse() : points;
  for (let i = 0; i < loop.length; i++) {
    const point = loop[i];
    const a = loop[(i + loop.length - 1) % loop.length];
    const b = loop[(i + 1) % loop.length];
    const lenA = Math.hypot(a[0] - point[0], a[1] - point[1]);
    const lenB = Math.hypot(b[0] - point[0], b[1] - point[1]);
    const corner = Math.min(radius, lenA * .40, lenB * .40);
    const x0 = mix(point[0], a[0], corner / lenA);
    const y0 = mix(point[1], a[1], corner / lenA);
    const x1 = mix(point[0], b[0], corner / lenB);
    const y1 = mix(point[1], b[1], corner / lenB);
    if (i === 0) result.moveTo(x0, y0);
    else result.lineTo(x0, y0);
    result.quadraticCurveTo(point[0], point[1], x1, y1);
  }
  result.closePath();
  return result;
}

function rectangle(x, y, w, h, rounding, hole = false) {
  const l = x - w / 2, r = x + w / 2, b = y - h / 2, t = y + h / 2;
  return roundedLoop([[l, b], [l, t], [r, t], [r, b]], rounding, hole);
}

function outline(scale = 1) {
  return roundedLoop(profile.map(([x, y]) => [x * scale, y * scale]), .038);
}

function solid(shape, z, depth, bevel) {
  const geometry = new ExtrudeGeometry(shape, {
    depth, steps: 1, curveSegments: 4,
    bevelEnabled: bevel > 0, bevelSegments: 3, bevelSize: bevel, bevelThickness: bevel,
  });
  geometry.translate(0, 0, z);
  return geometry;
}

function makeCartridgeGeometry(frontOnly = false) {
  const pos = [], normal = [], surface = [];
  function add(geometry, part) {
    const vertices = geometry.getAttribute('position');
    const normals = geometry.getAttribute('normal');
    const index = geometry.index;
    const count = index ? index.count : vertices.count;
    for (let i = 0; i < count; i++) {
      const k = index ? index.getX(i) : i;
      pos.push(vertices.getX(k), vertices.getY(k), vertices.getZ(k));
      normal.push(normals.getX(k), normals.getY(k), normals.getZ(k));
      surface.push(part);
    }
    geometry.dispose();
  }
  function block(shape, z0, z1, bevel, part) {
    add(solid(shape, z0, z1 - z0, bevel), part);
  }
  function finish() {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(pos, 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(normal, 3));
    geometry.setAttribute('aPart', new Float32BufferAttribute(surface, 1));
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return geometry;
  }

  function addPrint() {
    const printedFace = new ShapeGeometry(rectangle(0, LABEL_Y, LABEL_WIDTH, LABEL_HEIGHT, .044), 9);
    printedFace.translate(0, 0, .093);
    add(printedFace, parts.print);
  }
  if (frontOnly) {
    // At thumbnail size only the printed face and its keyed border resolve.
    const shellFace = new ShapeGeometry(outline(), 3);
    shellFace.translate(0, 0, .086);
    add(shellFace, parts.shell);
    addPrint();
    return finish();
  }

  // The small gap between the two exterior halves is a real parting seam.
  block(outline(.992), -.018, .018, .004, parts.seam);
  block(outline(), -.074, -.012, .009, parts.shell);
  block(outline(), .012, .072, .009, parts.shell);

  // The raised rim surrounds a recessed, keyed label bed. All corners of the
  // artwork are physically cut to the die line and the image retains its 4:5 ratio.
  const front = outline();
  front.holes.push(rectangle(0, LABEL_Y, LABEL_WIDTH + .040, LABEL_HEIGHT + .042, .059, true));
  block(front, .071, .106, .010, parts.shell);
  block(rectangle(0, LABEL_Y, LABEL_WIDTH + .030, LABEL_HEIGHT + .032, .052), .073, .086, .004, parts.seam);
  block(rectangle(0, LABEL_Y, LABEL_WIDTH, LABEL_HEIGHT, .044), .085, .090, .002, parts.grip);
  addPrint();

  // Front tooling: the insertion mark and three shallow grip lines belong to
  // the mold. Their edges catch the studio lighting separately from the label.
  block(roundedLoop([[-.068, -.91], [0, -.954], [.068, -.91]], .008), .111, .115, .002, parts.emboss);
  for (let i = 0; i < 3; i++) {
    const x = .412 + i * .055;
    block(rectangle(x, .896, .025, .076, .009), .110, .115, .002, parts.grip);
  }

  const rear = outline();
  rear.holes.push(rectangle(0, -.331, 1.254, 1.100, .045, true));
  block(rear, -.111, -.073, .009, parts.shell);
  block(rectangle(0, -.331, 1.247, 1.095, .045), -.078, -.068, .002, parts.well);

  // Eleven independent copper contacts sit below the back plane. The dividing
  // ribs project beyond them and shield each pad when viewed from the side.
  const pitch = .1072;
  for (let i = 0; i < 11; i++) {
    const x = (i - 5) * pitch;
    const left = x - .041, right = x + .041;
    const top = [0, 4, 9].includes(i) ? .137 : .081;
    const bottom = -.845;
    const pad = roundedLoop([
      [left, bottom + .016], [left, top - .055], [left + .020, top],
      [right - .013, top], [right, top - .019], [right, bottom],
      [left + .014, bottom],
    ], .0065);
    block(pad, -.092, -.078, .003, parts.gold);
  }
  for (let i = 0; i <= 11; i++) {
    const x = (i - 5.5) * pitch;
    const rib = rectangle(x, -.339, .022, 1.009, .011);
    block(rib, -.126, -.077, .004, parts.grip);
  }

  // Raised SP monogram on the rear, drawn from the reverse face's point of view.
  // The P counter is open plastic and the bevel defines the mark at grazing angles.
  const stampPoint = (x, y) => [-x, y];
  const glyph = (vertices) => roundedLoop(vertices.map(([x, y]) => stampPoint(x, y)), .006);
  const s = glyph([
    [-.256,.715],[-.094,.715],[-.094,.676],[-.204,.676],[-.215,.664],[-.215,.641],
    [-.126,.641],[-.094,.606],[-.094,.551],[-.126,.521],[-.276,.521],[-.276,.560],
    [-.148,.560],[-.136,.572],[-.136,.597],[-.224,.597],[-.256,.627],
  ]);
  const p = glyph([
    [-.064,.715],[.045,.715],[.087,.674],[.087,.615],[.052,.580],[-.020,.580],
    [-.020,.521],[-.064,.521],
  ]);
  p.holes.push(roundedLoop([[-.020,.672],[.032,.672],[.044,.658],[.044,.634],[.030,.620],[-.020,.620]]
    .map(([x,y]) => stampPoint(x,y)), .004, true));
  block(s, -.126, -.114, .002, parts.emboss);
  block(p, -.126, -.114, .002, parts.emboss);
  // Raised batch bars and two molded ejector marks add scale to the back face.
  for (let i = 0; i < 3; i++) {
    block(rectangle(-.239 - i * .037, .562, .018, .071 + i * .016, .005), -.123, -.114, .002, parts.grip);
  }
  for (const x of [-.53, .53]) {
    const ring = new Shape();
    ring.absarc(x, .770, .032, 0, Math.PI * 2, true);
    const cut = new Path();
    cut.absarc(x, .770, .023, 0, Math.PI * 2, false);
    ring.holes.push(cut);
    block(ring, -.121, -.115, .0016, parts.seam);
  }
  block(rectangle(0, .335, 1.027, .015, .006), -.123, -.115, .0018, parts.grip);

  // Short molded bars run across each narrow side. In profile the seam and each
  // grip have depth and can cast a different highlight from the shell.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const y = -.37 + .094 * i;
      block(rectangle(side * .749, y, .030, .028, .007), -.074, .073, .004, parts.grip);
    }
  }
  return finish();
}

const cartridgeVertex = `
  attribute float aPart;
  varying float vPart;
  varying vec3 vLocal;
  varying vec3 vLocalNormal;
  varying vec3 vNormal;
  varying vec3 vEye;
  varying vec3 vAcross;
  void main() {
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    vEye = -view.xyz;
    vLocal = position;
    vNormal = normalMatrix * normal;
    vLocalNormal = normal;
    vAcross = normalize(modelViewMatrix[0].xyz);
    vPart = aPart;
    gl_Position = projectionMatrix * view;
  }
`;

const cartridgeFragment = `
  uniform sampler2D uLabel;
  uniform vec2 uPointer;
  uniform float uSeed;
  uniform float uOpacity;
  varying float vPart;
  varying vec3 vLocal;
  varying vec3 vLocalNormal;
  varying vec3 vNormal;
  varying vec3 vEye;
  varying vec3 vAcross;

  float hash21(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * .1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  float moldGrain(vec2 p) {
    vec2 ix = floor(p), t = fract(p);
    t = t*t*(3.0-2.0*t);
    return mix(mix(hash21(ix), hash21(ix+vec2(1.,0.)), t.x),
               mix(hash21(ix+vec2(0.,1.)), hash21(ix+1.), t.x), t.y);
  }
  void main() {
    vec3 N = normalize(vNormal);
    vec3 V = normalize(vEye);
    vec3 key = normalize(vec3(-.47 + uPointer.x*.14, .80 + uPointer.y*.12, .90));
    vec3 fill = normalize(vec3(.82, -.06, .43));
    vec3 topRight = normalize(vec3(.58, .76, -.25));
    vec3 reflected = reflect(-V, N);
    float light = max(dot(N,key), 0.);
    float fillLight = max(dot(N,fill), 0.);
    float rim = pow(1.0 - abs(dot(V,N)), 2.5);
    float softBox = pow(max(dot(reflected,key), 0.), 5.);
    float strip = pow(max(dot(reflected,normalize(vec3(.78,.51,.27))),0.), 10.);
    float rimLight = pow(max(dot(N,topRight),0.), 3.5);
    vec3 halfAngle = normalize(key+V);
    vec3 color;
    if (vPart > 3.5 && vPart < 4.5) {
      vec2 labelUv = vec2(vLocal.x / ${LABEL_WIDTH.toFixed(6)} + .5, (vLocal.y + ${(-LABEL_Y).toFixed(6)}) / ${LABEL_HEIGHT.toFixed(6)} + .5);
      vec3 print = texture2D(uLabel, labelUv).rgb;
      float coating = .030*softBox + .018*strip + .032*rim;
      float inset = min(min(labelUv.x,1.-labelUv.x), min(labelUv.y,1.-labelUv.y));
      float lip = mix(.89,1.,smoothstep(.001,.014,inset));
      color = print * (.964 + .036 * light) * lip + vec3(.90,.95,1.)*coating;
    } else if (vPart > 2.5 && vPart < 3.5) {
      float phase = fract(vLocal.x / .1072 + .5);
      float brushed = exp(-12.0*abs(phase - (.42 + .13 * dot(vAcross,halfAngle))));
      float spec = pow(max(dot(halfAngle,N),0.),8.);
      float sweep = vLocal.y + .18 * dot(reflected,vAcross) + .043 * vLocal.x;
      float goldReflection = exp(-pow((sweep + .42) * 6.7, 2.));
      float darkReflection = exp(-pow((sweep + .11) * 7.5, 2.));
      float topShadow = .82 + .18*(1.0-smoothstep(-.08,.12,vLocal.y));
      float scratchAA = 1.0 - smoothstep(.8, 3.0, fwidth(vLocal.x)*590.);
      float scratches = .020 * sin(vLocal.x*590.0 + uSeed) * scratchAA;
      color = mix(vec3(.46,.287,.108),vec3(.90,.71,.373), .35+.45*light+.12*fillLight);
      color = color * (topShadow - .19*darkReflection + scratches)
              + vec3(1.,.86,.56)*(.14*brushed + .18*spec + .16*rimLight + .13*strip);
      color = mix(color, vec3(.985,.882,.618), goldReflection*(.38+.17*fillLight));
    } else {
      vec3 plastic = vec3(.112, .123, .135);
      if (vPart > .5 && vPart < 1.5) plastic = vec3(.049,.058,.064);
      if (vPart > 1.5 && vPart < 2.5) plastic = vec3(.048,.057,.067);
      if (vPart > 4.5 && vPart < 5.5) plastic = vec3(.147,.160,.168);
      if (vPart > 5.5) plastic = vec3(.094,.105,.118);
      vec3 an = abs(vLocalNormal);
      vec2 uv = an.z > .65 ? vLocal.xy : (an.x > an.y ? vLocal.zy : vLocal.xz);
      float AA = 1.-smoothstep(.6,1.7,max(fwidth(uv.x),fwidth(uv.y))*180.);
      float grain = (moldGrain(uv*182. + uSeed)-.5)*.045*AA;
      float spec = pow(max(dot(N, halfAngle),0.),16.);
      color = plastic * (.77 + .58*light + .27*fillLight) + grain;
      color += vec3(.91,.95,1.) * (.061*softBox + .085*strip + .063*spec + .11*rimLight + .070*rim);
      float lip = smoothstep(.06,.32,an.z) * (1.0 - smoothstep(.80,.99,an.z));
      color += vec3(.88,.94,1.) * lip * (.036 + .124*light + .068*rimLight);
      // A narrow, continuous top edge follows the mold, even on a dark front.
      color += .032 * smoothstep(.86,.985,vLocal.y) * max(0.,N.y);
    }
    gl_FragColor = vec4(clamp(color,0.,1.),uOpacity);
  }
`;

const shadowVertex = `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }
`;
const shadowFragment = `
  uniform float uOpacity;
  varying vec2 vUv;
  void main() {
    vec2 p = vUv * 2. - 1.;
    float soft = max(0., exp(-3.8 * dot(p, p)) - .025);
    gl_FragColor = vec4(.12, .18, .26, soft * uOpacity);
  }
`;

function temporaryLabel(title) {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 480;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#38434c';
  ctx.fillRect(0, 0, 384, 480);
  ctx.fillStyle = '#f3f2eb';
  ctx.textAlign = 'center';
  ctx.font = '600 23px system-ui';
  ctx.fillText(title, 192, 165, 315);
  return new CanvasTexture(canvas);
}

export async function createCartridgeScene(canvas, games, {
  readInitialState, onPresent, onPending, onReady, onLost,
} = {}) {
  if (!games.length) throw new Error('A cartridge shelf needs a game.');
  let renderer;
  try {
    renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  } catch (error) {
    onLost?.(error);
    throw error;
  }
  renderer.setClearColor(0x000000, 0);
  const scene = new Scene();
  const camera = new PerspectiveCamera(32, 1, .1, 60);
  camera.position.z = CAMERA_Z;
  const geometry = makeCartridgeGeometry();
  const thumbnail = makeCartridgeGeometry(true);
  // During insertion the front surface fades as one object. A depth-only pass
  // hides the underlying contact pads and the inner faces of the shell.
  const fadeDepth = new Mesh(geometry, new MeshBasicMaterial({ colorWrite: false }));
  fadeDepth.matrixAutoUpdate = false;
  fadeDepth.visible = false;
  fadeDepth.renderOrder = 1;
  scene.add(fadeDepth);
  // Ray tests use the same keyed contour with a simpler solid interior. Texture
  // detail, tiny machining features and contact dividers do not add input cost.
  const pickGeometry = solid(outline(), -.119, .238, 0);
  const pickMaterial = new MeshBasicMaterial();
  const shadowGeometry = new PlaneGeometry(2, 2);
  const pointer = new Vector2();
  const raycaster = new Raycaster();
  const rayPoint = new Vector2();
  const frustum = new Frustum();
  const projection = new Matrix4();
  const textures = new Set();
  const requests = new Map();
  let state = { position: 0, insertion: null, entry: 1, pointerX: 0, pointerY: 0, velocity: 0, reduced: false };
  let width = 1, height = 1, radiusPixels = 1, tanHalfFov = 1;
  let disposed = false, lost = false, redraw = 0, ready = false, presenting = false;

  const cartridges = games.map((game, index) => {
    const material = new ShaderMaterial({
      vertexShader: cartridgeVertex, fragmentShader: cartridgeFragment,
      uniforms: {
        uLabel: { value: null }, uPointer: { value: pointer },
        uSeed: { value: .71 * index + .2 }, uOpacity: { value: 1 },
      },
    });
    const mesh = new Mesh(geometry, material);
    mesh.userData.index = index;
    scene.add(mesh);
    const shadow = new Mesh(shadowGeometry, new ShaderMaterial({
      vertexShader: shadowVertex, fragmentShader: shadowFragment,
      uniforms: { uOpacity: { value: 0 } }, transparent: true, depthWrite: false,
    }));
    shadow.renderOrder = -1;
    scene.add(shadow);
    const pick = new Mesh(pickGeometry, pickMaterial);
    pick.userData.index = index;
    pick.matrixAutoUpdate = false;
    return { mesh, shadow, pick };
  });

  function pose() {
    const mobile = width < 720 && width / height < 1.08;
    const reduced = state.reduced;
    const position = reduced ? Math.round(state.position) : state.position;
    const line = openingLayout(reduced ? 1 : state.entry, width, height, 2 * radiusPixels, games.length);
    const insertion = reduced ? null : state.insertion;
    const clear = insertion?.clear || 0;
    const speed = reduced ? 0 : clamp(state.velocity, -4, 4);
    pointer.set(reduced ? 0 : clamp(state.pointerX, -1, 1), reduced ? 0 : clamp(state.pointerY, -1, 1));
    const selected = ((Math.round(position) % games.length) + games.length) % games.length;
    const count = games.length;
    fadeDepth.visible = false;

    for (let i = 0; i < count; i++) {
      const { mesh, shadow } = cartridges[i];
      // Draw each cartridge at its nearest position on the circular shelf.
      let delta = i - position;
      delta -= count * Math.floor(delta / count + .5);
      const distance = Math.abs(delta);
      const sign = Math.sign(delta);
      const active = i === selected;
      const card = shelfCardPose(delta, mobile, pointer.x, pointer.y, speed, line);
      let { x, y, depth, yaw, pitch, roll } = card;
      let scale = card.size * (CAMERA_Z - depth) / CAMERA_Z;
      mesh.geometry = line && line.turn < .12 && !insertion ? thumbnail : geometry;
      if (insertion) {
        if (active) {
          const { align, tilt, cardY, cardHeight } = insertion;
          x = mix(x, .5, align);
          y = mix(y, cardY / height, align);
          depth = mix(depth, 0, align);
          scale = mix(scale, cardHeight / (2 * radiusPixels), align);
          yaw = mix(yaw, -7 * tilt, align);
          pitch = mix(pitch, 3 * tilt, align);
          roll = mix(roll, -2 * tilt, align);
        } else {
          x += sign * (.54 + .055 * distance) * clear;
          y -= .14 * clear;
          yaw += sign * 26 * clear;
        }
      }
      const halfHeight = (CAMERA_Z - depth) * tanHalfFov;
      const halfWidth = halfHeight * camera.aspect;
      mesh.position.set((x * 2 - 1) * halfWidth, (1 - 2 * y) * halfHeight, depth);
      // The edge cartridges are seen from an oblique position in perspective.
      // Place its base normal toward the real eye, then apply the shelf's turn.
      const faceEye = Math.atan2(-mesh.position.x, CAMERA_Z - depth);
      mesh.rotation.set(pitch * radians, faceEye + yaw * radians, roll * radians, 'YXZ');
      mesh.scale.setScalar(scale);
      const opacity = active ? clamp(insertion?.opacity ?? 1) : 1;
      mesh.material.uniforms.uOpacity.value = opacity;
      mesh.material.transparent = opacity < 1;
      mesh.visible = opacity > 0 && x > -.26 && x < 1.26 && (active || clear < .995);
      if (mesh.visible && opacity < 1) {
        mesh.updateMatrix();
        fadeDepth.matrix.copy(mesh.matrix);
        fadeDepth.matrixWorldNeedsUpdate = true;
        fadeDepth.visible = true;
      }
      const radiusFraction = .5 * scale / halfHeight;
      const shadowY = y + radiusFraction * 1.075;
      shadow.visible = mesh.visible && clear < .94 && (!line || line.turn > .01);
      shadow.position.set(mesh.position.x + .065, (1 - 2 * shadowY) * halfHeight, depth - .15);
      shadow.scale.set(scale * (.86 - .14 * card.turn), scale * .083, 1);
      shadow.material.uniforms.uOpacity.value = (.157 - Math.min(distance, 3) * .020) * (1 - clear) * opacity * (line ? line.turn : 1);
    }
  }

  function missingVisibleLabels() {
    if (textures.size === games.length) return [];
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    return cartridges.flatMap(({ mesh }, index) => {
      if (!mesh.visible || mesh.material.uniforms.uLabel.value) return [];
      mesh.updateMatrixWorld();
      return frustum.intersectsObject(mesh) ? [index] : [];
    });
  }

  function draw() {
    if (disposed || lost || !ready) return;
    pose();
    const missing = missingVisibleLabels();
    if (missing.length) {
      presenting = false;
      for (const index of missing) void loadLabel(index);
      onPending?.(state);
      return;
    }
    renderer.render(scene, camera);
    if (!presenting) {
      presenting = true;
      onPresent?.();
    }
  }

  function invalidate() {
    if (disposed || lost || !ready || redraw) return;
    redraw = requestAnimationFrame(() => {
      redraw = 0;
      draw();
    });
  }

  function render(next = {}) {
    state = { ...state, ...next };
    if (redraw) cancelAnimationFrame(redraw);
    redraw = 0;
    draw();
  }

  function resize() {
    if (disposed || lost) return;
    const bounds = canvas.getBoundingClientRect();
    width = Math.max(1, bounds.width);
    height = Math.max(1, bounds.height);
    const mobile = width < 720 && width / height < 1.08;
    radiusPixels = mobile ? Math.min(width * .378, height * .286) : Math.min(height * .250, width * .250);
    tanHalfFov = height / (2 * radiusPixels * CAMERA_Z);
    camera.aspect = width / height;
    camera.fov = 2 * Math.atan(tanHalfFov) / radians;
    camera.updateProjectionMatrix();
    const pixelRatio = Math.max(1, Math.min(devicePixelRatio || 1, 1.9, Math.sqrt(3600000 / (width * height))));
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(Math.round(width), Math.round(height), false);
    invalidate();
  }

  function hitTest(clientX, clientY) {
    if (!ready || !presenting || disposed || lost) return null;
    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height || clientX < bounds.left || clientX > bounds.right ||
        clientY < bounds.top || clientY > bounds.bottom) return null;
    rayPoint.set((clientX - bounds.left) * 2 / bounds.width - 1, 1 - (clientY - bounds.top) * 2 / bounds.height);
    raycaster.setFromCamera(rayPoint, camera);
    const picks = [];
    for (const { mesh, pick } of cartridges) {
      if (!mesh.visible) continue;
      pick.matrixWorld.copy(mesh.matrixWorld);
      picks.push(pick);
    }
    const hit = raycaster.intersectObjects(picks, false)[0];
    return hit ? hit.object.userData.index : null;
  }

  function handleLost(event) {
    event.preventDefault();
    if (lost || disposed) return;
    lost = true;
    onLost?.(new Error('The cartridge graphics context was lost.'));
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    if (redraw) cancelAnimationFrame(redraw);
    observer?.disconnect();
    canvas.removeEventListener('webglcontextlost', handleLost);
    for (const { mesh, shadow } of cartridges) {
      mesh.material.dispose();
      shadow.material.dispose();
    }
    for (const texture of textures) texture.dispose();
    geometry.dispose();
    thumbnail.dispose();
    fadeDepth.material.dispose();
    pickGeometry.dispose();
    pickMaterial.dispose();
    shadowGeometry.dispose();
    renderer.dispose();
  }

  async function decodeLabel(index) {
    let texture;
    try {
      // Three uses image.width for its mip count and naturalWidth for storage.
      // A shelf <img> changes size with layout. A detached image keeps both
      // measurements in source pixels and shares the browser's image resource.
      const image = new Image();
      image.decoding = 'async';
      image.src = games[index].label;
      if (image.decode) await image.decode();
      else if (!image.complete) await new Promise((resolve, reject) => {
        image.addEventListener('load', resolve, { once:true });
        image.addEventListener('error', reject, { once:true });
      });
      if (!image.naturalWidth) throw new Error('The cartridge artwork did not load.');
      texture = new Texture(image);
    } catch (error) {
      if (disposed || lost) return;
      texture = temporaryLabel(games[index].title);
      if (!texture) throw error;
    }
    if (disposed || lost) { texture.dispose(); return; }
    texture.colorSpace = NoColorSpace; // The lacquer shader preserves the printed artwork’s sRGB values.
    texture.wrapS = texture.wrapT = ClampToEdgeWrapping;
    texture.minFilter = LinearMipmapLinearFilter;
    texture.magFilter = LinearFilter;
    texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    texture.needsUpdate = true;
    renderer.initTexture(texture);
    textures.add(texture);
    cartridges[index].mesh.material.uniforms.uLabel.value = texture;
    invalidate();
  }

  function loadLabel(index) {
    if (!requests.has(index)) requests.set(index, decodeLabel(index));
    return requests.get(index);
  }

  const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(resize);
  observer?.observe(canvas);
  canvas.addEventListener('webglcontextlost', handleLost);
  resize();
  try {
    // A history return can start on any game, and the visitor can keep using
    // the printed shelf while the labels decode. Recheck the current view.
    while (!lost) {
      Object.assign(state, readInitialState?.());
      pose();
      const missing = missingVisibleLabels();
      if (!missing.length) break;
      await Promise.all(missing.map(loadLabel));
    }
    if (lost) throw new Error('The cartridge graphics context was lost.');
    ready = true;
    draw();
  } catch (error) {
    if (!lost) onLost?.(error);
    dispose();
    throw error;
  }
  onReady?.();

  // Decode neighboring artwork first, with bounded concurrency. A completion
  // invalidates one frame; a shelf at rest has no perpetual rendering loop.
  const distance = index => Math.abs(index - state.position - games.length * Math.round((index - state.position) / games.length));
  const queue = games.map((_, index) => index).filter(index => !requests.has(index))
    .sort((a, b) => distance(a) - distance(b));
  async function loadNext() {
    while (!disposed && !lost && queue.length) await loadLabel(queue.shift());
  }
  const workers = Math.min(3, queue.length);
  for (let i = 0; i < workers; i++) void loadNext();
  return { render, resize, hitTest, dispose };
}
