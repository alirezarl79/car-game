// بازی رانندگی سه‌بعدی: جادهٔ واقعی، افکت‌های گرافیکی، کنترل لمسی
(function () {
  'use strict';
  var T = window.THREE;
  if (!T) {
    document.body.innerHTML = '<div class="overlay"><h1>خطای بارگذاری</h1><button class="btnMenu" onclick="location.reload()">تلاش دوباره</button></div>';
    return;
  }

  // ---------- عناصر ----------
  var $ = function (id) { return document.getElementById(id); };
  var cv = $('canvas'), hud = $('hud'), ctrls = $('ctrls');
  var spdEl = $('spd'), nitEl = $('nit');

  var warn = document.createElement('div');
  warn.style.cssText = 'position:fixed;top:64px;left:50%;transform:translateX(-50%);padding:10px 18px;border-radius:12px;' +
    'background:rgba(200,30,30,.82);color:#fff;font:bold 15px Tahoma,sans-serif;z-index:20;display:none;text-align:center;direction:rtl';
  document.body.appendChild(warn);

  // ---------- رندر ----------
  var renderer = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;

  var scene = new T.Scene();
  var camera = new T.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 2200);

  // ---------- آسمان غروب ----------
  function skyTexture() {
    var c = document.createElement('canvas'); c.width = 4; c.height = 512;
    var x = c.getContext('2d');
    var g = x.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0.00, '#0d1b3e');
    g.addColorStop(0.28, '#2c3566');
    g.addColorStop(0.48, '#a4517a');
    g.addColorStop(0.63, '#e8734a');
    g.addColorStop(0.76, '#f7a25c');
    g.addColorStop(0.90, '#ffd79a');
    g.addColorStop(1.00, '#ffe9c3');
    x.fillStyle = g; x.fillRect(0, 0, 4, 512);
    var t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    return t;
  }
  var sky = new T.Mesh(
    new T.SphereGeometry(1600, 32, 20),
    new T.MeshBasicMaterial({ map: skyTexture(), side: T.BackSide, depthWrite: false, fog: false })
  );
  scene.add(sky);

  scene.fog = new T.FogExp2(0xe9905f, 0.0022);

  // ---------- نور ----------
  var hemi = new T.HemisphereLight(0xffcf9e, 0x33452c, 0.85);
  scene.add(hemi);

  var sun = new T.DirectionalLight(0xffb066, 2.1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 400;
  sun.shadow.camera.left = -70;
  sun.shadow.camera.right = 70;
  sun.shadow.camera.top = 70;
  sun.shadow.camera.bottom = -70;
  sun.shadow.bias = -0.0006;
  scene.add(sun);
  scene.add(sun.target);

  var sunPos = new T.Vector3(-260, 60, 520);
  var sunBall = new T.Mesh(new T.SphereGeometry(26, 24, 24), new T.MeshBasicMaterial({ color: 0xfff3c0, fog: false }));
  sunBall.position.copy(sunPos);
  scene.add(sunBall);

  function glowTexture() {
    var c = document.createElement('canvas'); c.width = c.height = 128;
    var x = c.getContext('2d');
    var g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,240,190,0.95)');
    g.addColorStop(0.35, 'rgba(255,190,120,0.45)');
    g.addColorStop(1, 'rgba(255,150,90,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    return new T.CanvasTexture(c);
  }
  var glowTex = glowTexture();
  var sunGlow = new T.Sprite(new T.SpriteMaterial({ map: glowTex, transparent: true, blending: T.AdditiveBlending, depthWrite: false, depthTest: false, fog: false }));
  sunGlow.position.copy(sunPos); sunGlow.scale.set(520, 520, 1);
  scene.add(sunGlow);

  var rays = new T.Group();
  for (var ri = 0; ri < 7; ri++) {
    var rc = document.createElement('canvas'); rc.width = 64; rc.height = 256;
    var rx = rc.getContext('2d');
    var rg = rx.createLinearGradient(0, 0, 0, 256);
    rg.addColorStop(0, 'rgba(255,225,160,0.30)');
    rg.addColorStop(1, 'rgba(255,200,140,0)');
    rx.fillStyle = rg; rx.fillRect(0, 0, 64, 256);
    var rtex = new T.CanvasTexture(rc);
    var rmat = new T.MeshBasicMaterial({ map: rtex, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false });
    var rmesh = new T.Mesh(new T.PlaneGeometry(46, 460), rmat);
    rmesh.position.set(-420 - ri * 26, 150, 260 + ri * 40);
    rmesh.lookAt(0, 0, 0);
    rmesh.rotation.z += 0.18 + ri * 0.03;
    rays.add(rmesh);
  }
  scene.add(rays);

  // ---------- جاده ----------
  var ROAD_HALF = 7.0;
  var SHOULDER = 2.2;
  var Z_START = -260;
  var Z_END = 1750;
  var offRoadLimit = ROAD_HALF + 2.6;

  function centerX(z) {
    return 58 * Math.sin(z * 0.0032) + 20 * Math.sin(z * 0.0071 + 1.1);
  }
  function centerDX(z) {
    return 58 * 0.0032 * Math.cos(z * 0.0032) + 20 * 0.0071 * Math.cos(z * 0.0071 + 1.1);
  }

  function noiseTexture(size, painter, repeatX, repeatY) {
    var c = document.createElement('canvas'); c.width = c.height = size;
    var x = c.getContext('2d');
    painter(c, x);
    var t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.set(repeatX || 1, repeatY || 1);
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    t.colorSpace = T.SRGBColorSpace;
    return t;
  }

  var asphaltMap = noiseTexture(256, function (c, x) {
    x.fillStyle = '#2f2f31'; x.fillRect(0, 0, 256, 256);
    for (var i = 0; i < 14000; i++) {
      var v = 38 + Math.random() * 55;
      x.fillStyle = 'rgba(' + v + ',' + v + ',' + (v + 3) + ',0.9)';
      x.fillRect(Math.random() * 256, Math.random() * 256, 1.7, 1.7);
    }
    for (var k = 0; k < 8; k++) {
      x.strokeStyle = 'rgba(20,20,22,0.45)';
      x.lineWidth = 1 + Math.random() * 2;
      x.beginPath();
      var sx = Math.random() * 256, sy = Math.random() * 256;
      x.moveTo(sx, sy);
      for (var s = 0; s < 5; s++) { sx += (Math.random() - 0.5) * 40; sy += Math.random() * 30; x.lineTo(sx, sy); }
      x.stroke();
    }
  }, 1, 1);

  var asphaltRough = noiseTexture(256, function (c, x) {
    x.fillStyle = '#b8b8b8'; x.fillRect(0, 0, 256, 256);
    for (var i = 0; i < 18; i++) {
      var px = Math.random() * 256, py = Math.random() * 256;
      var rr = 18 + Math.random() * 46;
      var g = x.createRadialGradient(px, py, 0, px, py, rr);
      g.addColorStop(0, 'rgba(30,30,30,0.95)');
      g.addColorStop(0.7, 'rgba(60,60,60,0.55)');
      g.addColorStop(1, 'rgba(184,184,184,0)');
      x.fillStyle = g;
      x.beginPath(); x.ellipse(px, py, rr, rr * 0.6, Math.random() * 3, 0, Math.PI * 2); x.fill();
    }
  }, 1, 1);

  var asphaltNormal = noiseTexture(256, function (c, x) {
    x.fillStyle = '#8080ff'; x.fillRect(0, 0, 256, 256);
    for (var i = 0; i < 9000; i++) {
      var a = Math.random() * Math.PI * 2;
      x.fillStyle = 'rgba(' + Math.round(128 + Math.cos(a) * 42) + ',' + Math.round(128 + Math.sin(a) * 42) + ',255,0.75)';
      x.beginPath(); x.arc(Math.random() * 256, Math.random() * 256, Math.random() * 3.5, 0, Math.PI * 2); x.fill();
    }
  }, 1, 1);

  var grassMap = noiseTexture(256, function (c, x) {
    x.fillStyle = '#3f5e2c'; x.fillRect(0, 0, 256, 256);
    for (var i = 0; i < 16000; i++) {
      var g = 60 + Math.random() * 70;
      x.fillStyle = 'rgba(' + Math.round(g * 0.55) + ',' + Math.round(g) + ',' + Math.round(g * 0.42) + ',0.9)';
      x.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
    }
  }, 90, 90);

  var ground = new T.Mesh(
    new T.PlaneGeometry(4000, 4000),
    new T.MeshStandardMaterial({ map: grassMap, roughness: 1, metalness: 0 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0;
  ground.receiveShadow = true;
  scene.add(ground);

  function buildRibbon(halfWidth, y, material, uvScaleV) {
    var pos = [], uv = [], idx = [];
    var step = 4, n = 0;
    for (var z = Z_START; z <= Z_END; z += step) {
      var cx = centerX(z);
      var dx = centerDX(z);
      var len = Math.sqrt(1 + dx * dx);
      var nx = 1 / len, nz = -dx / len;
      pos.push(cx - nx * halfWidth, y, z - nz * halfWidth);
      pos.push(cx + nx * halfWidth, y, z + nz * halfWidth);
      uv.push(0, z / uvScaleV);
      uv.push(1, z / uvScaleV);
      n++;
    }
    for (var i = 0; i < n - 1; i++) {
      var a = i * 2, b = i * 2 + 1, c2 = (i + 1) * 2, d = (i + 1) * 2 + 1;
      idx.push(a, c2, b, b, c2, d);
    }
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    var m = new T.Mesh(g, material);
    m.receiveShadow = true;
    m.frustumCulled = false;
    scene.add(m);
    return m;
  }

  var shoulderMat = new T.MeshStandardMaterial({ color: 0x8a7452, roughness: 1, metalness: 0 });
  buildRibbon(ROAD_HALF + SHOULDER, 0.015, shoulderMat, 8);

  var roadMat = new T.MeshPhysicalMaterial({
    map: asphaltMap,
    normalMap: asphaltNormal,
    normalScale: new T.Vector2(0.55, 0.55),
    roughnessMap: asphaltRough,
    roughness: 0.62,
    metalness: 0.42,
    clearcoat: 0.65,
    clearcoatRoughness: 0.22,
    envMapIntensity: 1.5,
    side: T.DoubleSide
  });
  buildRibbon(ROAD_HALF, 0.03, roadMat, 8);

  var dashMat = new T.MeshStandardMaterial({ color: 0xf7f7ee, roughness: 0.55, emissive: 0x222018, emissiveIntensity: 0.25 });
  (function () {
    var pos = [], idx = [], n = 0;
    var dashLen = 4.5, gap = 7.5, halfW = 0.2;
    for (var z = Z_START; z <= Z_END; z += dashLen + gap) {
      var cx = centerX(z), dx = centerDX(z);
      var len = Math.sqrt(1 + dx * dx);
      var nx = 1 / len, nz = -dx / len;
      var z2 = z + dashLen, cx2 = centerX(z2), dx2 = centerDX(z2);
      var len2 = Math.sqrt(1 + dx2 * dx2), nx2 = 1 / len2, nz2 = -dx2 / len2;
      var base = n * 4;
      pos.push(cx - nx * halfW, 0.055, z - nz * halfW);
      pos.push(cx + nx * halfW, 0.055, z + nz * halfW);
      pos.push(cx2 - nx2 * halfW, 0.055, z2 - nz2 * halfW);
      pos.push(cx2 + nx2 * halfW, 0.055, z2 + nz2 * halfW);
      idx.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
      n += 4;
    }
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    var m = new T.Mesh(g, dashMat);
    m.frustumCulled = false;
    scene.add(m);
  })();

  [-1, 1].forEach(function (side) {
    var pos = [], idx = [], n = 0, halfW = 0.16;
    for (var z = Z_START; z <= Z_END; z += 6) {
      var cx = centerX(z), dx = centerDX(z);
      var len = Math.sqrt(1 + dx * dx);
      var nx = 1 / len, nz = -dx / len;
      var off = side * (ROAD_HALF - 0.55);
      pos.push(cx + nx * (off - halfW), 0.055, z + nz * (off - halfW));
      pos.push(cx + nx * (off + halfW), 0.055, z + nz * (off + halfW));
      n += 2;
    }
    for (var i = 0; i < n / 2 - 1; i++) {
      var a = i * 2, b = i * 2 + 1, c2 = (i + 1) * 2, d = (i + 1) * 2 + 1;
      idx.push(a, c2, b, b, c2, d);
    }
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    var m = new T.Mesh(g, dashMat);
    m.frustumCulled = false;
    scene.add(m);
  });

  function guardSection() {
    var gp = new T.Group();
    var gmat = new T.MeshStandardMaterial({ color: 0xc9ccd0, metalness: 0.75, roughness: 0.35 });
    var bar = new T.Mesh(new T.BoxGeometry(0.08, 0.34, 6.2), gmat);
    bar.position.y = 0.72; bar.castShadow = true; gp.add(bar);
    var postMat = new T.MeshStandardMaterial({ color: 0x9aa0a6, metalness: 0.6, roughness: 0.5 });
    [-2.4, 0, 2.4].forEach(function (zz) {
      var p = new T.Mesh(new T.BoxGeometry(0.1, 0.9, 0.1), postMat);
      p.position.set(0, 0.32, zz); p.castShadow = true; gp.add(p);
    });
    return gp;
  }
  for (var gz = Z_START; gz < Z_END; gz += 6.2) {
    var gcx = centerX(gz), gdx = centerDX(gz);
    var ang = Math.atan(gdx);
    (function (cx, ang, z0) {
      [-1, 1].forEach(function (side) {
        var g2 = guardSection();
        var nx = Math.cos(ang) * side, nz = -Math.sin(ang) * side;
        g2.position.set(cx + nx * (ROAD_HALF + SHOULDER + 0.4), 0, z0 + nz * (ROAD_HALF + SHOULDER + 0.4));
        g2.rotation.y = ang;
        scene.add(g2);
      });
    })(gcx, ang, gz);
  }

  function lampPost() {
    var g = new T.Group();
    var mat = new T.MeshStandardMaterial({ color: 0x555b60, metalness: 0.5, roughness: 0.6 });
    var pole = new T.Mesh(new T.CylinderGeometry(0.11, 0.15, 8.5, 8), mat);
    pole.position.y = 4.25; pole.castShadow = true; g.add(pole);
    var arm = new T.Mesh(new T.BoxGeometry(2.2, 0.14, 0.14), mat);
    arm.position.set(-1.0, 8.4, 0); g.add(arm);
    var head = new T.Mesh(new T.BoxGeometry(1.1, 0.18, 0.5), new T.MeshStandardMaterial({ color: 0xfff0c8, emissive: 0xffcc66, emissiveIntensity: 1.4 }));
    head.position.set(-2.0, 8.3, 0); g.add(head);
    return g;
  }
  for (var lz = Z_START + 40; lz < Z_END; lz += 55) {
    var lcx = centerX(lz), ldx = centerDX(lz), lp = lampPost();
    lp.position.set(lcx - (ROAD_HALF + SHOULDER + 1.2), 0, lz);
    lp.rotation.y = Math.atan(ldx);
    scene.add(lp);
  }

  function tree(x, z, s) {
    var g = new T.Group();
    var trunk = new T.Mesh(new T.CylinderGeometry(0.22, 0.34, 2.6, 7), new T.MeshStandardMaterial({ color: 0x53381e, roughness: 0.95 }));
    trunk.position.y = 1.3; trunk.castShadow = true; g.add(trunk);
    var c1 = new T.Mesh(new T.ConeGeometry(1.7, 3.4, 9), new T.MeshStandardMaterial({ color: 0x2a5a26, roughness: 0.9 }));
    c1.position.y = 3.4; c1.castShadow = true; g.add(c1);
    var c2 = new T.Mesh(new T.ConeGeometry(1.25, 2.7, 9), new T.MeshStandardMaterial({ color: 0x357031, roughness: 0.9 }));
    c2.position.y = 4.9; c2.castShadow = true; g.add(c2);
    g.position.set(x, 0, z);
    g.scale.setScalar(s);
    scene.add(g);
  }
  var seed = 12345;
  function rnd() { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }
  for (var tz = Z_START; tz < Z_END; tz += 9) {
    var tcx = centerX(tz), tdx = centerDX(tz), tang = Math.atan(tdx);
    (function (cx, ang, z0) {
      [-1, 1].forEach(function (side) {
        if (rnd() > 0.55) return;
        var dist = ROAD_HALF + SHOULDER + 3 + rnd() * 22;
        tree(cx + Math.cos(ang) * side * dist, z0 + rnd() * 6, 0.8 + rnd() * 0.9);
      });
    })(tcx, tang, tz);
  }

  for (var mi = 0; mi < 26; mi++) {
    var ma = (mi / 26) * Math.PI * 2;
    var mr = 620 + rnd() * 320;
    var mt = new T.Mesh(
      new T.ConeGeometry(60 + rnd() * 70, 110 + rnd() * 120, 7),
      new T.MeshStandardMaterial({ color: 0x5a4a63, roughness: 1, metalness: 0 })
    );
    mt.position.set(Math.cos(ma) * mr, 40, 500 + Math.sin(ma) * mr);
    scene.add(mt);
  }

  // ---------- ماشین ----------
  function envCube() {
    var faces = [];
    var cols = [['#8fb6e8', '#ffe6b0'], ['#8fb6e8', '#ffe6b0'], ['#ffbe7a', '#a4517a'], ['#3f5e2c', '#1a2418'], ['#9fc4ee', '#ffe6b0'], ['#9fc4ee', '#ffe6b0']];
    for (var i = 0; i < 6; i++) {
      var c = document.createElement('canvas'); c.width = c.height = 64;
      var x = c.getContext('2d');
      var g = x.createLinearGradient(0, 0, 0, 64);
      g.addColorStop(0, cols[i][0]); g.addColorStop(1, cols[i][1]);
      x.fillStyle = g; x.fillRect(0, 0, 64, 64);
      faces.push(c);
    }
    var ct = new T.CubeTexture(faces);
    ct.needsUpdate = true;
    ct.colorSpace = T.SRGBColorSpace;
    return ct;
  }
  var env = envCube();
  scene.environment = env;

  var bodyMat = new T.MeshPhysicalMaterial({
    color: 0x1b5fae, metalness: 0.55, roughness: 0.24,
    clearcoat: 1.0, clearcoatRoughness: 0.06, envMap: env, envMapIntensity: 1.25
  });
  var glassMat = new T.MeshPhysicalMaterial({ color: 0x9fd4ff, metalness: 0.1, roughness: 0.06, transparent: true, opacity: 0.42, clearcoat: 1 });
  var blackMat = new T.MeshStandardMaterial({ color: 0x14161a, roughness: 0.55, metalness: 0.2 });
  var chromeMat = new T.MeshStandardMaterial({ color: 0xd8dde3, metalness: 1, roughness: 0.14, envMap: env });
  var tyreMat = new T.MeshStandardMaterial({ color: 0x101014, roughness: 0.85 });
  var headMat = new T.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff0c0, emissiveIntensity: 1.5 });
  var tailMat = new T.MeshStandardMaterial({ color: 0xff2a2a, emissive: 0xff1a1a, emissiveIntensity: 1.2 });

  var car = new T.Group();
  scene.add(car);

  function box(w, h, d, mat, x, y, z) {
    var m = new T.Mesh(new T.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = true; m.receiveShadow = true;
    car.add(m);
    return m;
  }

  box(1.94, 0.46, 4.6, bodyMat, 0, 0.62, 0);
  box(1.84, 0.44, 2.5, bodyMat, 0, 1.05, -0.15);
  box(1.9, 0.16, 1.5, bodyMat, 0, 0.9, 1.45);
  box(1.86, 0.18, 1.2, bodyMat, 0, 0.92, -1.65);
  box(1.66, 0.09, 1.9, bodyMat, 0, 1.3, -0.15);
  box(1.7, 0.4, 2.2, glassMat, 0, 1.08, -0.15);
  var wsF = new T.Mesh(new T.PlaneGeometry(1.6, 0.46), glassMat);
  wsF.position.set(0, 1.12, 1.0); wsF.rotation.x = -0.45; car.add(wsF);
  var wsR = new T.Mesh(new T.PlaneGeometry(1.55, 0.42), glassMat);
  wsR.position.set(0, 1.12, -1.3); wsR.rotation.x = 0.45; car.add(wsR);
  box(2.0, 0.2, 0.22, chromeMat, 0, 0.44, 2.3);
  box(2.0, 0.2, 0.22, chromeMat, 0, 0.44, -2.3);
  box(1.5, 0.2, 0.08, blackMat, 0, 0.66, 2.31);
  box(0.4, 0.18, 0.08, headMat, -0.66, 0.72, 2.33);
  box(0.4, 0.18, 0.08, headMat, 0.66, 0.72, 2.33);
  box(0.4, 0.16, 0.08, tailMat, -0.66, 0.72, -2.33);
  box(0.4, 0.16, 0.08, tailMat, 0.66, 0.72, -2.33);
  box(0.14, 0.1, 0.24, bodyMat, -1.02, 1.12, 0.55);
  box(0.14, 0.1, 0.24, bodyMat, 1.02, 1.12, 0.55);
  var plate = new T.Mesh(new T.PlaneGeometry(0.82, 0.2), new T.MeshStandardMaterial({ color: 0xf2f2f2 }));
  plate.position.set(0, 0.46, -2.42); plate.rotation.y = Math.PI; car.add(plate);

  function wheel(x, z, front) {
    var g = new T.Group();
    var tyre = new T.Mesh(new T.CylinderGeometry(0.42, 0.42, 0.3, 22), tyreMat);
    tyre.rotation.z = Math.PI / 2; tyre.castShadow = true; g.add(tyre);
    var rim = new T.Mesh(new T.CylinderGeometry(0.22, 0.22, 0.32, 16), chromeMat);
    rim.rotation.z = Math.PI / 2; g.add(rim);
    var hub = new T.Mesh(new T.CylinderGeometry(0.1, 0.1, 0.34, 10), blackMat);
    hub.rotation.z = Math.PI / 2; g.add(hub);
    var pivot = new T.Group();
    pivot.position.set(x, 0.42, z);
    pivot.add(g);
    car.add(pivot);
    return { spin: g, pivot: pivot, front: front };
  }
  var wheels = [wheel(-1.02, 1.52, true), wheel(1.02, 1.52, true), wheel(-1.02, -1.6, false), wheel(1.02, -1.6, false)];

  (function () {
    var c = document.createElement('canvas'); c.width = c.height = 128;
    var x = c.getContext('2d');
    var g = x.createRadialGradient(64, 64, 6, 64, 64, 62);
    g.addColorStop(0, 'rgba(0,0,0,0.62)');
    g.addColorStop(0.55, 'rgba(0,0,0,0.34)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    var t = new T.CanvasTexture(c);
    var ao = new T.Mesh(new T.PlaneGeometry(3.4, 6.2), new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
    ao.rotation.x = -Math.PI / 2; ao.position.y = 0.05;
    car.add(ao);
  })();

  var nitroFlames = [];
  [-0.55, 0.55].forEach(function (x) {
    var s = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: 0xffa233, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false }));
    s.position.set(x, 0.5, -2.5);
    s.scale.set(1.1, 1.1, 1);
    car.add(s);
    nitroFlames.push(s);
  });
  var nitroLight = new T.PointLight(0xff7a1a, 0, 9);
  nitroLight.position.set(0, 0.6, -2.6);
  car.add(nitroLight);

  var speedLines = [];
  var speedGroup = new T.Group();
  car.add(speedGroup);
  (function () {
    var c = document.createElement('canvas'); c.width = 128; c.height = 6;
    var x = c.getContext('2d');
    var g = x.createLinearGradient(0, 0, 128, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.85)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 6);
    var tex = new T.CanvasTexture(c);
    for (var i = 0; i < 26; i++) {
      var sp = new T.Sprite(new T.SpriteMaterial({ map: tex, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false }));
      sp.scale.set(9, 0.22, 1);
      sp.position.set((Math.random() - 0.5) * 26, 0.7 + Math.random() * 3.2, Math.random() * 30 - 26);
      speedGroup.add(sp);
      speedLines.push(sp);
    }
  })();

  // ---------- حالت بازی ----------
  var keys = { gas: 0, brake: 0, left: 0, right: 0, nitro: 0 };
  var state = {
    running: false, over: false, speed: 0, heading: 0,
    nitro: 100, offTime: 0, off: false, sens: 1
  };

  function bindel(id, key) {
    var el = $(id);
    if (!el) return;
    var on = function (e) { if (e.cancelable) e.preventDefault(); keys[key] = 1; };
    var off = function (e) { if (e.cancelable) e.preventDefault(); keys[key] = 0; };
    el.addEventListener('touchstart', on, { passive: false });
    el.addEventListener('touchend', off, { passive: false });
    el.addEventListener('touchcancel', off, { passive: false });
    el.addEventListener('mousedown', on);
    el.addEventListener('mouseup', off);
    el.addEventListener('mouseleave', off);
  }
  bindel('gas', 'gas'); bindel('brake', 'brake');
  bindel('left', 'left'); bindel('right', 'right'); bindel('nitro', 'nitro');

  window.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') keys.gas = 1;
    if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') keys.brake = 1;
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = 1;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = 1;
    if (e.key === 'Shift') keys.nitro = 1;
  });
  window.addEventListener('keyup', function (e) {
    if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') keys.gas = 0;
    if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') keys.brake = 0;
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = 0;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = 0;
    if (e.key === 'Shift') keys.nitro = 0;
  });

  var overlays = ['menu', 'settings', 'about', 'gameover'];
  function showOverlay(id) {
    overlays.forEach(function (o) { $(o).style.display = (o === id ? 'flex' : 'none'); });
  }
  function hideOverlays() { overlays.forEach(function (o) { $(o).style.display = 'none'; }); }

  var actx = null, master = null, engineOsc = null, engineGain = null;
  function initAudio() {
    if (actx) return;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      actx = new AC();
      master = actx.createGain();
      master.gain.value = (+$('vol').value) / 100;
      master.connect(actx.destination);
      engineOsc = actx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 70;
      engineGain = actx.createGain();
      engineGain.gain.value = 0.045;
      engineOsc.connect(engineGain); engineGain.connect(master); engineOsc.start();
    } catch (e) { actx = null; }
  }
  function engineSound(v, nitroOn) {
    if (!engineOsc) return;
    var f = 68 + v * 5.2 + (nitroOn ? 22 : 0);
    engineOsc.frequency.setTargetAtTime(f, actx.currentTime, 0.09);
    engineGain.gain.setTargetAtTime(0.03 + Math.min(0.05, v * 0.0012), actx.currentTime, 0.15);
  }

  function resetGame() {
    state.speed = 0; state.nitro = 100; state.offTime = 0; state.off = false; state.over = false;
    state.heading = Math.atan(centerDX(0));
    car.position.set(centerX(0), 0, 0);
    car.rotation.set(0, state.heading, 0);
    camera.position.set(car.position.x - Math.sin(state.heading) * 12, 5.6, car.position.z - Math.cos(state.heading) * 12);
    warn.style.display = 'none';
    spdEl.textContent = '0'; nitEl.textContent = '100';
  }
  function startGame() {
    initAudio();
    hideOverlays();
    hud.style.display = 'block';
    ctrls.style.display = 'flex';
    warn.style.display = 'none';
    state.running = true;
    resetGame();
  }
  function gameOver(msg) {
    state.running = false; state.over = true;
    $('goMsg').textContent = msg || 'ماشین از جاده خارج شد!';
    hud.style.display = 'none';
    ctrls.style.display = 'none';
    warn.style.display = 'none';
    showOverlay('gameover');
  }

  $('btnStart').addEventListener('click', startGame);
  $('btnSettings').addEventListener('click', function () { showOverlay('settings'); });
  $('btnAbout').addEventListener('click', function () { showOverlay('about'); });
  $('btnBackSet').addEventListener('click', function () { showOverlay('menu'); });
  $('btnBackAbout').addEventListener('click', function () { showOverlay('menu'); });
  $('btnReplay').addEventListener('click', startGame);
  $('btnMenuBack').addEventListener('click', function () {
    hideOverlays(); showOverlay('menu');
    hud.style.display = 'none'; ctrls.style.display = 'none';
    state.running = false;
  });
  $('vol').addEventListener('input', function (e) { if (master) master.gain.value = (+e.target.value) / 100; });
  $('sens').addEventListener('input', function (e) { state.sens = (+e.target.value) / 100; });
  try {
    var sv = localStorage.getItem('car_vol'); if (sv) $('vol').value = sv;
    var ss = localStorage.getItem('car_sens'); if (ss) $('sens').value = ss;
  } catch (e0) {}
  $('vol').addEventListener('change', function (e) { try { localStorage.setItem('car_vol', e.target.value); } catch (er) {} });
  $('sens').addEventListener('change', function (e) { try { localStorage.setItem('car_sens', e.target.value); } catch (er) {} });

  window.addEventListener('resize', function () {
    renderer.setSize(window.innerWidth, window.innerHeight);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  });

  var clock = new T.Clock();

  function update(dt) {
    var s = state;
    var steer = (keys.left ? -1 : 0) + (keys.right ? 1 : 0);
    var usingNitro = keys.nitro && s.nitro > 3;

    if (keys.gas) s.speed += (usingNitro ? 21 : 10.5) * dt;
    else s.speed -= (keys.brake ? 18 : 4.5) * dt;
    if (keys.brake && s.speed > 0) s.speed -= 14 * dt;
    var maxSpeed = usingNitro ? 56 : 35;
    if (s.speed > maxSpeed) s.speed -= 12 * dt;
    if (s.speed < 0) s.speed = 0;

    if (usingNitro) s.nitro = Math.max(0, s.nitro - 24 * dt);
    else s.nitro = Math.min(100, s.nitro + 9 * dt);

    var turnRate = 1.95 * s.sens * (0.35 + Math.min(1, s.speed / 24));
    s.heading -= steer * turnRate * dt;
    car.rotation.y = s.heading;

    var dirX = Math.sin(s.heading), dirZ = Math.cos(s.heading);
    car.position.x += dirX * s.speed * dt;
    car.position.z += dirZ * s.speed * dt;
    car.position.y = 0;

    var offset = car.position.x - centerX(car.position.z);
    var dist = Math.abs(offset);
    s.off = dist > offRoadLimit;

    if (s.off) {
      s.offTime += dt;
      s.speed = Math.max(0, s.speed - 9 * dt);
      warn.style.display = 'block';
      var leftT = Math.max(0, 5 - s.offTime);
      warn.textContent = 'از جاده خارج شدی! برگرد روی آسفالت (' + leftT.toFixed(1) + ' ثانیه)';
      if (s.offTime > 5) { gameOver('ماشین از جاده خارج شد!'); return; }
    } else {
      s.offTime = Math.max(0, s.offTime - dt * 2);
      warn.style.display = 'none';
    }

    wheels.forEach(function (w) {
      w.spin.rotation.x += s.speed * dt / 0.42;
      if (w.front) w.pivot.rotation.y = -steer * 0.42 * s.sens;
    });

    var flame = usingNitro ? 1 : 0;
    nitroFlames.forEach(function (f) {
      f.material.opacity = flame ? 0.85 : 0;
      var sc = flame ? 1.3 + Math.random() * 0.5 : 1;
      f.scale.set(sc, sc * (flame ? 1.8 : 1), 1);
    });
    nitroLight.intensity = flame ? 2.6 : 0;

    speedLines.forEach(function (sp) {
      sp.material.opacity = Math.max(0, Math.min(0.55, (s.speed - 16) / 40));
      sp.position.z -= s.speed * dt * 1.6;
      if (sp.position.z < -30) sp.position.z += 34;
    });

    var back = 11 + s.speed * 0.06;
    camera.position.lerp(new T.Vector3(car.position.x - dirX * back, 5.4 + s.speed * 0.015, car.position.z - dirZ * back), Math.min(1, 6 * dt));
    camera.lookAt(car.position.x + dirX * 7, 1.5, car.position.z + dirZ * 7);
    var targetFov = 62 + Math.min(16, s.speed * 0.42);
    camera.fov += (targetFov - camera.fov) * Math.min(1, 3 * dt);
    camera.updateProjectionMatrix();

    sun.target.position.copy(car.position);
    sun.position.set(car.position.x - 120, 90, car.position.z + 160);

    engineSound(s.speed, usingNitro);
    spdEl.textContent = Math.round(s.speed * 3.6);
    nitEl.textContent = Math.round(s.nitro);
  }

  function loop() {
    requestAnimationFrame(loop);
    var dt = Math.min(0.05, clock.getDelta());
    if (state.running) update(dt);
    rays.rotation.y += 0.0004;
    renderer.render(scene, camera);
  }

  resetGame();
  loop();
})();
