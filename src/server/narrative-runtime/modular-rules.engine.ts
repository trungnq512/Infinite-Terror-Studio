import fs from 'fs';
import path from 'path';

export type RuleCategory =
  | 'turn_validation_qa'
  | 'causality_open_scene'
  | 'narrative_enhancement'
  | 'canon_hop_nhat'
  | 'hell_mode'
  | 'stamina_fatigue'
  | 'inventory_ledger'
  | 'npc_agency'
  | 'editor_arbitration'
  | 'rolling_phase'
  | 'general_canon';

export interface ModularRule {
  id: string;
  category: RuleCategory;
  title: string;
  sourceFile: string;
  content: string;
  mustDirectives: string[];
  forbiddenDirectives: string[];
  applicableRoutes?: string[];
  targetPipelineStage: 'all' | 'preflight' | 'simulation' | 'writer' | 'arbiter';
}

export class ModularRulesEngine {
  private static instance: ModularRulesEngine | null = null;
  private rules: ModularRule[] = [];
  private loaded = false;

  static getInstance(): ModularRulesEngine {
    if (!ModularRulesEngine.instance) {
      ModularRulesEngine.instance = new ModularRulesEngine();
      ModularRulesEngine.instance.loadRules();
    }
    return ModularRulesEngine.instance;
  }

  loadRules(): void {
    const rootDocs = path.resolve(process.cwd(), 'docs');
    const runtimeDocs = path.join(rootDocs, 'runtime-docs');
    const legacyDocs = path.join(rootDocs, 'legacy-reference-not-for-runtime');

    const directories = [runtimeDocs, legacyDocs, rootDocs];
    const parsedRules: ModularRule[] = [];

    for (const dir of directories) {
      if (!fs.existsSync(dir)) continue;
      const entries = fs.readdirSync(dir, { withFileTypes: true });

      for (const entry of entries) {
        if (!entry.isFile()) continue;
        const lowerName = entry.name.toLowerCase();
        if (!lowerName.endsWith('.md') && !lowerName.endsWith('.txt')) continue;

        const filePath = path.join(dir, entry.name);
        const relPath = path.relative(process.cwd(), filePath);
        const fileContent = fs.readFileSync(filePath, 'utf-8');
        const extracted = this.parseDocumentToRules(fileContent, entry.name, relPath);
        parsedRules.push(...extracted);
      }
    }

    this.rules = parsedRules;
    this.loaded = true;
  }

  private parseDocumentToRules(content: string, fileName: string, sourcePath: string): ModularRule[] {
    const lines = content.split('\n');
    const rules: ModularRule[] = [];

    let currentHeading = fileName.replace(/\.(md|txt)$/i, '');
    let currentLines: string[] = [];
    let sectionIdx = 0;

    const commitSection = () => {
      const sectionText = currentLines.join('\n').trim();
      if (sectionText.length >= 40) {
        sectionIdx++;
        const category = this.determineCategory(fileName, currentHeading, sectionText);
        const stage = this.determinePipelineStage(category, sectionText);
        const mustDirectives = this.extractDirectives(sectionText, [/BẮT BUỘC/gi, /\bPHẢI\b/gi, /\bMUST\b/gi, /\bBẮT BUỘC PHẢI\b/gi]);
        const forbiddenDirectives = this.extractDirectives(sectionText, [/TUYỆT ĐỐI KHÔNG/gi, /\bCẤM\b/gi, /\bFORBIDDEN\b/gi, /\bKHÔNG ĐƯỢC\b/gi]);
        const applicableRoutes = this.determineRoutes(currentHeading, sectionText);

        const safeId = `rule-${fileName.toLowerCase().replace(/[^a-z0-9]/g, '-')}-${sectionIdx}`;
        rules.push({
          id: safeId,
          category,
          title: currentHeading,
          sourceFile: sourcePath,
          content: sectionText,
          mustDirectives,
          forbiddenDirectives,
          applicableRoutes,
          targetPipelineStage: stage,
        });
      }
      currentLines = [];
    };

    for (const line of lines) {
      if (line.match(/^#{1,4}\s+/)) {
        commitSection();
        currentHeading = line.replace(/^#{1,4}\s+/, '').trim();
      } else {
        currentLines.push(line);
      }
    }
    commitSection();

    return rules;
  }

  private determineCategory(fileName: string, heading: string, text: string): RuleCategory {
    const combined = (fileName + ' ' + heading + ' ' + text).toLowerCase();

    if (combined.includes('turn validation') || combined.includes('preflight') || combined.includes('response qa')) {
      return 'turn_validation_qa';
    }
    if (combined.includes('open scene') || combined.includes('causality') || combined.includes('nguyên nhân')) {
      return 'causality_open_scene';
    }
    if (combined.includes('enhancement') || combined.includes('writing') || combined.includes('văn phong') || combined.includes('prose')) {
      return 'narrative_enhancement';
    }
    if (combined.includes('địa ngục') || combined.includes('hell mode') || combined.includes('sub-boss')) {
      return 'hell_mode';
    }
    if (combined.includes('thể lực') || combined.includes('stamina') || combined.includes('fatigue')) {
      return 'stamina_fatigue';
    }
    if (combined.includes('túi đồ') || combined.includes('inventory') || combined.includes('vật phẩm') || combined.includes('item')) {
      return 'inventory_ledger';
    }
    if (combined.includes('npc') || combined.includes('đồng đội') || combined.includes('tiểu đội') || combined.includes('cựu binh')) {
      return 'npc_agency';
    }
    if (combined.includes('kiểm duyệt') || combined.includes('arbit') || combined.includes('soát lỗi') || combined.includes('logic')) {
      return 'editor_arbitration';
    }
    if (combined.includes('giai đoạn') || combined.includes('hồi') || combined.includes('act') || combined.includes('cao trào') || combined.includes('climax')) {
      return 'rolling_phase';
    }
    if (combined.includes('chủ thần') || combined.includes('canon') || combined.includes('nhiệm vụ') || combined.includes('điểm thưởng')) {
      return 'canon_hop_nhat';
    }
    return 'general_canon';
  }

  private determinePipelineStage(category: RuleCategory, text: string): ModularRule['targetPipelineStage'] {
    const lower = text.toLowerCase();
    if (category === 'editor_arbitration' || lower.includes('arbit') || lower.includes('soát lỗi')) return 'arbiter';
    if (category === 'turn_validation_qa' && (lower.includes('preflight') || lower.includes('prompt không hợp lệ'))) return 'preflight';
    if (category === 'narrative_enhancement' || lower.includes('chấp bút') || lower.includes('lời văn')) return 'writer';
    if (category === 'stamina_fatigue' || category === 'inventory_ledger' || category === 'canon_hop_nhat' || category === 'hell_mode') return 'simulation';
    return 'all';
  }

  private determineRoutes(heading: string, text: string): string[] | undefined {
    const combined = (heading + ' ' + text).toLowerCase();
    const routes: string[] = [];
    if (combined.includes('chiến đấu') || combined.includes('combat') || combined.includes('tấn công')) routes.push('combat');
    if (combined.includes('di chuyển') || combined.includes('move') || combined.includes('chuyển cảnh')) routes.push('move');
    if (combined.includes('vật phẩm') || combined.includes('dùng đồ') || combined.includes('use_item')) routes.push('use_item');
    if (combined.includes('đối thoại') || combined.includes('hội thoại') || combined.includes('dialogue')) routes.push('dialogue');
    if (combined.includes('nghỉ ngơi') || combined.includes('hồi phục') || combined.includes('rest')) routes.push('rest');
    if (combined.includes('nhiệm vụ') || combined.includes('mission')) routes.push('mission');
    return routes.length > 0 ? routes : undefined;
  }

  private extractDirectives(text: string, patterns: RegExp[]): string[] {
    const sentences = text.split(/[.\n;]+/);
    const matched: string[] = [];

    for (const sentence of sentences) {
      const trimmed = sentence.trim();
      if (!trimmed || trimmed.length < 15) continue;
      for (const pattern of patterns) {
        if (pattern.test(trimmed)) {
          matched.push(trimmed);
          break;
        }
      }
    }
    return matched.slice(0, 8);
  }

  getRules(filter?: {
    category?: RuleCategory | RuleCategory[];
    stage?: ModularRule['targetPipelineStage'];
    route?: string;
    isHellMode?: boolean;
  }): ModularRule[] {
    if (!this.loaded) {
      this.loadRules();
    }

    return this.rules.filter((rule) => {
      if (filter?.category) {
        const cats = Array.isArray(filter.category) ? filter.category : [filter.category];
        if (!cats.includes(rule.category)) return false;
      }
      if (filter?.stage && rule.targetPipelineStage !== 'all' && rule.targetPipelineStage !== filter.stage) {
        return false;
      }
      if (filter?.route && rule.applicableRoutes && !rule.applicableRoutes.includes(filter.route)) {
        return false;
      }
      if (filter?.isHellMode === false && rule.category === 'hell_mode') {
        return false;
      }
      return true;
    });
  }

  /** Formats selected modular rules as strict instructional markdown for prompts */
  formatRulesForPrompt(rules: ModularRule[], maxTokensEstimate = 1200): string {
    const formattedBlocks: string[] = [];
    let runningChars = 0;
    const maxChars = maxTokensEstimate * 4;

    for (const rule of rules) {
      const header = `### [LUẬT NGUYÊN TẮC: ${rule.title}]`;
      const directives = [
        ...rule.mustDirectives.map((d) => `- BẮT BUỘC: ${d}`),
        ...rule.forbiddenDirectives.map((d) => `- TUYỆT ĐỐI CẤM: ${d}`),
      ];

      const block = directives.length > 0
        ? `${header}\n${directives.join('\n')}`
        : `${header}\n${rule.content.slice(0, 300)}`;

      if (runningChars + block.length > maxChars) break;
      formattedBlocks.push(block);
      runningChars += block.length;
    }

    return formattedBlocks.join('\n\n');
  }
}
