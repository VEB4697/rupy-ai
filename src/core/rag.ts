import type { DocumentChunk, DocumentItem } from '../types/domain';

function approxTokenCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

/**
 * Heading-based Markdown chunker (~500 tokens target with ~50-token overlap), Spec 5.5.
 */
export function chunkDocument(
  doc: DocumentItem,
  maxWords = 450,
  overlapWords = 45
): DocumentChunk[] {
  const lines = doc.content.replace(/\r\n/g, '\n').split('\n');
  const sections: { section: string; lines: string[] }[] = [];
  let currentSection = 'Overview';
  let buffer: string[] = [];

  for (const line of lines) {
    const headingMatch = /^(#{1,3})\s+(.+)$/.exec(line.trim());
    if (headingMatch) {
      if (buffer.join('\n').trim().length > 0) {
        sections.push({ section: currentSection, lines: buffer });
      }
      currentSection = headingMatch[2].trim();
      buffer = [];
    } else {
      buffer.push(line);
    }
  }
  if (buffer.join('\n').trim().length > 0) {
    sections.push({ section: currentSection, lines: buffer });
  }

  const chunks: DocumentChunk[] = [];
  let index = 0;

  for (const sec of sections) {
    const words = sec.lines.join(' ').trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) continue;

    if (words.length <= maxWords) {
      chunks.push({
        id: `${doc.id}-ch-${index}`,
        documentId: doc.id,
        documentTitle: doc.title,
        source: doc.source,
        section: sec.section,
        text: sec.lines.join('\n').trim(),
        index,
      });
      index += 1;
    } else {
      const step = Math.max(1, maxWords - overlapWords);
      for (let start = 0; start < words.length; start += step) {
        const slice = words.slice(start, start + maxWords).join(' ');
        if (approxTokenCount(slice) === 0) break;
        chunks.push({
          id: `${doc.id}-ch-${index}`,
          documentId: doc.id,
          documentTitle: doc.title,
          source: doc.source,
          section: sec.section,
          text: slice,
          index,
        });
        index += 1;
        if (start + maxWords >= words.length) break;
      }
    }
  }

  return chunks;
}

const STOP_WORDS = new Set([
  'the', 'is', 'at', 'which', 'on', 'a', 'an', 'and', 'or', 'of', 'to', 'in',
  'for', 'with', 'as', 'by', 'be', 'are', 'that', 'this', 'from', 'it', 'what',
  'how', 'can', 'do', 'does', 'my', 'i', 'me', 'about', 'into', 'than',
]);

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 1 && !STOP_WORDS.has(t));
}

function charTrigrams(text: string): Map<string, number> {
  const clean = text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const map = new Map<string, number>();
  for (let i = 0; i <= clean.length - 3; i += 1) {
    const tri = clean.slice(i, i + 3);
    map.set(tri, (map.get(tri) ?? 0) + 1);
  }
  return map;
}

function cosineSimilarity(a: Map<string, number>, b: Map<string, number>): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (const [k, v] of a) {
    normA += v * v;
    const bv = b.get(k);
    if (bv) dot += v * bv;
  }
  for (const v of b.values()) {
    normB += v * v;
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export interface SearchHit {
  chunk: DocumentChunk;
  score: number;
  lexicalScore: number;
  vectorScore: number;
  matchedTerms: string[];
}

/**
 * Hybrid search merging lexical term scoring (FTS-style) + trigram vector cosine
 * using Reciprocal Rank Fusion (RRF), matching Spec 5.5.
 */
export function hybridSearchChunks(
  query: string,
  chunks: DocumentChunk[],
  topK = 5
): SearchHit[] {
  const qTokens = tokenize(query);
  if (qTokens.length === 0 || chunks.length === 0) {
    return [];
  }

  const qTrigrams = charTrigrams(query);

  const scored = chunks.map((chunk) => {
    const docText = `${chunk.documentTitle} ${chunk.section} ${chunk.text}`;
    const docTokens = tokenize(docText);
    const termFreq = new Map<string, number>();
    for (const t of docTokens) {
      termFreq.set(t, (termFreq.get(t) ?? 0) + 1);
    }

    let lexicalScore = 0;
    const matchedTerms: string[] = [];
    for (const qt of qTokens) {
      const exact = termFreq.get(qt) ?? 0;
      const prefixHits = exact === 0
        ? docTokens.filter((dt) => dt.startsWith(qt) || qt.startsWith(dt)).length
        : 0;
      const sectionBonus = chunk.section.toLowerCase().includes(qt) ? 2 : 0;
      const titleBonus = chunk.documentTitle.toLowerCase().includes(qt) ? 1.5 : 0;
      const contrib = exact * 1.5 + Math.min(prefixHits, 2) * 0.5 + sectionBonus + titleBonus;
      if (contrib > 0) {
        lexicalScore += contrib;
        if (!matchedTerms.includes(qt)) matchedTerms.push(qt);
      }
    }

    const vectorScore = cosineSimilarity(qTrigrams, charTrigrams(docText));
    return { chunk, lexicalScore, vectorScore, matchedTerms };
  });

  const byLex = [...scored].sort((a, b) => b.lexicalScore - a.lexicalScore);
  const byVec = [...scored].sort((a, b) => b.vectorScore - a.vectorScore);

  const rrfK = 60;
  const rrfMap = new Map<string, number>();
  byLex.forEach((item, rank) => {
    if (item.lexicalScore > 0) {
      rrfMap.set(item.chunk.id, (rrfMap.get(item.chunk.id) ?? 0) + 1 / (rrfK + rank + 1));
    }
  });
  byVec.forEach((item, rank) => {
    if (item.vectorScore > 0.08) {
      rrfMap.set(item.chunk.id, (rrfMap.get(item.chunk.id) ?? 0) + 1 / (rrfK + rank + 1));
    }
  });

  return scored
    .filter((s) => s.lexicalScore > 0 || s.vectorScore > 0.14)
    .map((s) => ({
      chunk: s.chunk,
      score: rrfMap.get(s.chunk.id) ?? 0,
      lexicalScore: s.lexicalScore,
      vectorScore: s.vectorScore,
      matchedTerms: s.matchedTerms,
    }))
    .sort((a, b) => b.score - a.score || b.lexicalScore - a.lexicalScore)
    .slice(0, topK);
}

export function buildAllChunks(documents: DocumentItem[]): DocumentChunk[] {
  return documents.flatMap((d) => chunkDocument(d));
}
