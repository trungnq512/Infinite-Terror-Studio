import { GodSystemNotificationService } from '../services/god-system-notification.service.js';

export interface ParsedNarrativePart {
  type: 'text' | 'codex' | 'notification' | 'dialog' | 'lord-god-announcement';
  content: string;
  formattedHtml: string;
  entry?: any;
}

export interface ParsedNarrativeItem {
  id?: string;
  eventSeq: number;
  playerAction?: string;
  narrative: string;
  narrativeBeats?: string[];
  godSystemAnnouncement?: string | null;
  lordGodAnnouncement?: string | null;
  parsedText: ParsedNarrativePart[];
  conciseSummary?: string | null;
  [key: string]: any;
}

export interface CodexAliasTarget {
  name: string;
  entry: any;
}

/**
 * NarrativeCacheUtil
 * 
 * Provides high-performance O(1) incremental caching for story turns,
 * pre-computing tokenization and markdown formatting so change detection
 * loops never execute regex or string parsing in templates.
 */
export class NarrativeCacheUtil {
  private static parsedCache = new Map<string, ParsedNarrativeItem>();

  public static clearCache(): void {
    this.parsedCache.clear();
  }

  public static invalidateTurn(eventSeq: number): void {
    for (const key of this.parsedCache.keys()) {
      if (key.startsWith(`seq_${eventSeq}_`)) {
        this.parsedCache.delete(key);
      }
    }
  }

  /**
   * Pre-formats Markdown to safe HTML once during parse time.
   */
  public static formatMarkdown(text: string): string {
    if (!text) return '';
    const normalizedText = typeof text === 'string' ? text.normalize('NFC') : String(text);

    let html = normalizedText
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

    // Bold & Italic combined: ***text*** or ___text___
    html = html.replace(/(\*\*\*|___)(.*?)\1/g, '<strong class="font-bold italic text-amber-300">$2</strong>');

    // Bold: **text** or __text__
    html = html.replace(/(\*\*|__)(.*?)\1/g, '<strong class="font-bold text-[var(--foreground)]">$2</strong>');

    // Italic (inner thoughts / subtle emphasis): *text* or _text_
    html = html.replace(/(\*|_)(.*?)\1/g, '<em class="italic text-amber-200/90 font-serif">$2</em>');

    // Code: `text`
    html = html.replace(/`(.*?)`/g, '<code class="font-mono text-xs px-1.5 py-0.5 bg-black/40 border border-emerald-500/30 text-emerald-300 rounded font-normal">$1</code>');

    // Strikethrough: ~~text~~
    html = html.replace(/~~(.*?)~~/g, '<del class="line-through opacity-60">$1</del>');

    // Convert newlines to breaks
    html = html.replace(/\n/g, '<br>');

    // Structured Catalog / Inquiry field formatting (Full Canon v6 Schema):
    html = html.replace(
      /(?:<br>|^)(?:•|\-|\*)\s*(Tên|Nguồn \/ Continuity|Nguồn|Phân loại|Rank Floor|Rank|Giá|Phụ tuyến yêu cầu|Đánh giá đa dụng|Progression \/ Tiền đề|Progression|Tố chất tác động|Chức năng công khai|Nguồn năng lượng &amp; Điều kiện vận hành|Energy Requirement|Tương tác \/ Giới hạn|Interaction|System-derived \/ Derivation Ledger|Mô tả|ID nhiệm vụ|Thế giới phim|Thân phận gán ghép|Số lượng thành viên tiểu đội|Mục tiêu|Thời hạn|Phần thưởng|Phạt thất bại|ID|Thưởng|Phạt):\s*(.*?)(?=(?:<br>|$))/gi,
      '<div class="catalog-inquiry-row text-left pl-2 py-0.5 my-0.5 flex items-start gap-1.5 font-mono text-xs"><span class="text-emerald-400 font-bold select-none">▪</span><span class="text-emerald-300 font-semibold min-w-[120px]">$1:</span><span class="text-zinc-200 flex-1">$2</span></div>'
    );

    return html;
  }

  /**
   * Parses an array of raw narrative entries using the cache for already-processed turns.
   */
  public static parseNarrativesList(
    narratives: any[],
    sortedAliases: CodexAliasTarget[],
    codexRegex: RegExp | null,
    characterName?: string,
    npcs?: any[]
  ): ParsedNarrativeItem[] {
    if (!Array.isArray(narratives) || narratives.length === 0) {
      return [];
    }

    const codexSignature = sortedAliases.length;

    return narratives.map((item) => {
      const eventSeq = item.eventSeq || 0;
      const rawText = item.narrative || '';
      const announcement = item.godSystemAnnouncement || item.lordGodAnnouncement || '';
      const action = item.playerAction || '';

      const cacheKey = `seq_${eventSeq}_len_${rawText.length}_act_${action.slice(0, 20)}_ann_${announcement.slice(0, 20)}_cdx_${codexSignature}`;

      const cached = this.parsedCache.get(cacheKey);
      if (cached) {
        return cached;
      }

      const parsed = this.parseSingleNarrative(item, sortedAliases, codexRegex, characterName, npcs);
      this.parsedCache.set(cacheKey, parsed);
      return parsed;
    });
  }

  /**
   * Parses a single turn narrative.
   */
  public static parseSingleNarrative(
    item: any,
    sortedAliases: CodexAliasTarget[],
    codexRegex: RegExp | null,
    characterName?: string,
    npcs?: any[]
  ): ParsedNarrativeItem {
    if (!item.narrative) {
      return {
        ...item,
        parsedText: [{
          type: 'text',
          content: '',
          formattedHtml: ''
        }],
        conciseSummary: null
      };
    }

    let rawText = item.narrative;
    if (typeof rawText === 'string') {
      let trimmed = rawText.trim();
      if (trimmed.startsWith('```')) {
        trimmed = trimmed.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
      }
      if (trimmed.startsWith('{')) {
        try {
          const parsed = JSON.parse(trimmed);
          if (parsed && typeof parsed === 'object') {
            const candidate = parsed.narrative || parsed.story || parsed.prose || parsed.content;
            if (candidate && typeof candidate === 'string') {
              rawText = candidate;
            }
            const ann = GodSystemNotificationService.normalize(parsed);
            if (ann && !item.godSystemAnnouncement && !item.lordGodAnnouncement) {
              item.godSystemAnnouncement = ann;
              item.lordGodAnnouncement = ann;
            }
          }
        } catch {
          const match = trimmed.match(/"(?:narrative|story|prose)"\s*:\s*"((?:[^"\\]|\\.)*)"/);
          if (match && match[1]) {
            try {
              rawText = JSON.parse(`"${match[1]}"`);
            } catch {
              rawText = match[1].replace(/\\n/g, '\n').replace(/\\"/g, '"');
            }
          }
        }
      }
    }

    // Cleanup AI injected markdown links or internal IDs (e.g. [Alice](squad_1) -> Alice)
    rawText = rawText.replace(/\[([^\]]+)\]\((?:squad|world|npc|native)[_a-zA-Z0-9-]+\)/gi, '$1');
    rawText = rawText.replace(/\s*[\[\(](?:squad|world|npc|native)[_a-zA-Z0-9-]+[\]\)]/gi, '');

    const finalParsedParts: ParsedNarrativePart[] = [];

    const processCodexInner = (text: string, type: 'text' | 'dialog') => {
      if (!text) return;
      if (!codexRegex) {
        finalParsedParts.push({
          type,
          content: text,
          formattedHtml: this.formatMarkdown(text)
        });
        return;
      }
      const codexParts = text.split(codexRegex);
      codexParts.forEach((codexPart) => {
        if (!codexPart) return;
        const partLower = codexPart.toLowerCase();
        const found = sortedAliases.find((a) => a.name.toLowerCase() === partLower);
        if (found) {
          finalParsedParts.push({
            type: 'codex',
            content: codexPart,
            formattedHtml: this.formatMarkdown(codexPart),
            entry: found.entry
          });
        } else {
          finalParsedParts.push({
            type,
            content: codexPart,
            formattedHtml: this.formatMarkdown(codexPart)
          });
        }
      });
    };

    const rawLines = rawText.split('\n');
    let currentProseBuffer: string[] = [];

    const flushProseBuffer = () => {
      if (currentProseBuffer.length === 0) return;
      const textBlock = currentProseBuffer.join('\n');
      currentProseBuffer = [];

      const dialogRegex = /("[^"]*"|“[^”]*”|«[^»]*»)/g;
      const dialogParts = textBlock.split(dialogRegex);

      dialogParts.forEach((dialogPart) => {
        if (!dialogPart) return;
        const isQuoted = dialogPart.match(/^("[^"]*"|“[^”]*”|«[^»]*»)$/);
        if (isQuoted) {
          processCodexInner(dialogPart, 'dialog');
        } else {
          processCodexInner(dialogPart, 'text');
        }
      });
    };

    for (let lineIndex = 0; lineIndex < rawLines.length; lineIndex++) {
      const line = rawLines[lineIndex];
      const trimmed = line.trim();

      const isGodNotice = GodSystemNotificationService.isGodNoticeLine(trimmed);

      if (isGodNotice) {
        flushProseBuffer();
        const cleanContent = GodSystemNotificationService.cleanNoticeText(trimmed);
        finalParsedParts.push({
          type: 'lord-god-announcement',
          content: cleanContent,
          formattedHtml: this.formatMarkdown(cleanContent)
        });
      } else {
        currentProseBuffer.push(line);
      }
    }

    flushProseBuffer();

    const announcementData = item.godSystemAnnouncement || item.lordGodAnnouncement;
    if (announcementData) {
      const renderableParts = GodSystemNotificationService.extractRenderableParts(announcementData, finalParsedParts);
      for (const part of renderableParts) {
        finalParsedParts.push({
          type: part.type as any,
          content: part.content,
          formattedHtml: this.formatMarkdown(part.content),
          entry: (part as any).entry
        });
      }
    }

    // Clean character name or NPC names from playerAction if present in header
    let cleanPlayerAction = item.playerAction || '';
    if (cleanPlayerAction && characterName) {
      const escaped = characterName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      cleanPlayerAction = cleanPlayerAction.replace(new RegExp(`^\\s*\\[?${escaped}\\]?\\s*[:\\-–—]?\\s*`, 'i'), '');
    }
    if (cleanPlayerAction && Array.isArray(npcs)) {
      npcs.forEach((npc: any) => {
        if (npc?.npcName) {
          const escaped = npc.npcName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          cleanPlayerAction = cleanPlayerAction.replace(new RegExp(`^\\s*\\[?${escaped}\\]?\\s*[:\\-–—]?\\s*`, 'i'), '');
        }
      });
    }

    return {
      ...item,
      playerAction: cleanPlayerAction,
      parsedText: finalParsedParts,
      conciseSummary: null
    };
  }
}
