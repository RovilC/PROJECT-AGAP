/* Project AGAP – exploded 3D viewer for the website.
   Uses the same model (agap.glb), three.js build and explode moves as the AGAP simulation (v12, explode.js). */
(function () {
  'use strict';
  var V = window.__AGAP_VENDOR;
  var box = document.getElementById('xviewer');
  if (!box) return;
  var stage = box.querySelector('.xstage');
  var loadEl = box.querySelector('.xload');
  var tip = box.querySelector('.xtip');
  var slider = document.getElementById('xslider');
  var pct = document.getElementById('xpct');
  var bAsm = document.getElementById('xasm');
  var bExp = document.getElementById('xexp');

  function fail(msg) { loadEl.innerHTML = '<p>' + msg + '</p>'; loadEl.classList.add('err'); }
  if (!V) { fail('3D viewer could not start.'); return; }
  var THREE = V.THREE;

  // ---- explode groups (copied from the simulation's explode.js) ----
  var GROUPS = [
    { label: 'Electric heating', re: /^(Finned_Tubular_Heater|Heater_Terminal_Box)/, off: [0, 0, 1.05] },
    { label: 'Electric heating', re: /^Coil_Cover/, off: [0, 0, 0.62] },
    { label: 'Drying trays', re: /^Mesh_Tray_/, off: [0, 0.9, 0] },
    { label: 'Weighing', re: /^(Load_Cell|Cable_LoadCell)/, off: [0, 0, 1.55] },
    { label: 'Roof, fans & exhaust', re: /^(Chamber_Glass_Roof|Chamber_Metal_Roof|Chamber_Roof_Frame|Chamber_Fan|Exhaust_|Cable_Roof_Fan|Riser_Fan)/, off: [0, 1.95, 0] },
    { label: 'Drying chamber', re: /^Door_Leaf/, off: [0, 0, 0.5] },
    { label: 'Drying chamber', re: /^Drying_Rack_Frame/, off: [0, 0.45, 0] },
    { label: 'Control panel', re: /^(Compartment_|Front_Panel|Button_|Emergency|Main_Isolator|Panel_|Side_Panel|AC_|Control_|AGAP_Main|Raspberry_Pi|Pi_GPIO|Touchscreen_|MAX6675|HX711|DS3231|Exhaust_Temp|Buck_|Power_DIN|DIN_|DC_|Automatic_|SSR_|Blocking|Terminal_|Battery|BMS|MPPT|Solar_Input|Biomass_Link|Conduit_Gland|Chassis|W_|PROPOSED_|Divider_Insulation)/, off: [-0.9, 0, 0.1] },
    { label: 'Sensors', re: /^(SHT31|Ktype|Sensor_Power|Riser_Sensors|Cable_SHT31|Conduit_Junction)/, off: [0, 0, -0.35] },
    { label: 'Hot-air duct', re: /^(Stub_|Suction_Fan|Joint_Flange|VBand|Duct_Collar)/, off: [0.6, 0, 0.4] },
    { label: 'Biomass stove', re: /^(Heater_|Front_Plaster|Front_Brick|Front_Angle|Front_Ash|Front_Tube|Hopper_|HX_|Chimney)/, off: [1.25, 0, 0] },
    { label: 'Solar panel', re: /^Solar_Unit_Root/, off: [0, 0, -0.8] },
    { label: 'Drying chamber', re: /^Chamber_/, off: [0, 0, 0] }
  ];
  function extraOffset(name) {
    if (/^Mesh_Tray_(\d)/.test(name)) return [0, (+name.split('_').pop() - 1) * 0.13, 0];
    if (/^(HX_Tube_Bank|HX_Outlet|HX_Intake)/.test(name)) return [0, 0.45, 0];
    if (/^Heater_Brick_Masonry/.test(name)) return [0, 1.15, 0];
    if (/^Heater_Arched_Roof/.test(name)) return [0, 1.75, 0];
    if (/^Chimney/.test(name)) return [0, 1.9, 0];
    if (/^(Front_Plaster|Front_Brick|Front_Angle|Front_Ash|Front_Tube)/.test(name)) return [0, 0, 0.8];
    if (/^(Heater_Back_Panel|Heater_Angle_Iron_Frame|Heater_Primary_Air_Port|Hopper_)/.test(name)) return [0, 0, -0.85];
    if (/^Heater_Steel_Parts/.test(name)) return [0.6, 0, 0];
    if (/^Chamber_Fan/.test(name)) return [0, 0.22, 0];
    if (/^Exhaust_/.test(name)) return [0.3, 0, 0];
    if (/^(Front_Panel|Button_|Emergency|Main_Isolator_Handle|Touchscreen_)/.test(name)) return [0, 0, 0.5];
    if (/^(Compartment_Left_Side_Panel|Side_Panel)/.test(name)) return [-0.45, 0, 0];
    if (/^Chamber_Back_Wall/.test(name)) return [0, 0, -0.5];
    return [0, 0, 0];
  }
  // ---- friendly part names (from the simulation's groups.js) ----
  var NICE = { DevKit: 'DevKit', LoadCell: 'load cell', DeepCycle: 'deep-cycle', '13V8': '13.8 V', '12V': '12 V', '5V': '5 V', '6V': '6 V', I2C: 'I²C', '20x4': '20×4', '4ch': '4-ch', Amp: 'amp' };
  var RENAME = {
    Battery_12V_DeepCycle: 'LiFePO4 battery bank', AC_DC_Supply_Charger_13V8_20A: 'LiFePO4 charger',
    PROPOSED_INA219_Battery_Monitor: 'Battery monitor', MAX6675_Thermocouple_Amp: 'Thermocouple interface',
    AC_RCBO_2P_32A_30mA: 'RCBO safety breaker', AC_Power_Inlet_IP44_32A: 'Power inlet (30 A)', PROPOSED_AC_Mains_Detector: 'Grid-presence detector',
    PROPOSED_External_Antenna: '4G / SMS antenna', PROPOSED_Blower_PWM_Driver: 'Blower driver',
    Touchscreen_7in_Pi_Touch_Display_2: '7-inch touchscreen', Battery_BMS_Charge_Controller: 'Battery management'
  };
  var SIMPLE = [
    [/^Mesh_Tray_/, 'Mesh drying tray'], [/^Finned_Tubular_Heater/, 'Electric heating coil'], [/^Chamber_Fan/, 'Circulation fan'],
    [/^Chamber_Glass_Roof/, 'Glass roof'], [/^Door_Leaf/, 'Glass door'], [/^Load_Cell/, 'Load cell (weighs the fish)'],
    [/^SHT31/, 'Humidity sensor'], [/^Ktype/, 'Temperature sensor'], [/^Raspberry_Pi/, 'Raspberry Pi controller'],
    [/^Emergency_Stop/, 'Emergency stop'], [/^Chimney/, 'Chimney'], [/^HX_Tube_Bank/, 'Heat-exchanger tubes'],
    [/^Hopper_/, 'Fuel hopper'], [/^Heater_Inclined_Grate/, 'Fire grate'], [/^Heater_Brick_Masonry/, 'Firebrick stove body'],
    [/^Heater_Arched_Roof/, 'Stove roof'], [/^Solar_Unit_Root/, 'Solar panel'], [/^Suction_Fan/, 'Hot-air suction fan'],
    [/^Exhaust_/, 'Exhaust vent'], [/^Drying_Rack_Frame/, 'Drying rack']
  ];
  function partName(n) {
    for (var i = 0; i < SIMPLE.length; i++) if (SIMPLE[i][0].test(n)) return SIMPLE[i][1];
    if (RENAME[n]) return RENAME[n];
    var s = n.replace(/^PROPOSED_/, '').replace(/_\d+$/, function (m) { return ' ' + m.slice(1); })
      .split('_').map(function (w) { return NICE[w] || w; }).join(' ');
    return s.replace(/\bto\b/gi, '→').replace(/\s+/g, ' ').trim();
  }
  function groupOf(n) { for (var i = 0; i < GROUPS.length; i++) if (GROUPS[i].re.test(n)) return GROUPS[i]; return null; }

  // ---- renderer / scene ----
  var renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (e) { fail('Your browser cannot show 3D. Try Chrome or Safari.'); return; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.9;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(0x000000, 0);
  stage.appendChild(renderer.domElement);
  var canvas = renderer.domElement;

  var scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new V.RoomEnvironment(), 0.04).texture;
  scene.add(new THREE.HemisphereLight('#ffffff', '#9fb8e6', 0.8));
  var sun = new THREE.DirectionalLight('#ffffff', 1.7);
  sun.position.set(3, 7, 5); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  var sc = sun.shadow.camera; sc.left = -5; sc.right = 5; sc.top = 5; sc.bottom = -5; sc.near = 1; sc.far = 20; sun.shadow.bias = -0.0005;
  scene.add(sun);
  var floor = new THREE.Mesh(new THREE.CircleGeometry(6, 64), new THREE.ShadowMaterial({ color: 0x061a52, opacity: 0.18 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

  var camera = new THREE.PerspectiveCamera(36, 1, 0.05, 100);
  var controls = new V.OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.dampingFactor = 0.08;
  controls.enablePan = false; controls.minDistance = 2; controls.maxDistance = 16;
  controls.maxPolarAngle = Math.PI * 0.49;
  controls.autoRotate = true; controls.autoRotateSpeed = 0.6;
  var TARGET = new THREE.Vector3(0.45, 0.95, 0.15);
  var DIR = new THREE.Vector3(4.9, 3.4, 6.9).normalize();
  controls.target.copy(TARGET);

  var model = null, base = [], amt = 0, target = 0, hovered = null, hiMats = new Map();
  var R_ASM = 2.1, R_EXP = 3.6; // framing radii (assembled / exploded), refined after load
  var userDist = null;

  function fit(k) {
    var w = stage.clientWidth || 1, h = stage.clientHeight || 1, aspect = w / h;
    var R = R_ASM + (R_EXP - R_ASM) * k;
    var vf = THREE.MathUtils.degToRad(camera.fov) / 2;
    var hf = Math.atan(Math.tan(vf) * aspect);
    return R / Math.sin(Math.min(vf, hf)) * (aspect < 1 ? 1.08 : 0.92);
  }
  function resize() {
    var w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  resize();
  camera.position.copy(TARGET).addScaledVector(DIR, fit(0));
  if (window.ResizeObserver) new ResizeObserver(resize).observe(stage); else window.addEventListener('resize', resize);

  // ---- load model ----
  var loader = new V.GLTFLoader();
  loader.load(box.getAttribute('data-model'), function (gltf) {
    model = gltf.scene;
    model.traverse(function (o) {
      if (!o.isMesh) return;
      o.castShadow = true; o.receiveShadow = true;
      var m = o.material;
      if (m.name === 'Firebrick_Masonry') { o.material = m.clone(); o.material.color.set('#a5522f'); o.material.roughness = 0.9; }
      if (m.name === 'Ground_White') o.visible = false;
      if (m.name === 'Glass_LowIron') { o.material = m.clone(); o.material.opacity = 0.1; o.material.envMapIntensity = 0.3; o.castShadow = false; }
    });
    model.children.forEach(function (o) {
      if (/^(Ground|Aim_Target)$/.test(o.name)) { o.visible = false; return; }
      var g = groupOf(o.name), ex = extraOffset(o.name);
      var off = g ? [g.off[0] + ex[0], g.off[1] + ex[1], g.off[2] + ex[2]] : ex;
      base.push({ o: o, p: o.position.clone(), off: new THREE.Vector3(off[0], off[1], off[2]) });
    });
    scene.add(model);
    // framing radii from the real model
    model.updateMatrixWorld(true);
    var s = new THREE.Sphere(); visBox().getBoundingSphere(s);
    R_ASM = s.radius * 1.08; TARGET.copy(s.center);
    pose(1); model.updateMatrixWorld(true);
    var s2 = new THREE.Sphere(); visBox().getBoundingSphere(s2);
    R_EXP = s2.radius * 0.98; TARGET.lerp(s2.center, 0.35); pose(0); model.updateMatrixWorld(true);
    controls.target.copy(TARGET);
    camera.position.copy(TARGET).addScaledVector(DIR, fit(0));
    loadEl.classList.add('done');
    box.classList.add('ready');
  }, function (e) {
    if (e.total) loadEl.querySelector('b').textContent = Math.round(e.loaded / e.total * 100) + '%';
  }, function () { fail('Could not load the 3D model.'); });

  // bounding box of the visible machine only (the hidden ground plane is much larger)
  function visBox() {
    var bb = new THREE.Box3(), tmp = new THREE.Box3();
    base.forEach(function (b) {
      if (!b.o.visible) return;
      b.o.traverse(function (m) {
        if (!m.isMesh || !m.visible || (m.material && m.material.name === 'Ground_White')) return;
        if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
        tmp.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld); bb.union(tmp);
      });
    });
    return bb;
  }
  function pose(k) {
    var e = k * k * (3 - 2 * k);
    for (var i = 0; i < base.length; i++) { var b = base[i]; b.o.position.copy(b.p).addScaledVector(b.off, e); }
  }

  // ---- controls UI ----
  function setTarget(v, fromSlider) {
    target = Math.max(0, Math.min(1, v));
    if (!fromSlider) slider.value = Math.round(target * 100);
    pct.textContent = Math.round(target * 100) + '%';
    slider.style.setProperty('--p', Math.round(target * 100) + '%');
    bAsm.classList.toggle('on', target === 0); bExp.classList.toggle('on', target === 1);
    bAsm.setAttribute('aria-pressed', target === 0); bExp.setAttribute('aria-pressed', target === 1);
    userDist = null; stop();
  }
  slider.addEventListener('input', function () { setTarget(slider.value / 100, true); });
  bAsm.addEventListener('click', function () { setTarget(0); });
  bExp.addEventListener('click', function () { setTarget(1); });
  setTarget(0);

  // ---- pick + label ----
  var ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function pick(ev) {
    if (!model) return null;
    var r = canvas.getBoundingClientRect();
    ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    var hits = ray.intersectObject(model, true);
    for (var i = 0; i < hits.length; i++) {
      var o = hits[i].object; if (!o.visible) continue;
      if (o.material && o.material.name === 'Glass_LowIron' && i + 1 < hits.length) continue;
      while (o.parent && o.parent !== model) o = o.parent;
      return o;
    }
    return null;
  }
  function highlight(top) {
    if (hovered === top) return;
    if (hovered) hovered.traverse(function (m) { var h = hiMats.get(m); if (h) m.material = h.orig; });
    hovered = top;
    if (top) top.traverse(function (m) {
      if (!m.isMesh) return;
      if (!hiMats.has(m)) { var hi = m.material.clone(); hi.emissive = new THREE.Color('#1877f2'); hi.emissiveIntensity = 0.55; hiMats.set(m, { orig: m.material, hi: hi }); }
      m.material = hiMats.get(m).hi;
    });
  }
  var tipTimer = null;
  function showTip(top, ev, sticky) {
    if (!top) { tip.classList.remove('on'); canvas.style.cursor = ''; return; }
    var g = groupOf(top.name);
    tip.innerHTML = '<b>' + partName(top.name) + '</b>' + (g ? '<span>' + g.label + '</span>' : '');
    var r = stage.getBoundingClientRect();
    var x = ev.clientX - r.left, y = ev.clientY - r.top;
    tip.style.left = Math.max(70, Math.min(r.width - 70, x)) + 'px';
    tip.style.top = Math.max(60, y) + 'px';
    tip.classList.add('on'); canvas.style.cursor = 'pointer';
    clearTimeout(tipTimer);
    if (sticky) tipTimer = setTimeout(function () { tip.classList.remove('on'); highlight(null); }, 3500);
  }
  canvas.addEventListener('pointermove', function (ev) {
    if (ev.pointerType !== 'mouse' || ev.buttons) return;
    var top = pick(ev); highlight(top); showTip(top, ev, false);
  });
  canvas.addEventListener('pointerleave', function (ev) { if (ev.pointerType !== 'mouse') return; highlight(null); tip.classList.remove('on'); });
  var down = null;
  canvas.addEventListener('pointerdown', function (ev) { down = [ev.clientX, ev.clientY]; stop(); });
  canvas.addEventListener('pointerup', function (ev) {
    if (!down || Math.hypot(ev.clientX - down[0], ev.clientY - down[1]) > 6) return;
    var top = pick(ev); highlight(top); showTip(top, ev, ev.pointerType !== 'mouse');
  });
  function stop() { controls.autoRotate = false; clearTimeout(stop.t); stop.t = setTimeout(function () { controls.autoRotate = true; }, 8000); }
  controls.addEventListener('start', stop);
  controls.addEventListener('end', function () { userDist = camera.position.distanceTo(controls.target); });

  // ---- loop (only while on screen) ----
  var visible = true, last = performance.now();
  if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { visible = es[0].isIntersecting; if (visible) { last = performance.now(); requestAnimationFrame(loop); } }, { threshold: 0.01 }).observe(box);
  function loop(now) {
    if (!visible) return;
    var dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (model) {
      amt += (target - amt) * (1 - Math.exp(-dt * 3.2));
      if (Math.abs(target - amt) < 0.0005) amt = target;
      pose(amt);
      // ease camera distance so the whole machine stays in view while it explodes
      if (userDist === null) {
        var want = fit(amt), off = camera.position.clone().sub(controls.target), d = off.length();
        camera.position.copy(controls.target).addScaledVector(off.normalize(), d + (want - d) * (1 - Math.exp(-dt * 4)));
      }
    }
    controls.update();
    renderer.render(scene, camera);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
  window.__agapViewer = { setTarget: setTarget, get amt() { return amt; } };
})();
