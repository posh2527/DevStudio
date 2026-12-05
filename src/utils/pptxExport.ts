import {
  ARCHITECTURE_PRESETS,
  SLIDE_HEIGHT,
  SLIDE_THEMES,
  SLIDE_WIDTH,
} from '../services/studioStorage';
import type {
  DesignElement,
  PresentationSlide,
  SlideElement,
} from '../types/studio';

// 1 px in 960x540 -> 12700 EMUs yields 12192000 x 6858000 EMUs (13.333" x 7.5" 16:9 widescreen)
const EMU_PER_PX = 12700;

function emu(px: number): number {
  return Math.round(px * EMU_PER_PX);
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function normalizeHex(color: string | undefined, fallback = '161B26'): string {
  if (!color || color === 'transparent') return fallback;
  const cleaned = color.replace('#', '').trim();
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return cleaned.toUpperCase();
  }
  if (/^[0-9a-fA-F]{8}$/.test(cleaned)) {
    return cleaned.slice(0, 6).toUpperCase();
  }
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    return cleaned
      .split('')
      .map((c) => c + c)
      .join('')
      .toUpperCase();
  }
  return fallback;
}

function buildParagraphsXml(
  lines: string[],
  colorHex: string,
  fontSizePt: number,
  bold: boolean,
  align: 'left' | 'center' | 'right',
): string {
  const algn = align === 'center' ? 'ctr' : align === 'right' ? 'r' : 'l';
  const sz = Math.max(800, Math.round(fontSizePt * 100));
  return lines
    .map(
      (line) => `
        <a:p>
          <a:pPr algn="${algn}"/>
          <a:r>
            <a:rPr lang="en-US" sz="${sz}" b="${bold ? '1' : '0'}" dirty="0">
              <a:solidFill><a:srgbClr val="${colorHex}"/></a:solidFill>
              <a:latin typeface="Calibri"/>
            </a:rPr>
            <a:t>${escapeXml(line)}</a:t>
          </a:r>
        </a:p>`,
    )
    .join('');
}

function buildShapeXml(
  shapeId: number,
  el: SlideElement,
  themeSurfaceHex: string,
  designElements: DesignElement[],
): string {
  const x = emu(Math.max(0, el.x));
  const y = emu(Math.max(0, el.y));
  const cx = emu(Math.max(20, el.width));
  const cy = emu(Math.max(16, el.height));

  if (el.kind === 'connector') {
    const x1 = el.x;
    const y1 = el.y;
    const x2 = el.x2 ?? el.x + el.width;
    const y2 = el.y2 ?? el.y;
    const minX = Math.min(x1, x2);
    const minY = Math.min(y1, y2);
    const w = Math.max(4, Math.abs(x2 - x1));
    const h = Math.max(4, Math.abs(y2 - y1));
    const flipH = x2 < x1 ? ' flipH="1"' : '';
    const flipV = y2 < y1 ? ' flipV="1"' : '';
    const strokeHex = normalizeHex(el.strokeColor, '6366F1');
    return `
      <p:cxnSp>
        <p:nvCxnSpPr>
          <p:cNvPr id="${shapeId}" name="Connector ${shapeId}"/>
          <p:cNvCxnSpPr/>
          <p:nvPr/>
        </p:nvCxnSpPr>
        <p:spPr>
          <a:xfrm${flipH}${flipV}>
            <a:off x="${emu(minX)}" y="${emu(minY)}"/>
            <a:ext cx="${emu(w)}" cy="${emu(h)}"/>
          </a:xfrm>
          <a:prstGeom prst="line"><a:avLst/></a:prstGeom>
          <a:ln w="25400">
            <a:solidFill><a:srgbClr val="${strokeHex}"/></a:solidFill>
            ${el.arrowEnd !== false ? '<a:tailEnd type="triangle" w="med" len="med"/>' : ''}
          </a:ln>
        </p:spPr>
      </p:cxnSp>`;
  }

  const isTransparentFill = el.fillColor === 'transparent';
  const isTransparentStroke = el.strokeColor === 'transparent';
  const fillHex = normalizeHex(el.fillColor, themeSurfaceHex);
  const strokeHex = normalizeHex(el.strokeColor, '334155');
  const textHex = normalizeHex(el.textColor, 'F1F3F9');
  const prst = el.borderRadius >= 90 ? 'roundRect' : el.borderRadius > 0 ? 'roundRect' : 'rect';

  let lines: string[] = [];
  let fontSizePt = Math.max(9, Math.round(el.fontSize * 0.75));
  const isBold = el.fontWeight === 'bold' || el.fontWeight === 'semibold';

  if (el.kind === 'bullets') {
    const bulletLines = (el.subtext || '')
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    lines = [el.text, ...bulletLines];
  } else if (el.kind === 'metric') {
    lines = [el.text, el.subtext || ''].filter(Boolean);
  } else if (el.kind === 'design-embed') {
    const frameChildCount = designElements.length;
    lines = [
      `[UI Design] ${el.text}`,
      el.subtext || 'Linked UI Design Frame',
      `Components on workspace canvas: ${frameChildCount}`,
    ];
    fontSizePt = 11;
  } else if (el.kind === 'arch-embed') {
    const preset = ARCHITECTURE_PRESETS.find((p) => p.id === el.embedRef?.presetId);
    const nodeSummary = preset
      ? preset.nodes.map((n) => n.label).join(' → ')
      : 'Service Topology';
    lines = [
      `[Architecture] ${el.text}`,
      el.subtext || '',
      nodeSummary,
    ].filter(Boolean);
    fontSizePt = 11;
  } else if (el.kind === 'image') {
    lines = [el.text, el.subtext ? `(${el.subtext})` : ''].filter(Boolean);
  } else {
    lines = el.text.split('\n');
  }

  return `
    <p:sp>
      <p:nvSpPr>
        <p:cNvPr id="${shapeId}" name="Shape ${shapeId}"/>
        <p:cNvSpPr/>
        <p:nvPr/>
      </p:nvSpPr>
      <p:spPr>
        <a:xfrm>
          <a:off x="${x}" y="${y}"/>
          <a:ext cx="${cx}" cy="${cy}"/>
        </a:xfrm>
        <a:prstGeom prst="${prst}">
          <a:avLst/>
        </a:prstGeom>
        ${
          isTransparentFill
            ? '<a:noFill/>'
            : `<a:solidFill><a:srgbClr val="${fillHex}"/></a:solidFill>`
        }
        ${
          isTransparentStroke
            ? '<a:ln><a:noFill/></a:ln>'
            : `<a:ln w="15875"><a:solidFill><a:srgbClr val="${strokeHex}"/></a:solidFill></a:ln>`
        }
      </p:spPr>
      <p:txBody>
        <a:bodyPr wrap="square" anchor="${el.kind === 'shape' || el.kind === 'badge' || el.kind === 'image' ? 'ctr' : 't'}" lIns="91440" rIns="91440" tIns="68580" bIns="68580"/>
        <a:lstStyle/>
        ${buildParagraphsXml(lines, textHex, fontSizePt, isBold, el.textAlign)}
      </p:txBody>
    </p:sp>`;
}

function buildSlideXml(
  slide: PresentationSlide,
  designElements: DesignElement[],
): string {
  const theme = SLIDE_THEMES[slide.theme] ?? SLIDE_THEMES.midnight;
  const bgHex = normalizeHex(theme.bg, '0D1017');
  const surfaceHex = normalizeHex(theme.surface, '161B26');
  const sorted = [...slide.elements].sort((a, b) => a.zIndex - b.zIndex);
  const shapesXml = sorted
    .map((el, idx) => buildShapeXml(idx + 2, el, surfaceHex, designElements))
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
       xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
       xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:bg>
      <p:bgPr>
        <a:solidFill><a:srgbClr val="${bgHex}"/></a:solidFill>
        <a:effectLst/>
      </p:bgPr>
    </p:bg>
    <p:spTree>
      <p:nvGrpSpPr>
        <p:cNvPr id="1" name=""/>
        <p:cNvGrpSpPr/>
        <p:nvPr/>
      </p:nvGrpSpPr>
      <p:grpSpPr>
        <a:xfrm>
          <a:off x="0" y="0"/>
          <a:ext cx="0" cy="0"/>
          <a:chOff x="0" y="0"/>
          <a:chExt cx="0" cy="0"/>
        </a:xfrm>
      </p:grpSpPr>
      ${shapesXml}
    </p:spTree>
  </p:cSld>
  <p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>
</p:sld>`;
}

// --- Minimal Zero-Dependency Store ZIP Builder ---
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

interface ZipEntry {
  name: string;
  data: Uint8Array;
}

function createZipBlob(entries: ZipEntry[]): Blob {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name);
    const data = entry.data;
    const crc = crc32(data);

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true); // UTF-8
    lv.setUint16(8, 0, true); // Store (no compression)
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0x5421, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, data.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, data);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x5421, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, data.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + data.length;
  }

  const centralSize = centralParts.reduce((sum, p) => sum + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  return new Blob(
    [...(localParts as BlobPart[]), ...(centralParts as BlobPart[]), eocd as BlobPart],
    {
      type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    },
  );
}

export function exportSlidesToPptx(
  projectName: string,
  slides: PresentationSlide[],
  designElements: DesignElement[],
): void {
  const enc = new TextEncoder();
  const safeSlides = slides.length > 0 ? slides : [];
  const entries: ZipEntry[] = [];

  const slideOverrides = safeSlides
    .map(
      (_, i) =>
        `<Override PartName="/ppt/slides/slide${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`,
    )
    .join('\n  ');

  entries.push({
    name: '[Content_Types].xml',
    data: enc.encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
  <Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>
  <Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>
  <Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>
  ${slideOverrides}
</Types>`),
  });

  entries.push({
    name: '_rels/.rels',
    data: enc.encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
</Relationships>`),
  });

  const sldIdList = safeSlides
    .map((_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 2}"/>`)
    .join('\n    ');

  entries.push({
    name: 'ppt/presentation.xml',
    data: enc.encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
                xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
                xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:sldMasterIdLst>
    <p:sldMasterId id="2147483648" r:id="rId1"/>
  </p:sldMasterIdLst>
  <p:sldIdLst>
    ${sldIdList}
  </p:sldIdLst>
  <p:sldSz cx="${emu(SLIDE_WIDTH)}" cy="${emu(SLIDE_HEIGHT)}"/>
  <p:notesSz cx="${emu(SLIDE_HEIGHT)}" cy="${emu(SLIDE_WIDTH)}"/>
</p:presentation>`),
  });

  const presRels = safeSlides
    .map(
      (_, i) =>
        `<Relationship Id="rId${i + 2}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${i + 1}.xml"/>`,
    )
    .join('\n  ');

  entries.push({
    name: 'ppt/_rels/presentation.xml.rels',
    data: enc.encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/>
  ${presRels}
</Relationships>`),
  });

  entries.push({
    name: 'ppt/slideMasters/slideMaster1.xml',
    data: enc.encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldMaster xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
             xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
             xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>
    </p:spTree>
  </p:cSld>
  <p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>
  <p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst>
</p:sldMaster>`),
  });

  entries.push({
    name: 'ppt/slideMasters/_rels/slideMaster1.xml.rels',
    data: enc.encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/>
</Relationships>`),
  });

  entries.push({
    name: 'ppt/slideLayouts/slideLayout1.xml',
    data: enc.encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldLayout xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
             xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
             xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"
             type="blank" preserve="1">
  <p:cSld name="Blank">
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>
    </p:spTree>
  </p:cSld>
  <p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>
</p:sldLayout>`),
  });

  entries.push({
    name: 'ppt/slideLayouts/_rels/slideLayout1.xml.rels',
    data: enc.encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/>
</Relationships>`),
  });

  entries.push({
    name: 'ppt/theme/theme1.xml',
    data: enc.encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="DevStudio Theme">
  <a:themeElements>
    <a:clrScheme name="DevStudio">
      <a:dk1><a:srgbClr val="0F172A"/></a:dk1>
      <a:lt1><a:srgbClr val="F8FAFC"/></a:lt1>
      <a:dk2><a:srgbClr val="1E293B"/></a:dk2>
      <a:lt2><a:srgbClr val="E2E8F0"/></a:lt2>
      <a:accent1><a:srgbClr val="6366F1"/></a:accent1>
      <a:accent2><a:srgbClr val="38BDF8"/></a:accent2>
      <a:accent3><a:srgbClr val="10B981"/></a:accent3>
      <a:accent4><a:srgbClr val="F59E0B"/></a:accent4>
      <a:accent5><a:srgbClr val="8B5CF6"/></a:accent5>
      <a:accent6><a:srgbClr val="EC4899"/></a:accent6>
      <a:hlink><a:srgbClr val="818CF8"/></a:hlink>
      <a:folHlink><a:srgbClr val="A5B4FC"/></a:folHlink>
    </a:clrScheme>
    <a:fontScheme name="DevStudio">
      <a:majorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont>
      <a:minorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont>
    </a:fontScheme>
    <a:fmtScheme name="DevStudio">
      <a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst>
      <a:lnStyleLst><a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="25400"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="38100"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln></a:lnStyleLst>
      <a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst>
      <a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst>
    </a:fmtScheme>
  </a:themeElements>
</a:theme>`),
  });

  safeSlides.forEach((slide, index) => {
    entries.push({
      name: `ppt/slides/slide${index + 1}.xml`,
      data: enc.encode(buildSlideXml(slide, designElements)),
    });
    entries.push({
      name: `ppt/slides/_rels/slide${index + 1}.xml.rels`,
      data: enc.encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
</Relationships>`),
    });
  });

  const blob = createZipBlob(entries);
  const url = URL.createObjectURL(blob);
  const slug =
    projectName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'devstudio-deck';
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slug}-presentation.pptx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
