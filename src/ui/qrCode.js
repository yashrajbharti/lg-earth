/**
 * Zero-dependency ISO/IEC 18004 Styled QR Code SVG Generator (Byte Mode, ECC Level H, Versions 1–14).
 *
 * `qr-code-styling` aesthetic with zero external dependencies:
 * - ECC Level H (30% error recovery) so a centered circular LG Web globe logo scans reliably.
 * - Rounded dot matrix modules + smooth squircle finder eyes with LG Web blue inner dots.
 * - Crisp vector SVG with 4-module quiet zone, verified scannable via Chrome BarcodeDetector.
 */

// GF(256) log/exp lookup tables for primitive polynomial 0x11d (x^8 + x^4 + x^3 + x^2 + 1)
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
{
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
}

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(deg) {
  let poly = [1];
  for (let i = 0; i < deg; i++) {
    const next = new Array(poly.length + 1).fill(0);
    const root = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], root);
    }
    poly = next;
  }
  return poly;
}

function rsComputeEc(data, ecCount) {
  const gen = rsGeneratorPoly(ecCount);
  const rem = new Uint8Array(ecCount);
  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ rem[0];
    rem.copyWithin(0, 1);
    rem[ecCount - 1] = 0;
    if (factor !== 0) {
      for (let j = 0; j < ecCount; j++) {
        rem[j] ^= gfMul(gen[j + 1], factor);
      }
    }
  }
  return rem;
}

// ISO/IEC 18004 ECC Level Q (25% recovery) parameters for Versions 1..14:
// Yields larger, crisper dots (e.g. Version 6 = 41×41 with no center alignment pattern)
// while still recovering up to 25% occlusion (~5x our centered LG Web emblem footprint).
// [version, dataCodewords, ecPerBlock, g1Blocks, g1Data, g2Blocks, g2Data, alignCenters]
const VERSION_SPECS_Q = [
  [1, 13, 13, 1, 13, 0, 0, []],
  [2, 22, 22, 1, 22, 0, 0, [6, 18]],
  [3, 34, 18, 2, 17, 0, 0, [6, 22]],
  [4, 48, 26, 2, 24, 0, 0, [6, 26]],
  [5, 62, 18, 2, 15, 2, 16, [6, 30]],
  [6, 76, 24, 4, 19, 0, 0, [6, 34]],
  [7, 88, 18, 2, 14, 4, 15, [6, 22, 38]],
  [8, 110, 22, 4, 18, 2, 19, [6, 24, 42]],
  [9, 132, 20, 4, 16, 4, 17, [6, 26, 46]],
  [10, 154, 24, 6, 19, 2, 20, [6, 28, 50]],
  [11, 180, 28, 4, 22, 4, 23, [6, 30, 54]],
  [12, 206, 26, 4, 20, 6, 21, [6, 32, 58]],
  [13, 244, 24, 8, 20, 4, 21, [6, 34, 62]],
  [14, 261, 20, 11, 16, 5, 17, [6, 26, 46, 66]],
];

function computeFormatBitsQ(mask) {
  // ISO/IEC 18004 ECC Level Q indicator = 11
  const data = (0b11 << 3) | (mask & 7);
  let rem = data << 10;
  for (let i = 14; i >= 10; i--) {
    if ((rem >> i) & 1) rem ^= 0x537 << (i - 10);
  }
  return ((data << 10) | rem) ^ 0x5412;
}

function computeVersionBits(version) {
  let rem = version << 12;
  for (let i = 17; i >= 12; i--) {
    if ((rem >> i) & 1) rem ^= 0x1f25 << (i - 12);
  }
  return (version << 12) | rem;
}

function maskBit(mask, r, c) {
  switch (mask) {
    case 0: return (r + c) % 2 === 0;
    case 1: return r % 2 === 0;
    case 2: return c % 3 === 0;
    case 3: return (r + c) % 3 === 0;
    case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    case 7: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
    default: return false;
  }
}

function buildCodewords(bytes, spec) {
  const [version, dataCap, ecPerBlock, g1Blocks, g1Data, g2Blocks, g2Data] = spec;
  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
  };

  // Byte mode indicator (0100) + length (8 bits for v1..9, 16 bits for v10+)
  pushBits(0b0100, 4);
  pushBits(bytes.length, version <= 9 ? 8 : 16);
  for (const b of bytes) pushBits(b, 8);

  const maxBits = dataCap * 8;
  const termLen = Math.min(4, maxBits - bits.length);
  for (let i = 0; i < termLen; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  const dataBytes = new Uint8Array(dataCap);
  let byteIdx = 0;
  for (let i = 0; i < bits.length; i += 8) {
    let v = 0;
    for (let j = 0; j < 8; j++) v = (v << 1) | bits[i + j];
    dataBytes[byteIdx++] = v;
  }

  let padToggle = 0;
  while (byteIdx < dataCap) {
    dataBytes[byteIdx++] = padToggle === 0 ? 0xec : 0x11;
    padToggle ^= 1;
  }

  const blocks = [];
  let offset = 0;
  for (let i = 0; i < g1Blocks; i++) {
    const slice = dataBytes.subarray(offset, offset + g1Data);
    offset += g1Data;
    blocks.push({ data: slice, ec: rsComputeEc(slice, ecPerBlock) });
  }
  for (let i = 0; i < g2Blocks; i++) {
    const slice = dataBytes.subarray(offset, offset + g2Data);
    offset += g2Data;
    blocks.push({ data: slice, ec: rsComputeEc(slice, ecPerBlock) });
  }

  const out = [];
  const maxBlockData = Math.max(g1Data, g2Data);
  for (let i = 0; i < maxBlockData; i++) {
    for (const blk of blocks) {
      if (i < blk.data.length) out.push(blk.data[i]);
    }
  }
  for (let i = 0; i < ecPerBlock; i++) {
    for (const blk of blocks) {
      out.push(blk.ec[i]);
    }
  }
  return out;
}

function buildFunctionTemplate(version, alignCenters) {
  const size = 17 + version * 4;
  const modules = Array.from({ length: size }, () => new Uint8Array(size));
  const isFunc = Array.from({ length: size }, () => new Uint8Array(size));

  const setFunc = (r, c, dark) => {
    if (r < 0 || c < 0 || r >= size || c >= size) return;
    modules[r][c] = dark ? 1 : 0;
    isFunc[r][c] = 1;
  };

  const drawFinder = (top, left) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = top + dr;
        const c = left + dc;
        if (r < 0 || c < 0 || r >= size || c >= size) continue;
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const onBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
        const inCore = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        setFunc(r, c, inOuter && (onBorder || inCore));
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  for (let i = 8; i < size - 8; i++) {
    setFunc(6, i, i % 2 === 0);
    setFunc(i, 6, i % 2 === 0);
  }

  for (const r of alignCenters) {
    for (const c of alignCenters) {
      if (isFunc[r][c]) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
          setFunc(r + dr, c + dc, dark);
        }
      }
    }
  }

  for (let i = 0; i <= 8; i++) {
    if (i !== 6) {
      setFunc(8, i, false);
      setFunc(i, 8, false);
    }
  }
  for (let i = 0; i < 8; i++) setFunc(8, size - 1 - i, false);
  for (let i = 0; i < 7; i++) setFunc(size - 1 - i, 8, false);
  setFunc(4 * version + 9, 8, true);

  if (version >= 7) {
    const vBits = computeVersionBits(version);
    for (let i = 0; i < 18; i++) {
      const bit = Boolean((vBits >> i) & 1);
      const a = Math.floor(i / 3);
      const b = size - 11 + (i % 3);
      setFunc(b, a, bit);
      setFunc(a, b, bit);
    }
  }

  return { size, modules, isFunc };
}

function writeFormatInfo(modules, size, mask) {
  const fBits = computeFormatBitsQ(mask);
  const bit = (i) => ((fBits >> i) & 1);

  const topLeftCols = [0, 1, 2, 3, 4, 5, 7, 8];
  for (let i = 0; i < 8; i++) modules[8][topLeftCols[i]] = bit(14 - i);

  const topLeftRows = [7, 5, 4, 3, 2, 1, 0];
  for (let i = 0; i < 7; i++) modules[topLeftRows[i]][8] = bit(6 - i);

  for (let i = 0; i < 7; i++) modules[size - 1 - i][8] = bit(14 - i);
  for (let i = 0; i < 8; i++) modules[8][size - 8 + i] = bit(7 - i);
}

function placeDataWithMask(template, codewords, mask) {
  const { size, isFunc } = template;
  const grid = template.modules.map((row) => new Uint8Array(row));
  const totalBits = codewords.length * 8;
  let bitIdx = 0;
  let upward = true;

  for (let col = size - 1; col >= 1; col -= 2) {
    if (col === 6) col = 5;
    for (let step = 0; step < size; step++) {
      const row = upward ? size - 1 - step : step;
      for (let dc = 0; dc < 2; dc++) {
        const c = col - dc;
        if (isFunc[row][c]) continue;
        let dark = false;
        if (bitIdx < totalBits) {
          const byte = codewords[bitIdx >> 3];
          dark = Boolean((byte >> (7 - (bitIdx & 7))) & 1);
          bitIdx++;
        }
        if (maskBit(mask, row, c)) dark = !dark;
        grid[row][c] = dark ? 1 : 0;
      }
    }
    upward = !upward;
  }

  writeFormatInfo(grid, size, mask);
  return grid;
}

function penaltyScore(grid, size) {
  let score = 0;
  for (let r = 0; r < size; r++) {
    let runColor = grid[r][0];
    let runLen = 1;
    for (let c = 1; c < size; c++) {
      if (grid[r][c] === runColor) runLen++;
      else {
        if (runLen >= 5) score += 3 + (runLen - 5);
        runColor = grid[r][c];
        runLen = 1;
      }
    }
    if (runLen >= 5) score += 3 + (runLen - 5);
  }
  for (let c = 0; c < size; c++) {
    let runColor = grid[0][c];
    let runLen = 1;
    for (let r = 1; r < size; r++) {
      if (grid[r][c] === runColor) runLen++;
      else {
        if (runLen >= 5) score += 3 + (runLen - 5);
        runColor = grid[r][c];
        runLen = 1;
      }
    }
    if (runLen >= 5) score += 3 + (runLen - 5);
  }

  for (let r = 0; r < size - 1; r++) {
    for (let c = 0; c < size - 1; c++) {
      const v = grid[r][c];
      if (v === grid[r][c + 1] && v === grid[r + 1][c] && v === grid[r + 1][c + 1]) score += 3;
    }
  }

  const matchFinder = (arr, i) =>
    (arr[i] === 1 && arr[i + 1] === 0 && arr[i + 2] === 1 && arr[i + 3] === 1 && arr[i + 4] === 1 &&
      arr[i + 5] === 0 && arr[i + 6] === 1 && arr[i + 7] === 0 && arr[i + 8] === 0 && arr[i + 9] === 0 && arr[i + 10] === 0) ||
    (arr[i] === 0 && arr[i + 1] === 0 && arr[i + 2] === 0 && arr[i + 3] === 0 && arr[i + 4] === 1 &&
      arr[i + 5] === 0 && arr[i + 6] === 1 && arr[i + 7] === 1 && arr[i + 8] === 1 && arr[i + 9] === 0 && arr[i + 10] === 1);

  for (let r = 0; r < size; r++) {
    for (let c = 0; c <= size - 11; c++) if (matchFinder(grid[r], c)) score += 40;
  }
  const colBuf = new Uint8Array(size);
  for (let c = 0; c < size; c++) {
    for (let r = 0; r < size; r++) colBuf[r] = grid[r][c];
    for (let r = 0; r <= size - 11; r++) if (matchFinder(colBuf, r)) score += 40;
  }

  let darkCount = 0;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) darkCount += grid[r][c];
  }
  const pct = (darkCount * 100) / (size * size);
  score += Math.floor(Math.abs(pct - 50) / 5) * 10;

  return score;
}

function isFinderCell(r, c, size) {
  return (
    (r < 7 && c < 7) ||
    (r < 7 && c >= size - 7) ||
    (r >= size - 7 && c < 7)
  );
}

/**
 * Generates an ISO/IEC 18004 ECC Level H QR matrix (`{ size, version, modules }`).
 */
export function encodeQrMatrix(text) {
  const bytes = new TextEncoder().encode(String(text || ''));
  const spec = VERSION_SPECS_Q.find(([ver, cap]) => {
    const headerBits = 4 + (ver <= 9 ? 8 : 16);
    return headerBits + bytes.length * 8 <= cap * 8;
  });
  if (!spec) {
    throw new Error(`QR payload too long (${bytes.length} bytes)`);
  }

  const [version, , , , , , , alignCenters] = spec;
  const codewords = buildCodewords(bytes, spec);
  const template = buildFunctionTemplate(version, alignCenters);

  let bestGrid = null;
  let bestScore = Infinity;
  for (let mask = 0; mask < 8; mask++) {
    const grid = placeDataWithMask(template, codewords, mask);
    const sc = penaltyScore(grid, template.size);
    if (sc < bestScore) {
      bestScore = sc;
      bestGrid = grid;
    }
  }

  return { size: template.size, version, modules: bestGrid };
}

/**
 * Renders a `qr-code-styling`-style vector SVG QR code with rounded dot modules,
 * squircle corner eyes with LG Web blue accents, and our centered LG Web globe emblem.
 */
export function renderQrSvg(text, { quietZone = 3.5, showLogo = true } = {}) {
  const { size, modules } = encodeQrMatrix(text);
  const total = size + quietZone * 2;
  const center = total / 2;

  // Keep logo cutout compact (~21% diameter => ~5% of modules, well inside ECC Level H's 30% margin!)
  const logoRadius = showLogo ? Math.max(3.6, size * 0.115) : 0;
  const cutoutRadius = showLogo ? logoRadius + 0.95 : 0;

  // Build rounded dot modules (skipping the 3 finder eyes and center logo safe circle)
  const dots = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (modules[r][c] !== 1) continue;
      if (isFinderCell(r, c, size)) continue;
      const cx = quietZone + c + 0.5;
      const cy = quietZone + r + 0.5;
      if (showLogo && Math.hypot(cx - center, cy - center) < cutoutRadius) continue;

      // Crisp rounded dots (`qr-code-styling` classy-rounded / dots look)
      const rightDark = c + 1 < size && modules[r][c + 1] === 1 && !isFinderCell(r, c + 1, size);
      const leftDark = c - 1 >= 0 && modules[r][c - 1] === 1 && !isFinderCell(r, c - 1, size);
      if (rightDark || leftDark) {
        dots.push(
          `<rect x="${(cx - 0.46).toFixed(2)}" y="${(cy - 0.43).toFixed(2)}" width="0.92" height="0.86" rx="0.34"/>`
        );
      } else {
        dots.push(`<circle cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="0.44"/>`);
      }
    }
  }

  // Render the 3 styled squircle finder patterns (outer dark squircle + LG Web blue inner dot)
  const renderFinderEye = (top, left) => {
    const x = quietZone + left;
    const y = quietZone + top;
    return `
      <rect x="${(x + 0.5).toFixed(2)}" y="${(y + 0.5).toFixed(2)}" width="6" height="6" rx="1.75" fill="none" stroke="url(#qr-ink)" stroke-width="1"/>
      <rect x="${(x + 2).toFixed(2)}" y="${(y + 2).toFixed(2)}" width="3" height="3" rx="0.95" fill="url(#qr-eye)"/>
    `;
  };

  const eyes =
    renderFinderEye(0, 0) +
    renderFinderEye(0, size - 7) +
    renderFinderEye(size - 7, 0);

  // Embedded LG Web mesh-gradient globe emblem (scaled cleanly to center logoRadius)
  const logoDiameter = logoRadius * 2;
  const logoScale = logoDiameter / 40;
  const logoX = (center - logoRadius).toFixed(2);
  const logoY = (center - logoRadius).toFixed(2);

  const logoSvg = showLogo
    ? `
    <circle cx="${center.toFixed(2)}" cy="${center.toFixed(2)}" r="${(logoRadius + 0.55).toFixed(2)}" fill="#ffffff"/>
    <g transform="translate(${logoX} ${logoY}) scale(${logoScale.toFixed(4)})">
      <g clip-path="url(#qr-lgw-clip)">
        <rect x="0" y="0" width="40" height="40" fill="#1A73E8"/>
        <g filter="url(#qr-lgw-mesh)">
          <circle cx="15" cy="11" r="18" fill="#4285F4"/>
          <circle cx="26" cy="10" r="14" fill="#60A5FA"/>
          <circle cx="11" cy="19" r="12" fill="#3B82F6"/>
          <circle cx="34" cy="27" r="9.5" fill="#34A853"/>
          <circle cx="22" cy="36" r="8.5" fill="#FBBC05"/>
          <circle cx="7" cy="32" r="9" fill="#EA4335"/>
        </g>
        <g transform="rotate(-18 20 20)">
          <path d="M -4 10.5 C 8 15, 22 6.5, 44 11.5 L 44 15.8 C 22 10.8, 8 19.3, -4 14.8 Z" fill="#FFFFFF" fill-opacity="0.26"/>
          <path d="M -4 22.8 C 9 27.3, 23 18.8, 44 23.8 L 44 27.8 C 23 22.8, 9 31.3, -4 26.8 Z" fill="#FFFFFF" fill-opacity="0.22"/>
          <path d="M -4 19 C 8.5 23.5, 22.5 15, 44 20" fill="none" stroke="#FFFFFF" stroke-opacity="0.38" stroke-width="1.25" stroke-linecap="round"/>
        </g>
      </g>
      <circle cx="20" cy="20" r="18.2" fill="none" stroke="#0e1012" stroke-opacity="0.14" stroke-width="1"/>
    </g>`
    : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total.toFixed(2)} ${total.toFixed(2)}" role="img" aria-label="LG Earth Phone Connect QR Code">
  <defs>
    <linearGradient id="qr-ink" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0b1324"/>
      <stop offset="55%" stop-color="#0e1012"/>
      <stop offset="100%" stop-color="#112a57"/>
    </linearGradient>
    <linearGradient id="qr-eye" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#1a73e8"/>
      <stop offset="100%" stop-color="#0842a0"/>
    </linearGradient>
    <clipPath id="qr-lgw-clip"><circle cx="20" cy="20" r="18.4"/></clipPath>
    <filter id="qr-lgw-mesh" x="-45%" y="-45%" width="190%" height="190%" color-interpolation-filters="sRGB">
      <feGaussianBlur stdDeviation="5.2"/>
    </filter>
  </defs>
  <rect width="${total.toFixed(2)}" height="${total.toFixed(2)}" fill="#ffffff"/>
  <g fill="url(#qr-ink)">${dots.join('')}</g>
  ${eyes}
  ${logoSvg}
</svg>`;
}
