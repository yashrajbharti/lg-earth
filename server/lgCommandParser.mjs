/**
 * Parses classic Liquid Galaxy shell / SSH commands (sent by legacy Flutter / Android
 * controllers that normally write to `/tmp/query.txt`, `/var/www/html/kmls.txt`,
 * or `/var/www/html/kml/slave_N.kml`) into structured LGWeb rig commands.
 */

export function parseLookAtXml(xmlStr) {
  if (!xmlStr) return null;
  const num = (tag) => {
    const m = xmlStr.match(new RegExp(`<${tag}[^>]*>\\s*([-+]?\\d+(?:\\.\\d+)?)\\s*</${tag}>`, 'i'));
    return m ? Number(m[1]) : null;
  };
  const longitude = num('longitude');
  const latitude = num('latitude');
  if (longitude === null || latitude === null) return null;
  return {
    longitude,
    latitude,
    elevation: num('range') ?? num('altitude') ?? 250000,
    tilt: num('tilt') ?? 45,
    bearing: num('heading') ?? 0,
  };
}

/**
 * Translates a raw Liquid Galaxy SSH shell string into an LGWeb rig command object.
 */
export function parseLgShellCommand(cmd = '') {
  const s = String(cmd).trim();
  if (!s) return null;

  // 1. FlyTo view: echo "flytoview=<LookAt>..." > /tmp/query.txt
  if (/flytoview=/i.test(s)) {
    const lookAt = parseLookAtXml(s);
    if (lookAt) return { action: 'FLY_TO', payload: lookAt };
  }

  // 2. Orbit / Tour controls
  if (/playtour=/i.test(s)) {
    return { action: 'START_ORBIT', payload: {} };
  }
  if (/exittour=true/i.test(s)) {
    return { action: 'STOP_ORBIT', payload: {} };
  }

  // 3. Clean kmls.txt: `> /var/www/html/kmls.txt` or `echo "" > /var/www/html/kmls.txt`
  if (/kmls\.txt/i.test(s) && (/^>\s*\/var\/www\/html\/kmls\.txt/i.test(s) || /echo\s+['"]?\s*['"]?\s*>\s*\/var\/www\/html\/kmls\.txt/i.test(s))) {
    return { action: 'CLEAN_VISUALIZATION', payload: {} };
  }

  // 4. Clean query.txt
  if (/echo\s+['"]?\s*['"]?\s*>\s*\/tmp\/query\.txt/i.test(s)) {
    return { action: 'STOP_ORBIT', payload: {} };
  }

  // 5. Slave KML (logo or balloon): echo '<kml>...</kml>' > /var/www/html/kml/slave_N.kml
  const slaveMatch = s.match(/slave_(\d+)\.kml/i);
  if (slaveMatch) {
    const slaveNum = Number(slaveMatch[1]);
    const kmlMatch = s.match(/(<\?xml[\s\S]*?<\/kml>|<kml[\s\S]*?<\/kml>)/i);
    const kml = kmlMatch ? kmlMatch[1] : '';
    const isBlank = !kml || (!/<ScreenOverlay/i.test(kml) && !/<Placemark/i.test(kml) && !/<description/i.test(kml));
    const isLogo = /<ScreenOverlay/i.test(kml) || slaveNum >= 3;

    if (isBlank) {
      return { action: isLogo ? 'CLEAN_LOGOS' : 'CLEAN_BALLOON', payload: { slaveNum } };
    }
    return {
      action: isLogo ? 'SHOW_LOGO' : 'SHOW_BALLOON',
      payload: { kml, slaveNum },
    };
  }

  // 6. Direct inline KML push
  const inlineKml = s.match(/(<\?xml[\s\S]*?<\/kml>|<kml[\s\S]*?<\/kml>)/i);
  if (inlineKml) {
    return { action: 'SEND_KML', payload: { kml: inlineKml[1], filename: 'ssh-push.kml' } };
  }

  // 7. System relaunch / reboot
  if (/lg-relaunch|reboot|poweroff/i.test(s)) {
    return { action: 'RELAUNCH', payload: { command: s } };
  }

  return { action: 'RAW_LOG', payload: { command: s } };
}
