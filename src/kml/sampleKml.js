/**
 * Built-in planet-aware sample KML tours for Earth, Moon, and Mars so users can
 * immediately test standard KML, Timeline (`<TimeSpan>`, `<gx:Track>`), `<gx:Tour>`
 * `<gx:Playlist>` (`FlyTo`, `Wait`, `AnimatedUpdate`), 3D extruded polygons, and
 * animated 3D COLLADA 1.4.1 (`.dae`) `<Model>` rendering across all synced screens.
 */

// ---- Compact Real COLLADA 1.4.1 (.dae) XML Mesh & Keyframe Animation Generators ----

function buildBoxGeometryXml(id, sx, sy, sz, cx = 0, cy = 0, cz = 0) {
  const hx = sx / 2;
  const hy = sy / 2;
  const hz = sz / 2;
  const x0 = +(cx - hx).toFixed(3);
  const x1 = +(cx + hx).toFixed(3);
  const y0 = +(cy - hy).toFixed(3);
  const y1 = +(cy + hy).toFixed(3);
  const z0 = +(cz - hz).toFixed(3);
  const z1 = +(cz + hz).toFixed(3);
  const verts = [
    x0, y0, z0,  x1, y0, z0,  x1, y1, z0,  x0, y1, z0,
    x0, y0, z1,  x1, y0, z1,  x1, y1, z1,  x0, y1, z1,
  ].join(' ');
  // 12 triangles (CCW outward) for a solid closed 3D box
  const tris = [
    4, 5, 6,  4, 6, 7, // +Z top
    0, 2, 1,  0, 3, 2, // -Z bottom
    0, 1, 5,  0, 5, 4, // -Y front
    2, 3, 7,  2, 7, 6, // +Y back
    1, 2, 6,  1, 6, 5, // +X right
    3, 0, 4,  3, 4, 7, // -X left
  ].join(' ');
  return `    <geometry id="${id}">
      <mesh>
        <source id="${id}-pos">
          <float_array id="${id}-pos-arr" count="24">${verts}</float_array>
          <technique_common><accessor source="#${id}-pos-arr" count="8" stride="3"><param name="X" type="float"/><param name="Y" type="float"/><param name="Z" type="float"/></accessor></technique_common>
        </source>
        <vertices id="${id}-verts"><input semantic="POSITION" source="#${id}-pos"/></vertices>
        <triangles material="mat" count="12">
          <input semantic="VERTEX" source="#${id}-verts" offset="0"/>
          <p>${tris}</p>
        </triangles>
      </mesh>
    </geometry>`;
}

function buildPyramidGeometryXml(id, baseR, height, zBase = 0) {
  const r = +baseR.toFixed(3);
  const zb = +zBase.toFixed(3);
  const zt = +(zBase + height).toFixed(3);
  const verts = [
    -r, -r, zb,   r, -r, zb,   r, r, zb,   -r, r, zb,   0, 0, zt,
  ].join(' ');
  const tris = [
    0, 2, 1,  0, 3, 2,
    0, 1, 4,  1, 2, 4,  2, 3, 4,  3, 0, 4,
  ].join(' ');
  return `    <geometry id="${id}">
      <mesh>
        <source id="${id}-pos">
          <float_array id="${id}-pos-arr" count="15">${verts}</float_array>
          <technique_common><accessor source="#${id}-pos-arr" count="5" stride="3"><param name="X" type="float"/><param name="Y" type="float"/><param name="Z" type="float"/></accessor></technique_common>
        </source>
        <vertices id="${id}-verts"><input semantic="POSITION" source="#${id}-pos"/></vertices>
        <triangles material="mat" count="6">
          <input semantic="VERTEX" source="#${id}-verts" offset="0"/>
          <p>${tris}</p>
        </triangles>
      </mesh>
    </geometry>`;
}

function buildEffectAndMaterialXml(id, rgba, emission = '0 0 0 1') {
  return {
    effect: `    <effect id="${id}-eff"><profile_COMMON><technique sid="common"><phong><diffuse><color>${rgba}</color></diffuse><emission><color>${emission}</color></emission></phong></technique></profile_COMMON></effect>`,
    material: `    <material id="${id}"><instance_effect url="#${id}-eff"/></material>`,
  };
}

function buildSpinAnimXml(id, targetNode, rotSid, periodSec = 4.0, dir = 1) {
  const half = +(periodSec / 2).toFixed(3);
  const end = +periodSec.toFixed(3);
  const midAng = 180 * dir;
  const endAng = 360 * dir;
  return `    <animation id="${id}">
      <source id="${id}-in"><float_array id="${id}-in-arr" count="3">0 ${half} ${end}</float_array><technique_common><accessor source="#${id}-in-arr" count="3" stride="1"><param name="TIME" type="float"/></accessor></technique_common></source>
      <source id="${id}-out"><float_array id="${id}-out-arr" count="3">0 ${midAng} ${endAng}</float_array><technique_common><accessor source="#${id}-out-arr" count="3" stride="1"><param name="ANGLE" type="float"/></accessor></technique_common></source>
      <sampler id="${id}-samp"><input semantic="INPUT" source="#${id}-in"/><input semantic="OUTPUT" source="#${id}-out"/></sampler>
      <channel source="#${id}-samp" target="${targetNode}/${rotSid}.ANGLE"/>
    </animation>`;
}

function buildBobAnimXml(id, targetNode, transSid, zLow, zHigh, periodSec = 3.0) {
  const half = +(periodSec / 2).toFixed(3);
  const end = +periodSec.toFixed(3);
  return `    <animation id="${id}">
      <source id="${id}-in"><float_array id="${id}-in-arr" count="3">0 ${half} ${end}</float_array><technique_common><accessor source="#${id}-in-arr" count="3" stride="1"><param name="TIME" type="float"/></accessor></technique_common></source>
      <source id="${id}-out"><float_array id="${id}-out-arr" count="3">${zLow} ${zHigh} ${zLow}</float_array><technique_common><accessor source="#${id}-out-arr" count="3" stride="1"><param name="Z" type="float"/></accessor></technique_common></source>
      <sampler id="${id}-samp"><input semantic="INPUT" source="#${id}-in"/><input semantic="OUTPUT" source="#${id}-out"/></sampler>
      <channel source="#${id}-samp" target="${targetNode}/${transSid}.Z"/>
    </animation>`;
}

function assembleColladaDae({ geometries, mats, nodesXml, animationsXml = '' }) {
  const built = mats.map(([id, rgba, em]) => buildEffectAndMaterialXml(id, rgba, em));
  return `<?xml version="1.0" encoding="utf-8"?>
<COLLADA xmlns="http://www.collada.org/2005/11/COLLADASchema" version="1.4.1">
  <asset><unit name="meter" meter="1"/><up_axis>Z_UP</up_axis></asset>
  <library_effects>
${built.map((b) => b.effect).join('\n')}
  </library_effects>
  <library_materials>
${built.map((b) => b.material).join('\n')}
  </library_materials>
  <library_geometries>
${geometries.join('\n')}
  </library_geometries>
  <library_visual_scenes>
    <visual_scene id="Scene">
${nodesXml}
    </visual_scene>
  </library_visual_scenes>
  ${animationsXml ? `<library_animations>\n${animationsXml}\n  </library_animations>` : ''}
  <scene><instance_visual_scene url="#Scene"/></scene>
</COLLADA>`;
}

// 1. Animated 3D COLLADA Observatory & Rotating Radar Array Tower (Z_UP, ~160m tall at scale 1)
const ANIMATED_RADAR_TOWER_DAE = assembleColladaDae({
  geometries: [
    buildBoxGeometryXml('g-plinth', 64, 64, 14, 0, 0, 7),
    buildBoxGeometryXml('g-core', 28, 28, 108, 0, 0, 68),
    buildBoxGeometryXml('g-deck', 48, 48, 12, 0, 0, 124),
    buildBoxGeometryXml('g-mast', 7, 7, 26, 0, 0, 142),
    buildBoxGeometryXml('g-radar-bar', 68, 7, 14, 0, 0, 0),
    buildBoxGeometryXml('g-radar-wing', 12, 22, 18, 30, 0, 0),
    buildBoxGeometryXml('g-radar-wing2', 12, 22, 18, -30, 0, 0),
    buildPyramidGeometryXml('g-spire', 9, 24, 152),
  ],
  mats: [
    ['m-base', '0.20 0.25 0.34 1', '0.02 0.04 0.08 1'],
    ['m-glass', '0.22 0.56 0.96 0.94', '0.05 0.14 0.28 1'],
    ['m-deck', '0.88 0.92 0.98 1', '0.04 0.06 0.10 1'],
    ['m-radar', '0.98 0.72 0.16 1', '0.26 0.16 0.02 1'],
    ['m-beacon', '0.18 0.95 0.78 1', '0.16 0.62 0.52 1'],
  ],
  nodesXml: `      <node id="TowerRoot">
        <instance_geometry url="#g-plinth"><bind_material><technique_common><instance_material symbol="mat" target="#m-base"/></technique_common></bind_material></instance_geometry>
        <instance_geometry url="#g-core"><bind_material><technique_common><instance_material symbol="mat" target="#m-glass"/></technique_common></bind_material></instance_geometry>
        <instance_geometry url="#g-deck"><bind_material><technique_common><instance_material symbol="mat" target="#m-deck"/></technique_common></bind_material></instance_geometry>
        <instance_geometry url="#g-mast"><bind_material><technique_common><instance_material symbol="mat" target="#m-base"/></technique_common></bind_material></instance_geometry>
        <instance_geometry url="#g-spire"><bind_material><technique_common><instance_material symbol="mat" target="#m-beacon"/></technique_common></bind_material></instance_geometry>
        <node id="RadarArray">
          <translate sid="pos">0 0 146</translate>
          <rotate sid="spinZ">0 0 1 0</rotate>
          <instance_geometry url="#g-radar-bar"><bind_material><technique_common><instance_material symbol="mat" target="#m-radar"/></technique_common></bind_material></instance_geometry>
          <instance_geometry url="#g-radar-wing"><bind_material><technique_common><instance_material symbol="mat" target="#m-deck"/></technique_common></bind_material></instance_geometry>
          <instance_geometry url="#g-radar-wing2"><bind_material><technique_common><instance_material symbol="mat" target="#m-deck"/></technique_common></bind_material></instance_geometry>
        </node>
      </node>`,
  animationsXml: buildSpinAnimXml('anim-radar-spin', 'RadarArray', 'spinZ', 4.5, 1),
});

// 2. Animated 3D COLLADA Quad-Rotor Reconnaissance Drone (4 spinning rotors + gentle hover bob!)
const ANIMATED_DRONE_DAE = assembleColladaDae({
  geometries: [
    buildBoxGeometryXml('g-body', 16, 24, 7, 0, 0, 0),
    buildBoxGeometryXml('g-visor', 12, 6, 4.5, 0, 11, 0.5),
    buildBoxGeometryXml('g-arm-a', 46, 3.5, 2.5, 0, 0, 1),
    buildBoxGeometryXml('g-arm-b', 3.5, 46, 2.5, 0, 0, 1),
    buildBoxGeometryXml('g-blade', 20, 2.6, 0.8, 0, 0, 0),
    buildBoxGeometryXml('g-blade2', 2.6, 20, 0.8, 0, 0, 0),
  ],
  mats: [
    ['m-hull', '0.16 0.20 0.28 1', '0.02 0.03 0.05 1'],
    ['m-visor', '0.22 0.88 1.00 1', '0.18 0.52 0.72 1'],
    ['m-arm', '0.94 0.36 0.24 1', '0.18 0.05 0.03 1'],
    ['m-rotor', '0.95 0.97 1.00 0.92', '0.16 0.22 0.30 1'],
  ],
  nodesXml: `      <node id="DroneHover">
        <translate sid="bob">0 0 0</translate>
        <instance_geometry url="#g-body"><bind_material><technique_common><instance_material symbol="mat" target="#m-hull"/></technique_common></bind_material></instance_geometry>
        <instance_geometry url="#g-visor"><bind_material><technique_common><instance_material symbol="mat" target="#m-visor"/></technique_common></bind_material></instance_geometry>
        <node id="Arms"><rotate sid="r">0 0 1 45</rotate>
          <instance_geometry url="#g-arm-a"><bind_material><technique_common><instance_material symbol="mat" target="#m-arm"/></technique_common></bind_material></instance_geometry>
          <instance_geometry url="#g-arm-b"><bind_material><technique_common><instance_material symbol="mat" target="#m-arm"/></technique_common></bind_material></instance_geometry>
        </node>
        <node id="RotorFL"><translate>16 16 4</translate><rotate sid="spin">0 0 1 0</rotate><instance_geometry url="#g-blade"><bind_material><technique_common><instance_material symbol="mat" target="#m-rotor"/></technique_common></bind_material></instance_geometry><instance_geometry url="#g-blade2"><bind_material><technique_common><instance_material symbol="mat" target="#m-rotor"/></technique_common></bind_material></instance_geometry></node>
        <node id="RotorFR"><translate>-16 16 4</translate><rotate sid="spin">0 0 1 0</rotate><instance_geometry url="#g-blade"><bind_material><technique_common><instance_material symbol="mat" target="#m-rotor"/></technique_common></bind_material></instance_geometry><instance_geometry url="#g-blade2"><bind_material><technique_common><instance_material symbol="mat" target="#m-rotor"/></technique_common></bind_material></instance_geometry></node>
        <node id="RotorBL"><translate>16 -16 4</translate><rotate sid="spin">0 0 1 0</rotate><instance_geometry url="#g-blade"><bind_material><technique_common><instance_material symbol="mat" target="#m-rotor"/></technique_common></bind_material></instance_geometry><instance_geometry url="#g-blade2"><bind_material><technique_common><instance_material symbol="mat" target="#m-rotor"/></technique_common></bind_material></instance_geometry></node>
        <node id="RotorBR"><translate>-16 -16 4</translate><rotate sid="spin">0 0 1 0</rotate><instance_geometry url="#g-blade"><bind_material><technique_common><instance_material symbol="mat" target="#m-rotor"/></technique_common></bind_material></instance_geometry><instance_geometry url="#g-blade2"><bind_material><technique_common><instance_material symbol="mat" target="#m-rotor"/></technique_common></bind_material></instance_geometry></node>
      </node>`,
  animationsXml: [
    buildBobAnimXml('anim-drone-bob', 'DroneHover', 'bob', -4, 6, 2.4),
    buildSpinAnimXml('anim-r1', 'RotorFL', 'spin', 0.45, 1),
    buildSpinAnimXml('anim-r2', 'RotorFR', 'spin', 0.45, -1),
    buildSpinAnimXml('anim-r3', 'RotorBL', 'spin', 0.45, -1),
    buildSpinAnimXml('anim-r4', 'RotorBR', 'spin', 0.45, 1),
  ].join('\n'),
});

export const SAMPLE_KMLS = [
  // ---------- EARTH SAMPLES ----------
  {
    id: 'sample-collada-3d',
    planet: 'earth',
    icon: 'view_in_ar',
    shortLabel: '3D COLLADA',
    menuLabel: 'Sample: Animated 3D COLLADA Models',
    title: 'Animated 3D COLLADA Tower & Drone (Tokyo)',
    fileName: 'tokyo-animated-collada-3d.kml',
    assets: {
      'models/radar-tower.dae': ANIMATED_RADAR_TOWER_DAE,
      'models/recon-drone.dae': ANIMATED_DRONE_DAE,
    },
    kml: `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2" xmlns:gx="http://www.google.com/kml/ext/2.2">
<Document>
  <name>Animated 3D COLLADA Models (Tokyo)</name>
  <LookAt>
    <longitude>139.7528</longitude>
    <latitude>35.6852</latitude>
    <range>1150</range>
    <tilt>65</tilt>
    <heading>28</heading>
  </LookAt>
  <Style id="padExtrude">
    <LineStyle><color>fffa9e38</color><width>2.5</width></LineStyle>
    <PolyStyle><color>b8a04208</color></PolyStyle>
  </Style>
  <Placemark id="pm-pad">
    <name>3D Extruded Landing Pad</name>
    <description>KML Polygon rendered with 3D extrusion (extrude=1) at 28m relativeToGround altitude.</description>
    <styleUrl>#padExtrude</styleUrl>
    <Polygon>
      <extrude>1</extrude>
      <altitudeMode>relativeToGround</altitudeMode>
      <outerBoundaryIs><LinearRing><coordinates>
        139.7518,35.6845,28 139.7538,35.6845,28 139.7538,35.6859,28 139.7518,35.6859,28 139.7518,35.6845,28
      </coordinates></LinearRing></outerBoundaryIs>
    </Polygon>
  </Placemark>
  <Placemark id="pm-tower">
    <name>Animated 3D Radar Tower (.dae)</name>
    <description>Real COLLADA 1.4.1 Model with live library_animations spinning 360° radar array rendered in WebGL across all synced screens.</description>
    <LookAt><longitude>139.7528</longitude><latitude>35.6852</latitude><range>850</range><tilt>66</tilt><heading>32</heading></LookAt>
    <Model id="model-tower">
      <altitudeMode>relativeToGround</altitudeMode>
      <Location><longitude>139.7528</longitude><latitude>35.6852</latitude><altitude>0</altitude></Location>
      <Orientation><heading>20</heading><tilt>0</tilt><roll>0</roll></Orientation>
      <Scale><x>1.4</x><y>1.4</y><z>1.4</z></Scale>
      <Link><href>models/radar-tower.dae</href></Link>
    </Model>
  </Placemark>
  <Placemark id="pm-drone">
    <name>Animated 3D Recon Drone (.dae)</name>
    <description>COLLADA 1.4.1 quad-rotor drone with 4 counter-rotating rotor animations, hover bobbing, and gx:AnimatedUpdate flight control.</description>
    <LookAt><longitude>139.7544</longitude><latitude>35.6859</latitude><range>720</range><tilt>64</tilt><heading>-35</heading></LookAt>
    <Model id="model-drone">
      <altitudeMode>relativeToGround</altitudeMode>
      <Location id="drone-loc"><longitude>139.7544</longitude><latitude>35.6859</latitude><altitude>180</altitude></Location>
      <Orientation id="drone-ori"><heading>220</heading><tilt>6</tilt><roll>0</roll></Orientation>
      <Scale id="drone-scale"><x>2.4</x><y>2.4</y><z>2.4</z></Scale>
      <Link><href>models/recon-drone.dae</href></Link>
    </Model>
  </Placemark>
  <gx:Tour id="tour-3d-inspect">
    <name>3D Tower &amp; Drone Inspection Tour</name>
    <gx:Playlist>
      <gx:FlyTo>
        <gx:duration>2.4</gx:duration>
        <gx:flyToMode>bounce</gx:flyToMode>
        <LookAt><longitude>139.7528</longitude><latitude>35.6852</latitude><range>980</range><tilt>65</tilt><heading>25</heading></LookAt>
      </gx:FlyTo>
      <gx:AnimatedUpdate>
        <gx:duration>0</gx:duration>
        <Update>
          <Change>
            <Placemark targetId="pm-tower"><gx:balloonVisibility>1</gx:balloonVisibility></Placemark>
          </Change>
        </Update>
      </gx:AnimatedUpdate>
      <gx:AnimatedUpdate>
        <gx:duration>4.5</gx:duration>
        <Update>
          <Change>
            <Location targetId="drone-loc"><longitude>139.7510</longitude><latitude>35.6861</latitude><altitude>215</altitude></Location>
            <Orientation targetId="drone-ori"><heading>115</heading><tilt>10</tilt><roll>-12</roll></Orientation>
          </Change>
        </Update>
      </gx:AnimatedUpdate>
      <gx:FlyTo>
        <gx:duration>4.5</gx:duration>
        <gx:flyToMode>smooth</gx:flyToMode>
        <LookAt><longitude>139.7528</longitude><latitude>35.6852</latitude><range>860</range><tilt>68</tilt><heading>150</heading></LookAt>
      </gx:FlyTo>
      <gx:AnimatedUpdate>
        <gx:duration>0</gx:duration>
        <Update>
          <Change>
            <Placemark targetId="pm-drone"><gx:balloonVisibility>1</gx:balloonVisibility></Placemark>
          </Change>
        </Update>
      </gx:AnimatedUpdate>
      <gx:AnimatedUpdate>
        <gx:duration>3.8</gx:duration>
        <Update>
          <Change>
            <Location targetId="drone-loc"><longitude>139.7544</longitude><latitude>35.6859</latitude><altitude>180</altitude></Location>
            <Orientation targetId="drone-ori"><heading>220</heading><tilt>6</tilt><roll>0</roll></Orientation>
          </Change>
        </Update>
      </gx:AnimatedUpdate>
      <gx:FlyTo>
        <gx:duration>3.8</gx:duration>
        <gx:flyToMode>smooth</gx:flyToMode>
        <LookAt><longitude>139.7528</longitude><latitude>35.6852</latitude><range>1050</range><tilt>64</tilt><heading>300</heading></LookAt>
      </gx:FlyTo>
      <gx:Wait><gx:duration>1.5</gx:duration></gx:Wait>
      <gx:AnimatedUpdate>
        <gx:duration>0</gx:duration>
        <Update>
          <Change>
            <Placemark targetId="pm-drone"><gx:balloonVisibility>0</gx:balloonVisibility></Placemark>
          </Change>
        </Update>
      </gx:AnimatedUpdate>
    </gx:Playlist>
  </gx:Tour>
</Document>
</kml>`,
  },
  {
    id: 'sample-timeline-track',
    planet: 'earth',
    icon: 'timeline',
    shortLabel: 'Timeline Track',
    menuLabel: 'Sample: Timeline & Animated 3D Track',
    title: 'La Palma Timeline & 3D Recon Track',
    fileName: 'la-palma-timeline-track.kml',
    assets: {
      'models/recon-drone.dae': ANIMATED_DRONE_DAE,
    },
    kml: `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2" xmlns:gx="http://www.google.com/kml/ext/2.2">
<Document>
  <name>La Palma Timeline &amp; 3D Track</name>
  <LookAt>
    <longitude>-17.882</longitude>
    <latitude>28.645</latitude>
    <range>16500</range>
    <tilt>60</tilt>
    <heading>22</heading>
  </LookAt>
  <Style id="trackStyle">
    <LineStyle><color>ff00e5ff</color><width>4</width></LineStyle>
  </Style>
  <Style id="phase1Poly">
    <LineStyle><color>ff3b6cff</color><width>2.5</width></LineStyle>
    <PolyStyle><color>77184cff</color></PolyStyle>
  </Style>
  <Style id="phase2Poly">
    <LineStyle><color>ff16a3ff</color><width>2.5</width></LineStyle>
    <PolyStyle><color>770078ff</color></PolyStyle>
  </Style>
  <Style id="phasePin">
    <IconStyle><color>ff38bdf8</color></IconStyle>
  </Style>
  <Placemark>
    <name>Phase 1: Ridge Vent Opening</name>
    <description>Initial Cumbre Vieja fissure phase (14:15–16:00 UTC) scheduled via KML TimeSpan.</description>
    <TimeSpan><begin>2021-09-19T14:15:00Z</begin><end>2021-09-19T16:00:00Z</end></TimeSpan>
    <styleUrl>#phase1Poly</styleUrl>
    <Polygon>
      <outerBoundaryIs><LinearRing><coordinates>
        -17.865,28.618,0 -17.879,28.619,0 -17.884,28.610,0 -17.867,28.609,0 -17.865,28.618,0
      </coordinates></LinearRing></outerBoundaryIs>
    </Polygon>
  </Placemark>
  <Placemark>
    <name>Phase 2: Coastal Lava Advance</name>
    <description>Expanded western lava delta corridor appearing at 15:05 UTC via KML TimeSpan.</description>
    <TimeSpan><begin>2021-09-19T15:05:00Z</begin><end>2021-09-19T16:00:00Z</end></TimeSpan>
    <styleUrl>#phase2Poly</styleUrl>
    <Polygon>
      <outerBoundaryIs><LinearRing><coordinates>
        -17.878,28.618,0 -17.904,28.616,0 -17.921,28.606,0 -17.916,28.596,0 -17.882,28.606,0 -17.878,28.618,0
      </coordinates></LinearRing></outerBoundaryIs>
    </Polygon>
  </Placemark>
  <Placemark>
    <name>Thermal Sensor Reading (14:40 UTC)</name>
    <description>Point-in-time KML TimeStamp beacon triggered during the mid-ridge pass.</description>
    <TimeStamp><when>2021-09-19T14:40:00Z</when></TimeStamp>
    <styleUrl>#phasePin</styleUrl>
    <Point><coordinates>-17.8725,28.6620,1680</coordinates></Point>
  </Placemark>
  <Placemark>
    <name>Recon Drone Live gx:Track</name>
    <description>Animated 3D COLLADA quad-rotor drone riding along a timestamped gx:Track from Roque de los Muchachos to the Atlantic lava delta.</description>
    <styleUrl>#trackStyle</styleUrl>
    <gx:Track>
      <altitudeMode>relativeToGround</altitudeMode>
      <when>2021-09-19T14:00:00Z</when>
      <when>2021-09-19T14:20:00Z</when>
      <when>2021-09-19T14:40:00Z</when>
      <when>2021-09-19T15:00:00Z</when>
      <when>2021-09-19T15:20:00Z</when>
      <when>2021-09-19T15:40:00Z</when>
      <when>2021-09-19T16:00:00Z</when>
      <gx:coord>-17.8851 28.7400 750</gx:coord>
      <gx:coord>-17.8790 28.7020 680</gx:coord>
      <gx:coord>-17.8725 28.6620 620</gx:coord>
      <gx:coord>-17.8685 28.6250 560</gx:coord>
      <gx:coord>-17.8830 28.6140 500</gx:coord>
      <gx:coord>-17.9030 28.6095 450</gx:coord>
      <gx:coord>-17.9195 28.6030 400</gx:coord>
      <Model>
        <Scale><x>16</x><y>16</y><z>16</z></Scale>
        <Link><href>models/recon-drone.dae</href></Link>
      </Model>
    </gx:Track>
  </Placemark>
</Document>
</kml>`,
  },
  {
    id: 'sample-la-palma',
    planet: 'earth',
    icon: 'volcano',
    shortLabel: 'La Palma KML',
    menuLabel: 'Sample: La Palma Volcano KML',
    title: 'La Palma Volcano & Canary Corridor',
    fileName: 'la-palma-volcano-tour.kml',
    kml: `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
<Document>
  <name>La Palma Tajogaite Eruption Zone</name>
  <LookAt>
    <longitude>-17.868</longitude>
    <latitude>28.613</latitude>
    <range>22000</range>
    <tilt>58</tilt>
    <heading>24</heading>
  </LookAt>
  <Style id="lavaPoly">
    <LineStyle><color>ff3b6cff</color><width>3</width></LineStyle>
    <PolyStyle><color>66184cff</color></PolyStyle>
  </Style>
  <Style id="pathStyle">
    <LineStyle><color>ff00d4ff</color><width>3.5</width></LineStyle>
  </Style>
  <Style id="pinHot">
    <IconStyle><color>ff3b6cff</color></IconStyle>
  </Style>
  <Style id="pinInfo">
    <IconStyle><color>fffa9e38</color></IconStyle>
  </Style>
  <Placemark>
    <name>Tajogaite Main Vent</name>
    <description>Primary 2021 Cumbre Vieja volcanic cone on La Palma (Canary Islands). Elevation ~1,120m.</description>
    <styleUrl>#pinHot</styleUrl>
    <LookAt><longitude>-17.8665</longitude><latitude>28.6130</latitude><range>6500</range><tilt>62</tilt><heading>32</heading></LookAt>
    <Point><coordinates>-17.8665,28.6130,1120</coordinates></Point>
  </Placemark>
  <Placemark>
    <name>Lava Flow Footprint (Approx.)</name>
    <description>Approximate western lava delta corridor descending from Cumbre Vieja ridge to the Atlantic coast.</description>
    <styleUrl>#lavaPoly</styleUrl>
    <Polygon>
      <outerBoundaryIs><LinearRing><coordinates>
        -17.866,28.615,0 -17.882,28.617,0 -17.905,28.615,0 -17.921,28.607,0
        -17.919,28.596,0 -17.896,28.601,0 -17.875,28.606,0 -17.863,28.610,0 -17.866,28.615,0
      </coordinates></LinearRing></outerBoundaryIs>
    </Polygon>
  </Placemark>
  <Placemark>
    <name>Roque de los Muchachos Observatory</name>
    <description>World-class astronomical observatory sitting atop the Caldera de Taburiente rim at 2,396m.</description>
    <styleUrl>#pinInfo</styleUrl>
    <LookAt><longitude>-17.8851</longitude><latitude>28.7606</latitude><range>9000</range><tilt>55</tilt><heading>-20</heading></LookAt>
    <Point><coordinates>-17.8851,28.7606,2396</coordinates></Point>
  </Placemark>
  <Placemark>
    <name>Cumbre Vieja Monitoring Track</name>
    <description>Geophysical observation flight path linking the observatory ridge to the lava delta.</description>
    <styleUrl>#pathStyle</styleUrl>
    <LineString>
      <coordinates>
        -17.8851,28.7606,2400 -17.8780,28.7100,1900 -17.8710,28.6550,1600 -17.8665,28.6130,1200 -17.9180,28.6030,100
      </coordinates>
    </LineString>
  </Placemark>
</Document>
</kml>`,
  },
  {
    id: 'sample-lg-hubs',
    planet: 'earth',
    icon: 'hub',
    shortLabel: 'LG Hubs Tour',
    menuLabel: 'Sample: Liquid Galaxy Hubs Tour',
    title: 'Liquid Galaxy Global Hubs Tour',
    fileName: 'liquid-galaxy-hubs.kml',
    autoPlayTour: true,
    kml: `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2" xmlns:gx="http://www.google.com/kml/ext/2.2">
<Document>
  <name>Liquid Galaxy Global Network</name>
  <LookAt>
    <longitude>0.62</longitude>
    <latitude>41.61</latitude>
    <range>4800000</range>
    <tilt>38</tilt>
    <heading>0</heading>
  </LookAt>
  <Style id="hubLine">
    <LineStyle><color>fffac7a8</color><width>3</width></LineStyle>
  </Style>
  <Style id="hubPin">
    <IconStyle><color>ff98f322</color></IconStyle>
  </Style>
  <Placemark id="hub-lleida">
    <name>Liquid Galaxy LAB — Lleida, Spain</name>
    <description>Headquarters of the Liquid Galaxy Project at the Scientific Park of Lleida, Spain.</description>
    <styleUrl>#hubPin</styleUrl>
    <LookAt><longitude>0.6200</longitude><latitude>41.6176</latitude><range>14000</range><tilt>58</tilt><heading>15</heading></LookAt>
    <Point><coordinates>0.6200,41.6176,180</coordinates></Point>
  </Placemark>
  <Placemark id="hub-vit-pune">
    <name>Liquid Galaxy LAB — VIT Pune, India</name>
    <description>Liquid Galaxy Lab hub at Vishwakarma Institute of Technology (VIT), Bibwewadi, Pune — opened by Yashraj Bharti.</description>
    <styleUrl>#hubPin</styleUrl>
    <LookAt><longitude>73.8683</longitude><latitude>18.4637</latitude><range>3500</range><tilt>60</tilt><heading>22</heading></LookAt>
    <Point><coordinates>73.8683,18.4637,600</coordinates></Point>
  </Placemark>
  <Placemark id="hub-googleplex">
    <name>Googleplex — Mountain View, CA</name>
    <description>Birthplace of the original Liquid Galaxy 20% project by Jason Holt in 2008.</description>
    <styleUrl>#hubPin</styleUrl>
    <LookAt><longitude>-122.0841</longitude><latitude>37.4220</latitude><range>8500</range><tilt>60</tilt><heading>30</heading></LookAt>
    <Point><coordinates>-122.0841,37.4220,25</coordinates></Point>
  </Placemark>
  <Placemark id="hub-nyc">
    <name>New York Visualization Hub</name>
    <description>Manhattan 3D urban visualization showcase point.</description>
    <styleUrl>#hubPin</styleUrl>
    <LookAt><longitude>-74.0060</longitude><latitude>40.7128</latitude><range>6500</range><tilt>65</tilt><heading>28</heading></LookAt>
    <Point><coordinates>-74.0060,40.7128,10</coordinates></Point>
  </Placemark>
  <Placemark id="hub-tokyo">
    <name>Tokyo Bay 3D Showcase</name>
    <description>High-density 3D building panoramic cockpit testbed.</description>
    <styleUrl>#hubPin</styleUrl>
    <LookAt><longitude>139.7528</longitude><latitude>35.6852</latitude><range>6500</range><tilt>64</tilt><heading>35</heading></LookAt>
    <Point><coordinates>139.7528,35.6852,20</coordinates></Point>
  </Placemark>
  <Placemark>
    <name>Global LG Corridor</name>
    <styleUrl>#hubLine</styleUrl>
    <LineString>
      <coordinates>-122.0841,37.4220,0 -74.0060,40.7128,0 0.6200,41.6176,0 73.8683,18.4637,0 139.7528,35.6852,0</coordinates>
    </LineString>
  </Placemark>
  <gx:Tour id="lg-hubs-playlist">
    <name>Liquid Galaxy Global Hubs Tour</name>
    <gx:Playlist>
      <gx:FlyTo>
        <gx:duration>3.2</gx:duration>
        <gx:flyToMode>bounce</gx:flyToMode>
        <LookAt><longitude>0.6200</longitude><latitude>41.6176</latitude><range>14000</range><tilt>58</tilt><heading>15</heading></LookAt>
      </gx:FlyTo>
      <gx:AnimatedUpdate>
        <gx:duration>0</gx:duration>
        <Update><Change><Placemark targetId="hub-lleida"><gx:balloonVisibility>1</gx:balloonVisibility></Placemark></Change></Update>
      </gx:AnimatedUpdate>
      <gx:Wait><gx:duration>2.4</gx:duration></gx:Wait>
      <gx:AnimatedUpdate>
        <gx:duration>0</gx:duration>
        <Update><Change><Placemark targetId="hub-lleida"><gx:balloonVisibility>0</gx:balloonVisibility></Placemark></Change></Update>
      </gx:AnimatedUpdate>
      <gx:FlyTo>
        <gx:duration>3.6</gx:duration>
        <gx:flyToMode>bounce</gx:flyToMode>
        <LookAt><longitude>73.8683</longitude><latitude>18.4637</latitude><range>3500</range><tilt>60</tilt><heading>22</heading></LookAt>
      </gx:FlyTo>
      <gx:AnimatedUpdate>
        <gx:duration>0</gx:duration>
        <Update><Change><Placemark targetId="hub-vit-pune"><gx:balloonVisibility>1</gx:balloonVisibility></Placemark></Change></Update>
      </gx:AnimatedUpdate>
      <gx:FlyTo>
        <gx:duration>2.8</gx:duration>
        <gx:flyToMode>smooth</gx:flyToMode>
        <LookAt><longitude>73.8683</longitude><latitude>18.4637</latitude><range>2800</range><tilt>64</tilt><heading>110</heading></LookAt>
      </gx:FlyTo>
      <gx:AnimatedUpdate>
        <gx:duration>0</gx:duration>
        <Update><Change><Placemark targetId="hub-vit-pune"><gx:balloonVisibility>0</gx:balloonVisibility></Placemark></Change></Update>
      </gx:AnimatedUpdate>
      <gx:FlyTo>
        <gx:duration>3.8</gx:duration>
        <gx:flyToMode>bounce</gx:flyToMode>
        <LookAt><longitude>139.7528</longitude><latitude>35.6852</latitude><range>6000</range><tilt>64</tilt><heading>35</heading></LookAt>
      </gx:FlyTo>
      <gx:AnimatedUpdate>
        <gx:duration>0</gx:duration>
        <Update><Change><Placemark targetId="hub-tokyo"><gx:balloonVisibility>1</gx:balloonVisibility></Placemark></Change></Update>
      </gx:AnimatedUpdate>
      <gx:Wait><gx:duration>2.4</gx:duration></gx:Wait>
      <gx:AnimatedUpdate>
        <gx:duration>0</gx:duration>
        <Update><Change><Placemark targetId="hub-tokyo"><gx:balloonVisibility>0</gx:balloonVisibility></Placemark></Change></Update>
      </gx:AnimatedUpdate>
      <gx:FlyTo>
        <gx:duration>3.8</gx:duration>
        <gx:flyToMode>bounce</gx:flyToMode>
        <LookAt><longitude>-74.0060</longitude><latitude>40.7128</latitude><range>6500</range><tilt>65</tilt><heading>28</heading></LookAt>
      </gx:FlyTo>
      <gx:AnimatedUpdate>
        <gx:duration>0</gx:duration>
        <Update><Change><Placemark targetId="hub-nyc"><gx:balloonVisibility>1</gx:balloonVisibility></Placemark></Change></Update>
      </gx:AnimatedUpdate>
      <gx:Wait><gx:duration>2.4</gx:duration></gx:Wait>
      <gx:AnimatedUpdate>
        <gx:duration>0</gx:duration>
        <Update><Change><Placemark targetId="hub-nyc"><gx:balloonVisibility>0</gx:balloonVisibility></Placemark></Change></Update>
      </gx:AnimatedUpdate>
      <gx:FlyTo>
        <gx:duration>3.6</gx:duration>
        <gx:flyToMode>bounce</gx:flyToMode>
        <LookAt><longitude>-122.0841</longitude><latitude>37.4220</latitude><range>8500</range><tilt>60</tilt><heading>30</heading></LookAt>
      </gx:FlyTo>
      <gx:AnimatedUpdate>
        <gx:duration>0</gx:duration>
        <Update><Change><Placemark targetId="hub-googleplex"><gx:balloonVisibility>1</gx:balloonVisibility></Placemark></Change></Update>
      </gx:AnimatedUpdate>
      <gx:Wait><gx:duration>2.6</gx:duration></gx:Wait>
    </gx:Playlist>
  </gx:Tour>
</Document>
</kml>`,
  },

  // ---------- MOON SAMPLES ----------
  {
    id: 'sample-moon-apollo',
    planet: 'moon',
    icon: 'flag',
    shortLabel: 'Apollo Sites KML',
    menuLabel: 'Sample: Apollo Landing Sites KML',
    title: 'Apollo & South Pole Lunar Missions',
    fileName: 'lunar-apollo-missions.kml',
    kml: `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
<Document>
  <name>Lunar Exploration Landing Sites</name>
  <LookAt>
    <longitude>20.0</longitude>
    <latitude>14.0</latitude>
    <range>2200000</range>
    <tilt>32</tilt>
    <heading>0</heading>
  </LookAt>
  <Style id="lunarPath">
    <LineStyle><color>fffac7a8</color><width>3</width></LineStyle>
  </Style>
  <Style id="lunarPin">
    <IconStyle><color>fffa9e38</color></IconStyle>
  </Style>
  <Placemark>
    <name>Apollo 11 — Tranquility Base</name>
    <description>First crewed lunar landing on July 20, 1969 in Mare Tranquillitatis.</description>
    <styleUrl>#lunarPin</styleUrl>
    <LookAt><longitude>23.473</longitude><latitude>0.674</latitude><range>450000</range><tilt>42</tilt><heading>12</heading></LookAt>
    <Point><coordinates>23.473,0.674,0</coordinates></Point>
  </Placemark>
  <Placemark>
    <name>Apollo 15 — Hadley–Apennine</name>
    <description>First Lunar Roving Vehicle expedition along Hadley Rille.</description>
    <styleUrl>#lunarPin</styleUrl>
    <LookAt><longitude>3.634</longitude><latitude>26.132</latitude><range>450000</range><tilt>44</tilt><heading>-10</heading></LookAt>
    <Point><coordinates>3.634,26.132,0</coordinates></Point>
  </Placemark>
  <Placemark>
    <name>Apollo 17 — Taurus–Littrow</name>
    <description>Final Apollo mission with 110.5 kg of lunar geological samples.</description>
    <styleUrl>#lunarPin</styleUrl>
    <LookAt><longitude>30.772</longitude><latitude>20.191</latitude><range>450000</range><tilt>44</tilt><heading>16</heading></LookAt>
    <Point><coordinates>30.772,20.191,0</coordinates></Point>
  </Placemark>
  <Placemark>
    <name>Chandrayaan-3 — Shiv Shakti Point</name>
    <description>ISRO Vikram lander &amp; Pragyan rover near the lunar South Pole.</description>
    <styleUrl>#lunarPin</styleUrl>
    <LookAt><longitude>32.319</longitude><latitude>-69.373</latitude><range>550000</range><tilt>40</tilt><heading>0</heading></LookAt>
    <Point><coordinates>32.319,-69.373,0</coordinates></Point>
  </Placemark>
  <Placemark>
    <name>Nearside Mission Corridor</name>
    <styleUrl>#lunarPath</styleUrl>
    <LineString>
      <coordinates>3.634,26.132,0 30.772,20.191,0 23.473,0.674,0 32.319,-69.373,0</coordinates>
    </LineString>
  </Placemark>
</Document>
</kml>`,
  },
  {
    id: 'sample-moon-basins',
    planet: 'moon',
    icon: 'adjust',
    shortLabel: 'Lunar Basins KML',
    menuLabel: 'Sample: Lunar Craters & Basins KML',
    title: 'Lunar Impact Craters & Basins',
    fileName: 'lunar-craters-basins.kml',
    kml: `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
<Document>
  <name>Major Lunar Craters &amp; Maria</name>
  <LookAt>
    <longitude>-20.08</longitude>
    <latitude>9.62</latitude>
    <range>2600000</range>
    <tilt>36</tilt>
    <heading>0</heading>
  </LookAt>
  <Style id="craterLine">
    <LineStyle><color>ff00d4ff</color><width>3</width></LineStyle>
  </Style>
  <Style id="craterPin">
    <IconStyle><color>ff98f322</color></IconStyle>
  </Style>
  <Placemark>
    <name>Copernicus Crater (93 km)</name>
    <description>Terraced impact crater in eastern Oceanus Procellarum.</description>
    <styleUrl>#craterPin</styleUrl>
    <LookAt><longitude>-20.08</longitude><latitude>9.62</latitude><range>500000</range><tilt>44</tilt><heading>18</heading></LookAt>
    <Point><coordinates>-20.08,9.62,0</coordinates></Point>
  </Placemark>
  <Placemark>
    <name>Tycho Crater (85 km)</name>
    <description>Young southern highlands ray crater spanning 1,500 km of bright ejecta.</description>
    <styleUrl>#craterPin</styleUrl>
    <LookAt><longitude>-11.36</longitude><latitude>-43.31</latitude><range>500000</range><tilt>46</tilt><heading>-15</heading></LookAt>
    <Point><coordinates>-11.36,-43.31,0</coordinates></Point>
  </Placemark>
  <Placemark>
    <name>Mare Orientale (930 km)</name>
    <description>Multi-ring bullseye impact basin on the Moon’s western limb.</description>
    <styleUrl>#craterPin</styleUrl>
    <LookAt><longitude>-92.8</longitude><latitude>-19.4</latitude><range>1200000</range><tilt>36</tilt><heading>-10</heading></LookAt>
    <Point><coordinates>-92.8,-19.4,0</coordinates></Point>
  </Placemark>
  <Placemark>
    <name>Western Highlands Traverse</name>
    <styleUrl>#craterLine</styleUrl>
    <LineString>
      <coordinates>-11.36,-43.31,0 -20.08,9.62,0 -47.4,23.7,0 -92.8,-19.4,0</coordinates>
    </LineString>
  </Placemark>
</Document>
</kml>`,
  },

  // ---------- MARS SAMPLES ----------
  {
    id: 'sample-mars-rovers',
    planet: 'mars',
    icon: 'rocket_launch',
    shortLabel: 'Mars Rovers KML',
    menuLabel: 'Sample: Mars Rovers & Landers KML',
    title: 'Mars Rovers & Landers Survey',
    fileName: 'mars-rovers-landers.kml',
    kml: `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
<Document>
  <name>Mars Surface Missions Network</name>
  <LookAt>
    <longitude>108.0</longitude>
    <latitude>6.0</latitude>
    <range>3800000</range>
    <tilt>36</tilt>
    <heading>0</heading>
  </LookAt>
  <Style id="roverLine">
    <LineStyle><color>ff98f322</color><width>3</width></LineStyle>
  </Style>
  <Style id="roverPin">
    <IconStyle><color>ff34d399</color></IconStyle>
  </Style>
  <Placemark>
    <name>Jezero Crater — Perseverance</name>
    <description>Mars 2020 rover &amp; Ingenuity helicopter exploring an ancient river delta.</description>
    <styleUrl>#roverPin</styleUrl>
    <LookAt><longitude>77.58</longitude><latitude>18.38</latitude><range>450000</range><tilt>44</tilt><heading>15</heading></LookAt>
    <Point><coordinates>77.58,18.38,0</coordinates></Point>
  </Placemark>
  <Placemark>
    <name>Gale Crater — Curiosity</name>
    <description>MSL Curiosity ascending the sedimentary layers of Mount Sharp.</description>
    <styleUrl>#roverPin</styleUrl>
    <LookAt><longitude>137.8</longitude><latitude>-5.4</latitude><range>480000</range><tilt>44</tilt><heading>-20</heading></LookAt>
    <Point><coordinates>137.8,-5.4,0</coordinates></Point>
  </Placemark>
  <Placemark>
    <name>Elysium Planitia — InSight</name>
    <description>NASA seismic lander that recorded over 1,300 marsquakes.</description>
    <styleUrl>#roverPin</styleUrl>
    <LookAt><longitude>135.62</longitude><latitude>4.5</latitude><range>600000</range><tilt>40</tilt><heading>0</heading></LookAt>
    <Point><coordinates>135.62,4.5,0</coordinates></Point>
  </Placemark>
  <Placemark>
    <name>Eastern Hemisphere Mission Arc</name>
    <styleUrl>#roverLine</styleUrl>
    <LineString>
      <coordinates>77.58,18.38,0 135.62,4.5,0 137.8,-5.4,0</coordinates>
    </LineString>
  </Placemark>
</Document>
</kml>`,
  },
  {
    id: 'sample-mars-valles',
    planet: 'mars',
    icon: 'volcano',
    shortLabel: 'Tharsis & Rift KML',
    menuLabel: 'Sample: Tharsis & Valles Marineris KML',
    title: 'Tharsis Volcanoes & Valles Marineris Rift',
    fileName: 'mars-tharsis-valles.kml',
    kml: `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
<Document>
  <name>Tharsis Rise &amp; Valles Marineris</name>
  <LookAt>
    <longitude>-95.0</longitude>
    <latitude>2.0</latitude>
    <range>4600000</range>
    <tilt>42</tilt>
    <heading>10</heading>
  </LookAt>
  <Style id="marsRift">
    <LineStyle><color>ff3b6cff</color><width>3.5</width></LineStyle>
  </Style>
  <Style id="marsVolc">
    <IconStyle><color>ff3b6cff</color></IconStyle>
  </Style>
  <Placemark>
    <name>Olympus Mons (21.9 km)</name>
    <description>Tallest planetary volcano in the Solar System on the western edge of Tharsis.</description>
    <styleUrl>#marsVolc</styleUrl>
    <LookAt><longitude>-133.8</longitude><latitude>18.65</latitude><range>850000</range><tilt>48</tilt><heading>24</heading></LookAt>
    <Point><coordinates>-133.8,18.65,21900</coordinates></Point>
  </Placemark>
  <Placemark>
    <name>Tharsis Montes</name>
    <description>Chain of three giant shield volcanoes: Ascraeus, Pavonis, and Arsia Mons.</description>
    <styleUrl>#marsVolc</styleUrl>
    <LookAt><longitude>-112.9</longitude><latitude>0.8</latitude><range>1100000</range><tilt>42</tilt><heading>22</heading></LookAt>
    <Point><coordinates>-112.9,0.8,18200</coordinates></Point>
  </Placemark>
  <Placemark>
    <name>Valles Marineris Rift Axis</name>
    <description>4,000 km equatorial canyon system plunging up to 7 km deep.</description>
    <styleUrl>#marsRift</styleUrl>
    <LineString>
      <coordinates>-92.0,-7.5,0 -78.0,-10.5,0 -59.2,-13.9,0 -44.0,-14.2,0 -34.0,-12.5,0</coordinates>
    </LineString>
  </Placemark>
</Document>
</kml>`,
  },
];

export function getSampleKmlsForPlanet(planetId = 'earth') {
  const matches = SAMPLE_KMLS.filter((s) => (s.planet || 'earth') === planetId);
  return matches.length ? matches : SAMPLE_KMLS.filter((s) => s.planet === 'earth');
}
