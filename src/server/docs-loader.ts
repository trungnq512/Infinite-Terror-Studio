import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { CANONICAL_ENTITIES } from '../app/core/domain/canonical-entities.js';
import { callAIProvider } from './services/ai-provider-runner.service.js';

export interface DocChunk {
  id: string;
  title: string;
  text: string;
  type: string;
  tags: string[];
  entities: string[];
  worldId: string;
  priority: number;
  isHardRule: boolean;
  tokenEstimate: number;
  updatedAt: string;
  sourceFile: string;
  graphEdges?: any[];
}

export interface InitializedDocsData {
  unifiedSystemPrompt: string;
  canonHopNhatText: string;
  contractsText: string;
  chunks: DocChunk[];
  loadedAt: string;
}

let cachedDocsData: InitializedDocsData | null = null;
let cachedMetadata: Record<string, any> | null = null;

function loadMetadataCache(): Record<string, any> {
  if (cachedMetadata) return cachedMetadata;
  const cachePath = path.resolve(process.cwd(), 'docs-metadata-cache.json');
  if (fs.existsSync(cachePath)) {
    try {
      cachedMetadata = JSON.parse(fs.readFileSync(cachePath, 'utf-8'));
    } catch (e) {
      console.warn('[DocsLoader] Failed to read docs-metadata-cache.json', e);
    }
  }
  cachedMetadata = cachedMetadata || {};
  return cachedMetadata;
}

function getSha256(text: string): string {
  return crypto.createHash('sha256').update(text).digest('hex');
}

/**
 * Extracts key entities from text for RAG graph and entity matching.
 */
function extractEntitiesFromText(text: string, title: string): string[] {
  const hash = getSha256(title + '\n' + text);
  const cache = loadMetadataCache();
  if (cache[hash] && Array.isArray(cache[hash].entities)) {
    return cache[hash].entities;
  }

  const entities = new Set<string>();
  const combined = (title + ' ' + text).toLowerCase();

  try {
    for (const item of CANONICAL_ENTITIES) {
      if (item.name && combined.includes(item.name.toLowerCase())) {
        entities.add(item.name);
      }
      if (Array.isArray(item.aliases)) {
        for (const alias of item.aliases) {
          if (alias && combined.includes(alias.toLowerCase())) {
            entities.add(item.name || alias);
          }
        }
      }
    }
  } catch (e) {
    // Graceful fallback if canonical entities aren't loaded properly
  }

  return Array.from(entities);
}

/**
 * Generates tags based on source filename and section title.
 */
function generateTags(filename: string, title: string, text: string): string[] {
  const hash = getSha256(title + '\n' + text);
  const cache = loadMetadataCache();
  if (cache[hash] && Array.isArray(cache[hash].tags)) {
    return cache[hash].tags;
  }

  const tags = new Set<string>(['docs_initialized', 'runtime_canon']);
  const lowerName = filename.toLowerCase();
  const lowerTitle = title.toLowerCase();

  if (lowerName.includes('system prompt')) tags.add('system_prompt');
  if (lowerName.includes('canon')) tags.add('canon_rule');
  if (lowerName.includes('contract')) tags.add('contract');
  if (lowerName.includes('rag')) tags.add('rag_contract');
  if (lowerName.includes('causality')) tags.add('causality_protocol');
  if (lowerName.includes('enhancement')) tags.add('narrative_writing');
  if (lowerName.includes('validation')) tags.add('qa_validation');

  if (lowerTitle.includes('quy tắc') || lowerTitle.includes('luật')) tags.add('rules');
  if (lowerTitle.includes('chủ thần')) tags.add('lord_god');
  if (lowerTitle.includes('nhiệm vụ')) tags.add('mission');

  return Array.from(tags);
}

/**
 * Parses markdown/text content into logical chunks based on headings (#, ##, ###).
 */
function parseFileToChunks(filePath: string, filename: string): DocChunk[] {
  try {
    const rawContent = fs.readFileSync(filePath, 'utf-8');
    const lines = rawContent.split('\n');
    const chunks: DocChunk[] = [];

    let currentTitle = filename.replace(/\.(md|txt)$/i, '');
    let currentLines: string[] = [];
    let sectionIndex = 0;

    const saveSection = () => {
      const text = currentLines.join('\n').trim();
      if (text.length >= 30) {
        sectionIndex++;
        const id = `doc-${filename.toLowerCase().replace(/[^a-z0-9]/g, '-')}-sec-${sectionIndex}`;
        const isContract = filename.toLowerCase().includes('contract');
        const isPrompt = filename.toLowerCase().includes('system prompt');

        const chunkType: DocChunk['type'] = isPrompt
          ? 'system_prompt'
          : isContract
          ? 'contract'
          : 'canon_rule';

        chunks.push({
          id,
          title: currentTitle.slice(0, 100),
          text: text.slice(0, 1500), // Enforce max chunk size for token stability
          type: chunkType,
          tags: generateTags(filename, currentTitle, text),
          entities: extractEntitiesFromText(text, currentTitle),
          worldId: 'global',
          priority: isContract ? 9 : 10,
          isHardRule: true,
          tokenEstimate: Math.ceil(text.length / 3.8),
          updatedAt: new Date().toISOString(),
          sourceFile: filename,
        });
      }
      currentLines = [];
    };

    for (const line of lines) {
      if (line.match(/^#{1,3}\s+/)) {
        saveSection();
        currentTitle = line.replace(/^#{1,3}\s+/, '').trim();
      } else {
        currentLines.push(line);
      }
    }
    saveSection();

    return chunks;
  } catch (err) {
    console.error(`[DocsLoader] Error reading/parsing file ${filePath}:`, err);
    return [];
  }
}

/**
 * Reads all files from /docs/runtime-docs/ and constructs initialized base data.
 */
export function loadInitializedDocsData(): InitializedDocsData {
  if (cachedDocsData) {
    return cachedDocsData;
  }

  const rootDocsDir = path.resolve(process.cwd(), 'docs');
  const runtimeDocsDir = path.resolve(rootDocsDir, 'runtime-docs');

  let targetDir = runtimeDocsDir;
  if (!fs.existsSync(runtimeDocsDir) && fs.existsSync(rootDocsDir)) {
    targetDir = rootDocsDir;
  }

  let unifiedSystemPrompt = '';
  let canonHopNhatText = '';
  let contractsText = '';
  const allChunks: DocChunk[] = [];

  if (fs.existsSync(targetDir)) {
    const files = fs.readdirSync(targetDir);

    for (const file of files) {
      const fullPath = path.join(targetDir, file);
      const stat = fs.statSync(fullPath);
      if (!stat.isFile()) continue;

      const lowerFile = file.toLowerCase();

      if (lowerFile.includes('unified system prompt')) {
        unifiedSystemPrompt = fs.readFileSync(fullPath, 'utf-8');
      } else if (lowerFile.includes('canon')) {
        canonHopNhatText += fs.readFileSync(fullPath, 'utf-8') + '\n\n';
      } else if (lowerFile.includes('contract') || lowerFile.includes('protocol')) {
        contractsText += fs.readFileSync(fullPath, 'utf-8') + '\n\n';
      }

      // Parse file into RAG chunks
      const fileChunks = parseFileToChunks(fullPath, file);
      allChunks.push(...fileChunks);
    }
  } else {
    console.warn(`[DocsLoader] Directory ${targetDir} does not exist. Using fallback prompt.`);
  }

  // Also ingest from legacy-reference-not-for-runtime for universal RAG accessibility
  const legacyDir = path.resolve(rootDocsDir, 'legacy-reference-not-for-runtime');
  if (fs.existsSync(legacyDir)) {
    const legacyFiles = fs.readdirSync(legacyDir);
    for (const file of legacyFiles) {
      const fullPath = path.join(legacyDir, file);
      const stat = fs.statSync(fullPath);
      if (!stat.isFile()) continue;

      const legacyChunks = parseFileToChunks(fullPath, file);
      // Tag legacy chunks explicitly
      legacyChunks.forEach((c) => {
        if (!c.tags.includes('legacy_rag')) {
          c.tags.push('legacy_rag', 'genesis_canon');
        }
      });
      allChunks.push(...legacyChunks);
    }
  }

  cachedDocsData = {
    unifiedSystemPrompt: unifiedSystemPrompt || 'INFINITE TERROR RUNTIME ENGINE v2.14',
    canonHopNhatText,
    contractsText,
    chunks: allChunks,
    loadedAt: new Date().toISOString(),
  };

  console.log(`[DocsLoader] Initialized base data from docs: ${allChunks.length} chunks parsed (runtime + legacy)`);
  return cachedDocsData;
}

export async function enrichDocsMetadataCacheAsync(apiKey: string): Promise<void> {
  const cachePath = path.resolve(process.cwd(), 'docs-metadata-cache.json');
  const cache = loadMetadataCache();
  const docsData = loadInitializedDocsData();
  let updated = false;

  console.log('[DocsLoader] Checking for uncached chunks to enrich with AI...');

  for (const chunk of docsData.chunks) {
    const hash = getSha256(chunk.title + '\n' + chunk.text);
    if (!cache[hash]) {
      console.log(`[DocsLoader] Chunk "${chunk.title}" is uncached. Requesting AI extraction...`);
      try {
        const prompt = `Bạn là Trợ lý AI chuyên phân tích tài liệu và xây dựng đồ thị tri thức RAG cho game Thế Giới Vô Hạn (Infinite World).
Hãy phân tích kỹ phần tài liệu dưới đây (Tiêu đề: "${chunk.title}", Nguồn từ file: "${chunk.sourceFile}"):

---
${chunk.text}
---

Nhiệm vụ:
1. Trích xuất danh sách tất cả các thực thể (entities / key phrases / terms / concepts) đặc trưng xuất hiện trong văn bản (Ví dụ: "Chủ Thần", "Điểm thưởng", "Chi tiết phụ tuyến", "Khóa gen", "T-Virus", "Zombie", "The Hive", "Red Queen", v.v.). Chỉ trả về tên thực thể/thuật ngữ cụ thể (viết hoa chữ cái đầu nếu là tên riêng/thuật ngữ quan trọng), không giải thích dông dài.
2. Gán các tag phân loại phù hợp (ví dụ: "system_prompt", "canon_rule", "rules", "lord_god", "mission", "contract", "lore", v.v.).

Hãy trả về duy nhất một đối tượng JSON có cấu trúc chính xác như sau:
{
  "entities": ["Tên thực thể 1", "Tên thực thể 2", ...],
  "tags": ["tag_1", "tag_2", ...]
}`;

        const responseText = await callAIProvider({
          apiKey,
          prompt,
          isJsonMode: true,
          temperature: 0.1,
        });

        const parsed = JSON.parse(responseText);
        const entities = Array.isArray(parsed?.entities)
          ? parsed.entities.map((e: any) => String(e).trim()).filter(Boolean)
          : [];
        const tags = Array.isArray(parsed?.tags)
          ? parsed.tags.map((t: any) => String(t).trim().toLowerCase()).filter(Boolean)
          : [];

        cache[hash] = {
          title: chunk.title,
          text: chunk.text,
          tags,
          entities,
          updatedAt: new Date().toISOString(),
        };

        chunk.tags = tags;
        chunk.entities = entities;
        updated = true;
        console.log(`[DocsLoader] Successfully enriched chunk "${chunk.title}".`);
      } catch (err: any) {
        const errMsg = err?.message || '';
        console.error(`[DocsLoader] AI enrichment failed for "${chunk.title}":`, errMsg);
        
        const isQuota = errMsg.toLowerCase().includes('quota') || 
                        errMsg.toLowerCase().includes('limit') || 
                        errMsg.toLowerCase().includes('exhausted') || 
                        errMsg.toLowerCase().includes('429');
        if (isQuota) {
          console.warn(`[DocsLoader] Quota or rate limit reached. Halting further AI metadata enrichment to prevent API flooding.`);
          break;
        }
      }
    }
  }

  if (updated) {
    try {
      fs.writeFileSync(cachePath, JSON.stringify(cache, null, 2), 'utf-8');
      console.log('[DocsLoader] Saved updated metadata cache.');
    } catch (e) {
      console.error('[DocsLoader] Failed to write updated cache:', e);
    }
  } else {
    console.log('[DocsLoader] All chunks already cached.');
  }
}
