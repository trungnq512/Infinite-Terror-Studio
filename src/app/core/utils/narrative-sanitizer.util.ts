export interface ParsedSystemTag {
  tagType: string;
  raw: string;
  parsed?: {
    attribute?: string;
    value?: number;
    delta?: number;
    itemName?: string;
    quantity?: number;
    source?: string;
    category?: string;
    description?: string;
    points?: number;
    sidePlot?: string;
    title?: string;
    id?: string;
    status?: string;
    [key: string]: any;
  };
}

export interface ExtractedAIMemoryResult {
  cleanNarrative: string;
  hasLeak: boolean;
  extractedMemory?: {
    npcIntent?: any;
    ideas?: any;
    newElements?: any;
    majorChanges?: any;
    tags?: ParsedSystemTag[];
    rawJsonBlocks?: string[];
  };
}

export class NarrativeSanitizerUtil {
  private static readonly BANNED_TERMS_PATTERNS = [
    /\b(game|trò chơi|chế độ game|hệ thống UI|UI|Game Master|Người chơi|giao diện|thanh chỉ số)\b/gi,
  ];

  /**
   * Detects whether the given text contains any leaked AI internal metadata,
   * JSON structures, or system bracketed tags.
   */
  public static detectAIMemoryLeaks(text: string): boolean {
    if (!text || typeof text !== 'string') return false;

    // Check bracketed memory tags
    if (/\[(?:AI_MEMORY|STAT_CHANGE|INVENTORY_ADD|INVENTORY_REMOVE|CURRENCY_CHANGE|CODEX_NEW|CODEX_UPDATE|LORD_GOD|CHỦ THẦN|THÔNG BÁO CHỦ THẦN)[:\s]/i.test(text)) {
      return true;
    }

    // Check JSON-like structures containing internal planning fields
    if (/\{[\s\S]*?"(?:npcIntent|ideas|newElements|majorChanges)"[\s\S]*?\}/.test(text)) {
      return true;
    }

    // Check raw unquoted planning blocks (e.g. ideas: { world: ..., psych: ... })
    if (/\b(?:npcIntent|ideas)\s*:\s*\{/i.test(text)) {
      return true;
    }

    // Check leaked Canon v6 God System Shop spec outlines inside narrative prose
    if (/^(?:•|\-|\*)\s*(?:Nguồn\s*\/\s*Continuity|Rank\s*Floor|Phụ\s*tuyến\s*yêu\s*cầu|Đánh\s*giá\s*đa\s*dụng|Nguồn\s*năng\s*lượng\s*&\s*Điều\s*kiện\s*vận\s*hành|System-derived\s*\/\s*Derivation\s*Ledger)\s*:/im.test(text)) {
      return true;
    }

    return false;
  }

  /**
   * Safely extracts any leaked AI memory data, system tags, or planning JSON
   * from the narrative text, returning both the clean prose and the structured memory.
   */
  public static extractLeakedAIMemory(narrative: string): ExtractedAIMemoryResult {
    if (!narrative || typeof narrative !== 'string') {
      return { cleanNarrative: '', hasLeak: false };
    }

    let clean = narrative;
    let hasLeak = false;
    const extractedMemory: NonNullable<ExtractedAIMemoryResult['extractedMemory']> = {};

    // 1. Extract and remove JSON metadata blocks (e.g. { "npcIntent": ..., "ideas": ... })
    const jsonBlockRegex = /\{[^{}]*?"(?:npcIntent|ideas|newElements|majorChanges)"[^{}]*?(?:\{[^{}]*\}[^{}]*?)*\}/g;
    const matchedJsonBlocks = clean.match(jsonBlockRegex);
    if (matchedJsonBlocks && matchedJsonBlocks.length > 0) {
      hasLeak = true;
      extractedMemory.rawJsonBlocks = [];
      for (const block of matchedJsonBlocks) {
        extractedMemory.rawJsonBlocks.push(block);
        try {
          const parsed = JSON.parse(block);
          if (parsed.npcIntent) extractedMemory.npcIntent = parsed.npcIntent;
          if (parsed.ideas) extractedMemory.ideas = parsed.ideas;
          if (parsed.newElements) extractedMemory.newElements = parsed.newElements;
          if (parsed.majorChanges) extractedMemory.majorChanges = parsed.majorChanges;
        } catch {
          // Attempt lenient regex extraction of sub-fields if JSON is slightly malformed
          const intentMatch = block.match(/"npcIntent"\s*:\s*"([^"]+)"/);
          if (intentMatch) extractedMemory.npcIntent = intentMatch[1];
        }
        clean = clean.replace(block, '');
      }
    }

    // 2. Extract and remove [AI_MEMORY: ...] blocks
    const aiMemoryRegex = /\[AI_MEMORY:\s*([\s\S]*?)\]/gi;
    let memoryMatch: RegExpExecArray | null;
    while ((memoryMatch = aiMemoryRegex.exec(clean)) !== null) {
      hasLeak = true;
      const memContent = memoryMatch[1].trim();
      try {
        const parsed = JSON.parse(memContent);
        Object.assign(extractedMemory, parsed);
      } catch {
        if (!extractedMemory.ideas) extractedMemory.ideas = {};
        extractedMemory.ideas.rawMemory = memContent;
      }
    }
    clean = clean.replace(/\[AI_MEMORY:\s*[\s\S]*?\]/gi, '');

    // Also strip unclosed [AI_MEMORY: at the very end of text
    clean = clean.replace(/\[AI_MEMORY:\s*[\s\S]*$/gi, '');

    // 3. Extract and remove system action tags: [STAT_CHANGE: ...], [INVENTORY_ADD: ...], etc.
    const tags = this.extractAllTags(clean);
    if (tags.length > 0) {
      hasLeak = true;
      extractedMemory.tags = tags;
      for (const tag of tags) {
        clean = clean.replace(tag.raw, '');
      }
    }

    // 4. Strip any leaked Lord God or System Announcements in prose
    clean = clean.replace(/\[(?:THÔNG BÁO CHỦ THẦN|CHỦ THẦN|LORD_GOD|GOD_SYSTEM)[:\s][\s\S]*?\]/gi, '');

    // 5. Strip any leaked God System Shop Canon v6 specification dumps from narrative prose
    const shopSpecLineRx = /^\s*(?:•|\-|\*|▪)?\s*(?:Tên|Nguồn\s*\/\s*Continuity|Phân\s*loại|Rank\s*Floor|Rank|Giá|Phụ\s*tuyến\s*yêu\s*cầu|Đánh\s*giá\s*đa\s*dụng|Progression\s*\/\s*Tiền\s*đề|Tố\s*chất\s*tác\s*động|Chức\s*năng\s*công\s*khai|Nguồn\s*năng\s*lượng\s*&\s*Điều\s*kiện\s*vận\s*hành|Tương\s*tác\s*\/\s*Giới\s*hạn|System-derived\s*\/\s*Derivation\s*Ledger)\s*:.*$/gim;
    if (shopSpecLineRx.test(clean)) {
      hasLeak = true;
      clean = clean.replace(shopSpecLineRx, '');
      clean = clean.replace(/^\s*\[[^\]]+\[(?:CANON|SYSTEM-DERIVED)\]\s*\]\s*$/gim, '');
      clean = clean.replace(/^\s*\[[^\]]+\s+(?:CANON|SYSTEM-DERIVED)\]\s*$/gim, '');
    }

    // Final cleanup of extra whitespace left by removals
    clean = clean.replace(/\n{3,}/g, '\n\n').trim();

    return {
      cleanNarrative: clean,
      hasLeak,
      extractedMemory: hasLeak ? extractedMemory : undefined,
    };
  }

  /**
   * Parses all structured system tags found within the text without requiring an LLM call.
   */
  public static extractAllTags(text: string): ParsedSystemTag[] {
    if (!text) return [];
    const tagRegex = /\[(STAT_CHANGE|CURRENCY_CHANGE|INVENTORY_ADD|INVENTORY_REMOVE|CODEX_NEW|CODEX_UPDATE|MISSION_UPDATE|QUEST_UPDATE)[:\s]([\s\S]*?)\]/gi;
    const results: ParsedSystemTag[] = [];
    let match: RegExpExecArray | null;

    while ((match = tagRegex.exec(text)) !== null) {
      const tagType = match[1].toUpperCase();
      const content = match[2].trim();
      const parsed = this.parseTagContent(tagType, content);
      results.push({
        tagType,
        raw: match[0],
        parsed,
      });
    }

    return results;
  }

  /**
   * Robust tag content parser handling single, double, unquoted strings,
   * negative numbers, and delta values (+10, -5).
   */
  private static parseTagContent(tagType: string, content: string): ParsedSystemTag['parsed'] {
    const parsed: NonNullable<ParsedSystemTag['parsed']> = {};

    switch (tagType) {
      case 'STAT_CHANGE': {
        // Examples: [STAT_CHANGE: muscleStrength +2], [STAT_CHANGE: "cellVitality" -3], [STAT_CHANGE: fatigue: -15]
        const match = content.match(/["']?([a-zA-Z0-9_]+)["']?\s*[:=,\s]\s*([+-]?\d+)/);
        if (match) {
          parsed.attribute = match[1];
          parsed.delta = parseInt(match[2], 10);
          parsed.value = parsed.delta;
        }
        break;
      }
      case 'CURRENCY_CHANGE': {
        // Examples: [CURRENCY_CHANGE: points: 500, sidePlot: "1 Cấp D"], [CURRENCY_CHANGE: +1000]
        const pointsMatch = content.match(/(?:points?|điểm(?: thưởng)?)\s*[:=,\s]\s*([+-]?\d+)/i) || content.match(/([+-]?\d+)\s*(?:points|điểm)/i);
        if (pointsMatch) {
          parsed.points = parseInt(pointsMatch[1], 10);
        } else {
          const directNumber = content.match(/^[+-]?\d+$/);
          if (directNumber) parsed.points = parseInt(directNumber[0], 10);
        }

        const sidePlotMatch = content.match(/(?:sidePlot|chi tiết phụ tuyến|phụ tuyến)\s*[:=,\s]\s*["']?([^,"'\]]+)["']?/i);
        if (sidePlotMatch) {
          parsed.sidePlot = sidePlotMatch[1].trim();
        }
        break;
      }
      case 'INVENTORY_ADD': {
        // Examples: [INVENTORY_ADD: "Băng gạc y tế", quantity: 2, desc: "..."], [INVENTORY_ADD: Dao găm]
        const nameMatch = content.match(/^["']([^"']+)["']/) || content.match(/^(?:name[:=\s]+)?["']?([^,;:\n\]]+)["']?/i);
        if (nameMatch) {
          parsed.itemName = nameMatch[1].trim();
        }
        const qtyMatch = content.match(/(?:quantity|sl|số lượng)\s*[:=,\s]\s*(\d+)/i);
        parsed.quantity = qtyMatch ? parseInt(qtyMatch[1], 10) : 1;

        const descMatch = content.match(/(?:description|desc|mô tả)\s*[:=,\s]\s*["']?([^"']+)["']?/i);
        if (descMatch) parsed.description = descMatch[1].trim();
        break;
      }
      case 'INVENTORY_REMOVE': {
        // Examples: [INVENTORY_REMOVE: "Đạn súng lục", quantity: 3], [INVENTORY_REMOVE: Bật lửa ga]
        const nameMatch = content.match(/^["']([^"']+)["']/) || content.match(/^(?:name[:=\s]+)?["']?([^,;:\n\]]+)["']?/i);
        if (nameMatch) {
          parsed.itemName = nameMatch[1].trim();
        }
        const qtyMatch = content.match(/(?:quantity|sl|số lượng)\s*[:=,\s]\s*(\d+)/i);
        parsed.quantity = qtyMatch ? parseInt(qtyMatch[1], 10) : 1;
        break;
      }
      case 'CODEX_NEW':
      case 'CODEX_UPDATE': {
        // Examples: [CODEX_NEW: title: "Licker", category: "monster", description: "..."]
        const titleMatch = content.match(/(?:title|tên|name)\s*[:=,\s]\s*["']?([^,"'\n]+)["']?/i) || content.match(/^["']?([^,"'\n]+)["']?/);
        if (titleMatch) parsed.title = titleMatch[1].trim();

        const catMatch = content.match(/(?:category|loại|kind)\s*[:=,\s]\s*["']?([^,"'\n]+)["']?/i);
        if (catMatch) parsed.category = catMatch[1].trim();

        const descMatch = content.match(/(?:description|desc|mô tả)\s*[:=,\s]\s*["']?([^"']+)["']?/i);
        if (descMatch) parsed.description = descMatch[1].trim();
        break;
      }
      case 'MISSION_UPDATE':
      case 'QUEST_UPDATE': {
        // Examples: [MISSION_UPDATE: id: "m_main", status: "completed"]
        const idMatch = content.match(/(?:id|missionId)\s*[:=,\s]\s*["']?([^,"'\n]+)["']?/i);
        if (idMatch) parsed.id = idMatch[1].trim();

        const statusMatch = content.match(/(?:status|trạng thái)\s*[:=,\s]\s*["']?([^,"'\n]+)["']?/i);
        if (statusMatch) parsed.status = statusMatch[1].trim();
        break;
      }
      default: {
        parsed.rawContent = content;
      }
    }

    return parsed;
  }

  /**
   * Main sanitization pipeline for storytelling prose.
   * Cleans JSON blocks, strips memory leaks, cleans repetitive openings, and enforces open-scene protocol.
   */
  public static sanitizeProse(narrative: string, previousNarrativeEnding?: string): string {
    if (!narrative) return '';
    let cleaned = typeof narrative === 'string' ? narrative.trim() : String(narrative);

    // 0. Unwrap JSON string if the narrative itself is or contains a JSON object string (e.g. {"narrative": "..."})
    const codeBlockMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
    const candidateJson = codeBlockMatch ? codeBlockMatch[1].trim() : cleaned;

    const firstBrace = candidateJson.indexOf('{');
    const lastBrace = candidateJson.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      const jsonCandidate = candidateJson.substring(firstBrace, lastBrace + 1);
      try {
        const parsed = JSON.parse(jsonCandidate);
        if (parsed && typeof parsed === 'object') {
          let inner = parsed.narrative || parsed.story || parsed.prose || parsed.content || parsed.openingNarrative || parsed.opening || parsed.text || parsed.narrativeText;
          if (!inner) {
            for (const k of Object.keys(parsed)) {
              if (typeof parsed[k] === 'string' && parsed[k].length > 50 && k !== 'godSystemAnnouncement' && k !== 'lordGodAnnouncement') {
                inner = parsed[k];
                break;
              }
            }
          }
          if (inner && typeof inner === 'string') {
            cleaned = inner.trim();
          }
        }
      } catch {
        const match = jsonCandidate.match(/"(?:narrative|story|prose|content|openingNarrative|text)"\s*:\s*"((?:[^"\\]|\\.)*)"/);
        if (match && match[1]) {
          try {
            cleaned = JSON.parse(`"${match[1]}"`);
          } catch {
            cleaned = match[1].replace(/\\n/g, '\n').replace(/\\"/g, '"');
          }
        }
      }
    }

    // 1. Clean JSON markdown codeblocks if accidentally included
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();

    // 2. Extract and remove all leaked AI memory, JSON objects, and mechanical tags
    const extractResult = this.extractLeakedAIMemory(cleaned);
    cleaned = extractResult.cleanNarrative;

    // 3. Remove banned meta-game terms if present in prose (game, UI, Game Master...)
    for (const pattern of this.BANNED_TERMS_PATTERNS) {
      cleaned = cleaned.replace(pattern, '');
    }

    // 4. Anti-repetition & story continuation: clean repetitive recap openings
    cleaned = this.cleanRepetitiveStart(cleaned, previousNarrativeEnding);

    // 5. Enforce Open Scene Protocol: remove trailing questions or prompts
    cleaned = this.removeEndingQuestions(cleaned);

    return cleaned.trim();
  }

  /**
   * Anti-Repetition filter:
   * Strips generic recap starters ("Ở lượt trước...", "Tiếp tục diễn biến...") and prevents
   * the narrative from verbatim repeating the closing sentence of the previous turn.
   */
  public static cleanRepetitiveStart(narrative: string, previousNarrativeEnding?: string): string {
    if (!narrative) return '';
    let cleaned = narrative.trim();

    // Strip generic filler opening clauses that signal summary loops
    const recapStarters = [
      /^(?:Ở|Tại)\s+lượt\s+(?:trước|vừa qua|vừa rồi)[^,.:\n]*[,.:]\s*/i,
      /^(?:Tiếp tục|Nối tiếp)\s+(?:câu chuyện|diễn biến|tình tiết|hành động)[^,.:\n]*[,.:]\s*/i,
      /^(?:Như đã|Theo như)\s+(?:biết|mô tả|thấy ở trên)[^,.:\n]*[,.:]\s*/i,
      /^(?:Tóm lại|Nhắc lại|Recap)[^,.:\n]*[,.:]\s*/i,
    ];

    for (const starter of recapStarters) {
      cleaned = cleaned.replace(starter, '');
    }

    // If previous turn's closing snippet is supplied, ensure the new turn does not start with it
    if (previousNarrativeEnding && previousNarrativeEnding.trim().length > 15) {
      const prevTrimmed = previousNarrativeEnding.trim();
      const prevSentences = prevTrimmed.split(/[.!?]+/).map(s => s.trim()).filter(s => s.length > 10);
      const lastSentence = prevSentences[prevSentences.length - 1];

      if (lastSentence && cleaned.startsWith(lastSentence)) {
        cleaned = cleaned.substring(lastSentence.length).replace(/^[.!?,;\s]+/, '').trim();
      }
    }

    return cleaned;
  }

  /**
   * Enforces the contract rule: NO questions at the end of the narrative story or response.
   * Replaces ending questions with a dramatic, open-ended sentence or trims them cleanly.
   */
  public static removeEndingQuestions(text: string): string {
    if (!text) return '';
    let cleaned = text.trim();

    // Loop to remove trailing lines or sentences that end with a question mark
    let maxPasses = 5;
    while (maxPasses > 0) {
      const initial = cleaned;

      // Remove standalone question paragraphs/lines at the end
      cleaned = cleaned.replace(/\n\s*[^.\n!?]*\?\s*$/i, '').trim();

      // Remove trailing question phrases like "Bạn sẽ làm gì tiếp theo?", "Liệu bạn có...", "Bạn chọn làm gì?" at the end of the narrative
      cleaned = cleaned.replace(/(?:[\.\!\?]\s*|\n|^)(?:Bạn|Nó|Họ|Ai|Liệu|Hành động|Quyết định|Lựa chọn)[^.\n!?]*\?\s*$/i, (match) => {
        // Keep sentence ending if present before the question
        if (match.startsWith('.') || match.startsWith('!')) {
          return match.charAt(0);
        }
        return '';
      }).trim();

      // Remove any trailing question sentence ending with '?'
      cleaned = cleaned.replace(/\s*[^.\n!?]+\?\s*$/i, '').trim();

      if (cleaned === initial) break;
      maxPasses--;
    }

    // Safety check: if there is still a trailing '?', convert it or trim it
    if (cleaned.endsWith('?')) {
      cleaned = cleaned.slice(0, -1).trim();
      if (cleaned && !/[.!]$/.test(cleaned)) {
        cleaned += '.';
      }
    }

    return cleaned;
  }
}
