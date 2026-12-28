/**
 * 사진 파일의 원래 크기(가로·세로) — 파일 앞부분만 읽어 알아낸다 (시안 6 · 2026-12-28 사용자 컨펌).
 *
 * 왜 필요한가: 홈 팝업 사진은 크기를 저장하지 않는다. 크기를 모르면 사진이 오기 전 창 높이가 거의 0 이었다가 갑자기 커진다
 * (휴대폰 실측 CLS 0.53). 서버가 크기를 알려 주면 브라우저가 자리를 먼저 비워 둔다.
 * 관리자 업로드는 전부 WebP(lib/admin/imagePrepare.ts)다. PNG·JPEG 는 예전 파일·절대 URL 을 위해 함께 읽는다.
 *
 * 실패(모르는 형식 · 네트워크 · 시간 초과)는 전부 null — 호출부는 예전처럼 크기 없이 그린다. 화면을 막지 않는다.
 */
export interface ImageSize {
  width: number;
  height: number;
}

const HEAD_BYTES = 65_536;
const TIMEOUT_MS = 3_000;

const ascii = (b: Uint8Array, at: number, len: number) => String.fromCharCode(...b.subarray(at, at + len));

function valid(width: number, height: number): ImageSize | null {
  return width > 0 && height > 0 ? { width, height } : null;
}

function webpSize(b: Uint8Array, v: DataView): ImageSize | null {
  if (b.length < 30) return null;
  const kind = ascii(b, 12, 4);
  // 확장형 — 캔버스 크기(24비트, 1을 뺀 값)
  if (kind === "VP8X") return valid(1 + (b[24] | (b[25] << 8) | (b[26] << 16)), 1 + (b[27] | (b[28] << 8) | (b[29] << 16)));
  // 무손실 — 서명 0x2f 뒤 14비트씩
  if (kind === "VP8L" && b[20] === 0x2f) {
    const bits = v.getUint32(21, true);
    return valid((bits & 0x3fff) + 1, ((bits >>> 14) & 0x3fff) + 1);
  }
  // 손실 — 시작 코드 9d 01 2a 뒤 14비트씩
  if (kind === "VP8 " && b[23] === 0x9d && b[24] === 0x01 && b[25] === 0x2a) {
    return valid(v.getUint16(26, true) & 0x3fff, v.getUint16(28, true) & 0x3fff);
  }
  return null;
}

function jpegSize(b: Uint8Array, v: DataView): ImageSize | null {
  let at = 2;
  while (at + 9 < b.length) {
    if (b[at] !== 0xff) return null;
    const marker = b[at + 1];
    // 채움 바이트
    if (marker === 0xff) {
      at += 1;
      continue;
    }
    // SOF0~SOF15 (DHT c4 · JPG c8 · DAC cc 제외)
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return valid(v.getUint16(at + 7), v.getUint16(at + 5));
    }
    at += 2 + v.getUint16(at + 2);
  }
  return null;
}

/** 파일 앞부분(바이트)에서 크기를 읽는다. 모르는 형식이면 null. */
export function parseImageSize(bytes: Uint8Array): ImageSize | null {
  if (bytes.length < 12) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 4) === "WEBP") return webpSize(bytes, view);
  if (bytes.length >= 24 && bytes[0] === 0x89 && ascii(bytes, 1, 3) === "PNG") return valid(view.getUint32(16), view.getUint32(20));
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return jpegSize(bytes, view);
  return null;
}

/** 원격 사진의 크기 — 앞부분만 받아(Range) 읽는다. 업로드 파일은 이름이 바뀌지 않는 한 내용도 바뀌지 않으므로 하루 재사용. */
export async function remoteImageSize(url: string, fetcher: typeof fetch = fetch): Promise<ImageSize | null> {
  if (!/^https?:\/\//i.test(url)) return null;
  try {
    const res = await fetcher(url, {
      headers: { Range: `bytes=0-${HEAD_BYTES - 1}` },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      next: { revalidate: 86_400 },
    } as RequestInit);
    if (!res.ok) return null;
    return parseImageSize(new Uint8Array(await res.arrayBuffer()));
  } catch {
    return null;
  }
}
