import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAllChunks, chunkDocument, hybridSearchChunks } from './rag';
import type { DocumentItem } from '../types/domain';

const docs: DocumentItem[] = [
  {
    id: 'd1',
    title: 'ESP32-S3 Notes',
    source: 'datasheets/esp32.md',
    type: 'datasheet',
    updatedAt: '2026-01-01',
    content: `# Overview
The ESP32-S3 runs dual-core at 240 MHz.

## Power Supply
Supply a stable 3.3V rail delivering at least 500 mA peak during Wi-Fi bursts.

## I2C Pins
Use SDA on GPIO 8 and SCL on GPIO 9 with 4.7k pull-up resistors.`,
  },
  {
    id: 'd2',
    title: 'LiPo Guide',
    source: 'guides/lipo.md',
    type: 'guide',
    updatedAt: '2026-01-01',
    content: `# Storage
Store 3S LiPo cells between 3.80V and 3.85V per cell inside a fire-resistant bag.`,
  },
];

test('RAG chunker splits by Markdown headings with section citations', () => {
  const chunks = chunkDocument(docs[0]);
  assert.equal(chunks.length, 3);
  assert.equal(chunks[1].section, 'Power Supply');
  assert.equal(chunks[2].section, 'I2C Pins');
});

test('Hybrid RRF search finds cited section and returns empty for unrelated query', () => {
  const all = buildAllChunks(docs);
  const hits = hybridSearchChunks('What voltage is storage for 3S LiPo cells?', all);
  assert.ok(hits.length > 0);
  assert.equal(hits[0].chunk.source, 'guides/lipo.md');
  assert.equal(hits[0].chunk.section, 'Storage');

  const none = hybridSearchChunks('quantum superconductivity recipe baking cake', all);
  assert.equal(none.length, 0);
});
