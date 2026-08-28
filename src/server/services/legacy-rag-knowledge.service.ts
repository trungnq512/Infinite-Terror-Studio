import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { RagChunk, RagGraphEdge } from '../../app/core/models/rag.models.js';
import { CANONICAL_ENTITIES } from '../../app/core/domain/canonical-entities.js';

interface KnowledgeGraph {
  nodes: Map<string, RagChunk>;
  edges: Map<string, RagGraphEdge[]>;
  entityIndex: Map<string, Set<string>>;
  tagIndex: Map<string, Set<string>>;
}

let cachedLegacyChunks: RagChunk[] | null = null;
let cachedKnowledgeGraph: KnowledgeGraph | null = null;

/**
 * Normalizes text for search and entity matching.
 */
function normalize(str: string): string {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Domain entity dictionary for Infinite World.
 */
let cachedMetadata: Record<string, any> | null = null;

function loadMetadataCache(): Record<string, any> {
  if (cachedMetadata) return cachedMetadata;
  const cachePath = path.resolve(process.cwd(), 'docs-metadata-cache.json');
  if (fs.existsSync(cachePath)) {
    try {
      cachedMetadata = JSON.parse(fs.readFileSync(cachePath, 'utf-8'));
    } catch (e) {
      console.warn('[LegacyRagKnowledge] Failed to read docs-metadata-cache.json', e);
    }
  }
  cachedMetadata = cachedMetadata || {};
  return cachedMetadata;
}

function getSha256(text: string): string {
  return crypto.createHash('sha256').update(text).digest('hex');
}

function extractEntities(text: string, title: string): string[] {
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
    // Graceful fallback
  }

  return Array.from(entities);
}

/**
 * Extracts sections from a markdown/text file by header lines (#, ##, ---).
 */
function parseRawSections(filePath: string, filename: string): Array<{ title: string; content: string }> {
  if (!fs.existsSync(filePath)) {
    return [];
  }

  const raw = fs.readFileSync(filePath, 'utf-8');
  const lines = raw.split(/\r?\n/);
  const sections: Array<{ title: string; content: string }> = [];

  let currentTitle = filename.replace(/\.(txt|md)$/i, '');
  let currentLines: string[] = [];

  const flush = () => {
    const text = currentLines.join('\n').trim();
    if (text.length >= 40) {
      sections.push({
        title: currentTitle.slice(0, 120).trim(),
        content: text,
      });
    }
    currentLines = [];
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith('# ') || trimmed.startsWith('## ')) {
      flush();
      currentTitle = trimmed.replace(/^#{1,3}\s+/, '').trim();
    } else if (trimmed === '---' && currentLines.length > 5) {
      flush();
    } else {
      currentLines.push(line);
    }
  }
  flush();

  return sections;
}

/**
 * Assigns explicit canonical graph edges between sections.
 */
function assignGraphEdges(chunkId: string, tags: string[], entities: string[]): RagGraphEdge[] {
  const edges: RagGraphEdge[] = [];

  const hasTag = (t: string) => tags.includes(t);
  const hasEntity = (e: string) => entities.includes(e);

  // Awakening & Genesis Links
  if (hasTag('genesis_awakening') || chunkId.includes('awakening')) {
    edges.push({ targetId: 'legacy_init_question', relation: 'precedes', weight: 0.95 });
    edges.push({ targetId: 'legacy_init_transition', relation: 'causes', weight: 0.9 });
    edges.push({ targetId: 'legacy_writing_sensory', relation: 'elaborates', weight: 0.9 });
    edges.push({ targetId: 'legacy_canon_reality', relation: 'grounds_in', weight: 0.85 });
  }

  // Guide Construct Links
  if (hasTag('guide_construct') || chunkId.includes('guide')) {
    edges.push({ targetId: 'legacy_init_guide_presentation', relation: 'constrains', weight: 0.95 });
    edges.push({ targetId: 'legacy_init_newbie_variety', relation: 'relates_to', weight: 0.85 });
    edges.push({ targetId: 'legacy_god_concealment', relation: 'depends_on', weight: 0.9 });
    edges.push({ targetId: 'legacy_instruction_survival', relation: 'constrains', weight: 0.8 });
  }

  // Newbie Variety Links
  if (hasTag('newbie_variety') || chunkId.includes('newbie')) {
    edges.push({ targetId: 'legacy_init_awakening', relation: 'relates_to', weight: 0.9 });
    edges.push({ targetId: 'legacy_instruction_no_plot_armor', relation: 'constrains', weight: 0.95 });
    edges.push({ targetId: 'legacy_init_life_pressure', relation: 'grounds_in', weight: 0.85 });
  }

  // God System & Currency Links
  if (hasTag('god_system') || hasEntity('Chủ Thần')) {
    edges.push({ targetId: 'legacy_god_currency_rewards', relation: 'elaborates', weight: 0.95 });
    edges.push({ targetId: 'legacy_god_concealment', relation: 'enforces', weight: 0.9 });
    edges.push({ targetId: 'legacy_shop_rank_floors', relation: 'scales_with', weight: 0.85 });
    edges.push({ targetId: 'legacy_canon_native_separation', relation: 'enforces', weight: 0.9 });
  }

  // Currency & Rewards Links
  if (hasTag('currency_rewards') || chunkId.includes('reward') || hasEntity('Điểm thưởng')) {
    edges.push({ targetId: 'legacy_shop_rank_floors', relation: 'scales_with', weight: 0.98 });
    edges.push({ targetId: 'legacy_god_gene_lock', relation: 'relates_to', weight: 0.85 });
    edges.push({ targetId: 'legacy_instruction_fair_dm', relation: 'constrains', weight: 0.9 });
  }

  // Movie Canon Links
  if (hasTag('movie_canon') || hasEntity('Thế giới phim')) {
    edges.push({ targetId: 'legacy_canon_native_separation', relation: 'enforces', weight: 0.95 });
    edges.push({ targetId: 'legacy_canon_entry_point', relation: 'depends_on', weight: 0.9 });
    edges.push({ targetId: 'legacy_canon_branching', relation: 'causes', weight: 0.85 });
    edges.push({ targetId: 'legacy_init_awakening', relation: 'grounds_in', weight: 0.85 });
  }

  // Writing & Sensory Immersion Links
  if (hasTag('writing_sensory') || chunkId.includes('writing') || chunkId.includes('open_scene')) {
    edges.push({ targetId: 'legacy_writing_anti_cliche', relation: 'enforces', weight: 0.95 });
    edges.push({ targetId: 'legacy_loop_world_response', relation: 'elaborates', weight: 0.85 });
    edges.push({ targetId: 'legacy_init_awakening', relation: 'elaborates', weight: 0.9 });
  }

  // Gene Lock Links
  if (hasEntity('Khóa gen')) {
    edges.push({ targetId: 'legacy_instruction_survival', relation: 'depends_on', weight: 0.9 });
    edges.push({ targetId: 'legacy_god_currency_rewards', relation: 'relates_to', weight: 0.85 });
  }

  return edges;
}

/**
 * Determines chunk tags, type and priority from filename and section title.
 */
function classifySection(filename: string, title: string, content: string): {
  type: RagChunk['type'];
  tags: string[];
  priority: number;
} {
  const hash = getSha256(title + '\n' + content);
  const cache = loadMetadataCache();
  if (cache[hash] && Array.isArray(cache[hash].tags)) {
    const tags = cache[hash].tags;
    let priority = 8;
    let type: RagChunk['type'] = 'canon_rule';
    const lowerFile = filename.toLowerCase();

    if (lowerFile.includes('initialization')) {
      priority = 10;
      type = 'genesis_canon';
    } else if (lowerFile.includes('core-god-system')) {
      priority = 9;
    } else if (lowerFile.includes('canon-and-world')) {
      priority = 9;
      type = 'world_lore';
    } else if (lowerFile.includes('instruction')) {
      priority = 9;
    } else if (lowerFile.includes('writing')) {
      priority = 9;
    } else if (lowerFile.includes('gameplay-loop')) {
      priority = 8;
      type = 'mechanic';
    } else if (lowerFile.includes('shop')) {
      priority = 8;
      type = 'mechanic';
    }
    return { type, tags, priority };
  }

  const tags = new Set<string>(['legacy_reference', 'canon_unified']);
  const lowerFile = filename.toLowerCase();
  const lowerTitle = title.toLowerCase();
  let priority = 8;
  let type: RagChunk['type'] = 'canon_rule';

  if (lowerFile.includes('initialization')) {
    tags.add('genesis');
    tags.add('initialization');
    priority = 10;
    type = 'genesis_canon';

    if (lowerTitle.includes('awakening') || lowerTitle.includes('thức tỉnh') || lowerTitle.includes('tỉnh dậy')) {
      tags.add('genesis_awakening');
      tags.add('sensory_details');
    }
    if (lowerTitle.includes('guide') || lowerTitle.includes('dẫn nhập') || lowerTitle.includes('construct')) {
      tags.add('guide_construct');
      tags.add('hidden_past');
    }
    if (lowerTitle.includes('newcomer') || lowerTitle.includes('tân binh') || lowerTitle.includes('người mới')) {
      tags.add('newbie_variety');
      tags.add('demographics');
    }
    if (lowerTitle.includes('question') || lowerTitle.includes('câu hỏi')) {
      tags.add('the_question');
      tags.add('existential');
    }
    if (lowerTitle.includes('pressure') || lowerTitle.includes('việt nam 2026') || lowerTitle.includes('áp lực')) {
      tags.add('vietnam_2026');
      tags.add('character_anchor');
    }
  } else if (lowerFile.includes('core-god-system')) {
    tags.add('god_system');
    tags.add('lord_god');
    priority = 9;

    if (lowerTitle.includes('reward') || lowerTitle.includes('phần thưởng') || lowerTitle.includes('điểm thưởng')) {
      tags.add('currency_rewards');
      tags.add('side_plots');
      priority = 10;
    }
    if (lowerTitle.includes('gene lock') || lowerTitle.includes('khóa gen')) {
      tags.add('gene_lock');
      tags.add('evolution');
    }
    if (lowerTitle.includes('disclosure') || lowerTitle.includes('che giấu') || lowerTitle.includes('identity')) {
      tags.add('god_concealment');
      tags.add('native_cover');
      priority = 10;
    }
  } else if (lowerFile.includes('canon-and-world')) {
    tags.add('movie_canon');
    tags.add('world_reality');
    priority = 9;
    type = 'world_lore';

    if (lowerTitle.includes('native') || lowerTitle.includes('bản địa')) {
      tags.add('native_separation');
      priority = 10;
    }
    if (lowerTitle.includes('source') || lowerTitle.includes('entry point')) {
      tags.add('canon_entry_point');
    }
  } else if (lowerFile.includes('instruction')) {
    tags.add('dm_instructions');
    tags.add('supreme_principles');
    priority = 9;

    if (lowerTitle.includes('survival') || lowerTitle.includes('sinh tồn')) {
      tags.add('survival_first');
      priority = 10;
    }
    if (lowerTitle.includes('plot armor') || lowerTitle.includes('hào quang')) {
      tags.add('no_plot_armor');
      priority = 10;
    }
  } else if (lowerFile.includes('writing')) {
    tags.add('writing_sensory');
    tags.add('literary_style');
    priority = 9;

    if (lowerTitle.includes('never narrate') || lowerTitle.includes('mô tả')) {
      tags.add('describe_never_narrate');
    }
    if (lowerTitle.includes('question') || lowerTitle.includes('câu hỏi')) {
      tags.add('no_ending_questions');
      priority = 10;
    }
  } else if (lowerFile.includes('gameplay-loop')) {
    tags.add('gameplay_loop');
    tags.add('causality');
    priority = 8;
    type = 'mechanic';
  } else if (lowerFile.includes('shop')) {
    tags.add('god_shop');
    tags.add('enhancements');
    priority = 8;
    type = 'mechanic';

    if (lowerTitle.includes('rank floor') || lowerTitle.includes('sàn điểm')) {
      tags.add('rank_floors');
      priority = 9;
    }
  }

  return { type, tags: Array.from(tags), priority };
}

/**
 * Generates stable IDs for legacy chunks.
 */
function createChunkId(filename: string, index: number, title: string): string {
  const baseName = filename.replace(/\.(txt|md)$/i, '').toLowerCase().replace(/[^a-z0-9]/g, '_');
  const titleSlug = normalize(title).replace(/\s+/g, '_').slice(0, 24);
  return `legacy_${baseName}_${index}_${titleSlug}`.replace(/_+/g, '_');
}

/**
 * Loads and parses all legacy files in /docs/legacy-reference-not-for-runtime into structured chunks.
 */
export function loadLegacyKnowledgeBase(): RagChunk[] {
  if (cachedLegacyChunks) {
    return cachedLegacyChunks;
  }

  const legacyDir = path.resolve(process.cwd(), 'docs', 'legacy-reference-not-for-runtime');
  if (!fs.existsSync(legacyDir)) {
    console.warn(`[LegacyRagKnowledge] Directory ${legacyDir} not found.`);
    cachedLegacyChunks = [];
    return [];
  }

  const files = fs.readdirSync(legacyDir);
  const chunks: RagChunk[] = [];

  for (const file of files) {
    const fullPath = path.join(legacyDir, file);
    if (!fs.statSync(fullPath).isFile()) continue;

    const sections = parseRawSections(fullPath, file);
    sections.forEach((sec, idx) => {
      const { type, tags, priority } = classifySection(file, sec.title, sec.content);
      const entities = extractEntities(sec.content, sec.title);
      const chunkId = createChunkId(file, idx + 1, sec.title);
      const graphEdges = assignGraphEdges(chunkId, tags, entities);

      chunks.push({
        id: chunkId,
        title: sec.title,
        text: sec.content,
        type,
        tags,
        entities,
        worldId: 'global',
        priority,
        isHardRule: priority >= 9,
        tokenEstimate: Math.ceil(sec.content.length / 3.6),
        updatedAt: new Date().toISOString(),
        graphEdges,
        sourceFile: file,
      });
    });
  }

  // Cross-link chunks sharing 2+ entities if no edges exist yet
  for (let i = 0; i < chunks.length; i++) {
    const c1 = chunks[i];
    if (!c1.graphEdges) c1.graphEdges = [];

    for (let j = 0; j < chunks.length; j++) {
      if (i === j) continue;
      const c2 = chunks[j];
      const sharedEntities = c1.entities.filter((e) => c2.entities.includes(e));

      if (sharedEntities.length >= 2 && !c1.graphEdges.some((e) => e.targetId === c2.id)) {
        c1.graphEdges.push({
          targetId: c2.id,
          relation: 'relates_to',
          weight: Math.min(0.85, 0.5 + sharedEntities.length * 0.1),
        });
      }
    }
  }

  cachedLegacyChunks = chunks;
  console.log(`[LegacyRagKnowledge] Successfully ingested ${chunks.length} structured chunks from ${legacyDir}`);
  return cachedLegacyChunks;
}

/**
 * Builds and returns the GraphRAG adjacency graph and inverted entity/tag indexes.
 */
export function getKnowledgeGraph(): KnowledgeGraph {
  if (cachedKnowledgeGraph) {
    return cachedKnowledgeGraph;
  }

  const chunks = loadLegacyKnowledgeBase();
  const nodes = new Map<string, RagChunk>();
  const edges = new Map<string, RagGraphEdge[]>();
  const entityIndex = new Map<string, Set<string>>();
  const tagIndex = new Map<string, Set<string>>();

  for (const chunk of chunks) {
    nodes.set(chunk.id, chunk);
    edges.set(chunk.id, chunk.graphEdges || []);

    for (const entity of chunk.entities) {
      if (!entityIndex.has(entity)) {
        entityIndex.set(entity, new Set());
      }
      entityIndex.get(entity)!.add(chunk.id);
    }

    for (const tag of chunk.tags) {
      if (!tagIndex.has(tag)) {
        tagIndex.set(tag, new Set());
      }
      tagIndex.get(tag)!.add(chunk.id);
    }
  }

  cachedKnowledgeGraph = {
    nodes,
    edges,
    entityIndex,
    tagIndex,
  };

  return cachedKnowledgeGraph;
}
