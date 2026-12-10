// Gera um PNG simples imitando um documento (sem dependências), para os arquivos de exemplo do seed.
import { crc32, deflateSync } from 'node:zlib';

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

/** Desenha um "cartão de documento": faixa colorida, área de foto e linhas de texto. */
export function documentPng({ accent = '#2563EB', width = 640, height = 400 } = {}) {
  const px = new Uint8Array(width * height * 3);
  const fill = (x0, y0, w, h, color) => {
    const [r, g, b] = hex(color);
    for (let y = y0; y < Math.min(y0 + h, height); y++)
      for (let x = x0; x < Math.min(x0 + w, width); x++) px.set([r, g, b], (y * width + x) * 3);
  };
  fill(0, 0, width, height, '#F2F4F8'); // fundo
  fill(20, 20, width - 40, height - 40, '#FFFFFF'); // cartão
  fill(20, 20, width - 40, 64, accent); // faixa do topo
  fill(48, 36, 220, 14, '#FFFFFF'); // "título" na faixa
  fill(48, 58, 140, 10, '#FFFFFF');
  fill(48, 112, 150, 190, '#C9D2E3'); // foto
  fill(88, 150, 70, 70, '#A9B4CF');
  fill(73, 228, 100, 60, '#A9B4CF');
  for (let i = 0; i < 6; i++) fill(228, 116 + i * 32, i % 2 ? 260 : 340, 14, '#D5DBE7'); // linhas
  fill(48, 330, width - 96, 10, '#E1E6EF');
  fill(48, 350, 220, 10, '#E1E6EF');

  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 3 + 1)] = 0; // filtro "none"
    Buffer.from(px.buffer, y * width * 3, width * 3).copy(raw, y * (width * 3 + 1) + 1);
  }
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(td));
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr.set([8, 2, 0, 0, 0], 8); // 8 bits, RGB
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}
