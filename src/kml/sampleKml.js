/**
 * Built-in planet-aware sample KML tours for Earth, Moon, and Mars so users can
 * immediately test KML parsing, multi-tab panoramic sync, <LookAt> flights, polygons,
 * paths, and lg-server API pushes on every celestial body.
 */

export const SAMPLE_KMLS = [
  // ---------- EARTH SAMPLES ----------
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
    shortLabel: 'LG Hubs KML',
    menuLabel: 'Sample: Liquid Galaxy Hubs KML',
    title: 'Liquid Galaxy Global Hubs Tour',
    fileName: 'liquid-galaxy-hubs.kml',
    kml: `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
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
  <Placemark>
    <name>Liquid Galaxy LAB — Lleida, Spain</name>
    <description>Headquarters of the Liquid Galaxy Project at the Scientific Park of Lleida, Spain.</description>
    <styleUrl>#hubPin</styleUrl>
    <LookAt><longitude>0.6200</longitude><latitude>41.6176</latitude><range>18000</range><tilt>58</tilt><heading>15</heading></LookAt>
    <Point><coordinates>0.6200,41.6176,180</coordinates></Point>
  </Placemark>
  <Placemark>
    <name>Liquid Galaxy LAB — VIT Pune, India</name>
    <description>Liquid Galaxy Lab hub at Vishwakarma Institute of Technology (VIT), Bibwewadi, Pune — opened by Yashraj Bharti.</description>
    <styleUrl>#hubPin</styleUrl>
    <LookAt><longitude>73.8683</longitude><latitude>18.4637</latitude><range>3500</range><tilt>60</tilt><heading>22</heading></LookAt>
    <Point><coordinates>73.8683,18.4637,600</coordinates></Point>
  </Placemark>
  <Placemark>
    <name>Googleplex — Mountain View, CA</name>
    <description>Birthplace of the original Liquid Galaxy 20% project by Jason Holt in 2008.</description>
    <styleUrl>#hubPin</styleUrl>
    <LookAt><longitude>-122.0841</longitude><latitude>37.4220</latitude><range>12000</range><tilt>60</tilt><heading>30</heading></LookAt>
    <Point><coordinates>-122.0841,37.4220,25</coordinates></Point>
  </Placemark>
  <Placemark>
    <name>New York Visualization Hub</name>
    <description>Manhattan 3D urban visualization showcase point.</description>
    <styleUrl>#hubPin</styleUrl>
    <LookAt><longitude>-74.0060</longitude><latitude>40.7128</latitude><range>6500</range><tilt>65</tilt><heading>28</heading></LookAt>
    <Point><coordinates>-74.0060,40.7128,10</coordinates></Point>
  </Placemark>
  <Placemark>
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
