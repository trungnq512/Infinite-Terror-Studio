import { CampaignSnapshot } from '../../types.js';

export interface NpcKnowledgeBoundary {
  npcId: string;
  npcName: string;
  coPresenceStatus: 'present_with_player' | 'separated_nearby' | 'different_location' | 'unaware';
  location: string;
  observedEvents: string[];
  knownPlayerFacts: string[];
  forbiddenKnowledge: string[];
  informationHorizon: string;
}

export interface CharacterMatrix {
  npcs: Record<string, NpcKnowledgeBoundary>;
  sharedTeamKnowledge: string[];
  confidentialPlayerKnowledge: string[];
  unwitnessedPlayerActions: string[];
}

export interface BoundaryValidationIssue {
  npcId: string;
  npcName: string;
  leakedConcept: string;
  reason: string;
  severity: 'warning' | 'critical';
}

export class CharacterInformationBoundaryService {
  /**
   * Computes the information boundaries for all NPCs in the campaign based on the current scene context.
   */
  public static computeBoundaries(
    campaign: CampaignSnapshot,
    actionText?: string,
    currentLocation?: string,
  ): CharacterMatrix {
    const sceneLocation = currentLocation || campaign.sidebar?.sceneContext?.locationLabel || 'Hiện trường';
    const npcs = campaign.npcs || [];
    const npcBoundaries: Record<string, NpcKnowledgeBoundary> = {};

    const sharedTeamKnowledge = [
      'Nhiệm vụ chính do Chủ Thần ban bố cho cả đội.',
      `Vị trí hiện tại của đội: ${sceneLocation}`,
      'Thời gian đếm ngược hoặc áp lực sinh tồn trực tiếp mà mắt thường quan sát được.',
    ];

    const confidentialPlayerKnowledge = [
      'Bảng chỉ số thuộc tính cá nhân (Trí lực, Thể lực, Tế bào...).',
      'Điểm thưởng và Chi tiết phụ tuyến tích lũy riêng của người chơi.',
      'Toàn bộ trang bị cất giấu trong Túi đồ mà chưa từng rút ra trước mặt NPC.',
      'Kế hoạch/suy nghĩ thầm kín trong đầu người chơi nếu không nói ra thành lời.',
      'Diễn biến các tập sau của bộ phim (nếu người chơi xem từ thế giới thực mà chưa tiết lộ).',
    ];

    const unwitnessedPlayerActions: string[] = [];

    // Analyze action to check if it's stealthy or separated
    const lowerAction = (actionText || '').toLowerCase();
    const isStealthOrSolo = /lén|bí mật|tách đội|đi một mình|giấu|thì thầm|trong đầu|suy nghĩ/i.test(lowerAction);

    for (const npc of npcs) {
      const isGuide = /dẫn đường|sẹo|cựu binh/i.test(npc.npcName || '') || npc.npcId === 'squad_1' || npc.npcId === 'guide';
      
      // Determine co-presence status
      let coPresence: NpcKnowledgeBoundary['coPresenceStatus'] = 'present_with_player';
      if (npc.status === 'separated' || npc.status === 'injured') {
        coPresence = npc.status === 'separated' ? 'separated_nearby' : 'present_with_player';
      }

      const forbidden: string[] = [
        'Không biết số điểm thưởng hay chi tiết phụ tuyến của người chơi.',
        'Không biết các vật phẩm người chơi chưa từng lấy ra sử dụng trước mặt họ.',
      ];

      if (!isGuide) {
        forbidden.push('Không biết quy tắc nâng cao của Không gian Chủ Thần (trừ khi được cựu binh giải thích).');
        forbidden.push('Không biết về thân phận "người phục chế" hay bí mật sâu kín của cựu binh.');
      }

      if (isStealthOrSolo) {
        forbidden.push('Không chứng kiến hành động lén lút/đơn độc của người chơi ở lượt này.');
      }

      const known: string[] = [
        `Diện mạo, quần áo và vũ khí người chơi đang cầm trên tay.`,
        `Lời nói trực tiếp của người chơi tại ${sceneLocation}.`,
      ];

      if (isGuide) {
        known.push('Quy tắc cơ bản của Luân Hồi: cần điểm thưởng để sống sót, cái chết ở đây là thật.');
        known.push('Kinh nghiệm sinh tồn qua 2-3 thế giới phim trước đó.');
      }

      npcBoundaries[npc.npcId] = {
        npcId: npc.npcId,
        npcName: npc.npcName || 'NPC',
        coPresenceStatus: coPresence,
        location: sceneLocation,
        observedEvents: [
          `Đang cùng có mặt tại ${sceneLocation}.`,
          `Quan sát trực tiếp phản ứng của người chơi và môi trường xung quanh.`,
        ],
        knownPlayerFacts: known,
        forbiddenKnowledge: forbidden,
        informationHorizon: isGuide
          ? 'Cựu binh dày dạn kinh nghiệm, biết quy tắc cơ bản nhưng không biết chỉ số ngầm hay hành động giấu kín của người chơi.'
          : 'Tân binh/NPC bản địa, chỉ biết những gì nghe tận tai, thấy tận mắt tại hiện trường.',
      };
    }

    return {
      npcs: npcBoundaries,
      sharedTeamKnowledge,
      confidentialPlayerKnowledge,
      unwitnessedPlayerActions,
    };
  }

  /**
   * Validates if the drafted narrative prose contains NPC actions or dialogues that violate their information boundaries.
   */
  public static validateBoundaryInProse(
    prose: string,
    matrix: CharacterMatrix,
  ): BoundaryValidationIssue[] {
    const issues: BoundaryValidationIssue[] = [];
    const lowerProse = prose.toLowerCase();

    for (const [npcId, boundary] of Object.entries(matrix.npcs)) {
      const npcNameLower = boundary.npcName.toLowerCase();
      if (!lowerProse.includes(npcNameLower)) continue;

      // 1. Check if NPC speaks or acts as if they know player's private stats / reward points
      const pointLeaks = ['điểm thưởng của bạn', 'điểm thưởng của cậu', 'mua trong chủ thần', 'xem bảng thuộc tính'];
      for (const leak of pointLeaks) {
        if (lowerProse.includes(leak) && lowerProse.includes(npcNameLower)) {
          issues.push({
            npcId,
            npcName: boundary.npcName,
            leakedConcept: leak,
            reason: `NPC "${boundary.npcName}" nói hoặc hành xử như thể biết điểm thưởng/thuộc tính bí mật của người chơi.`,
            severity: 'critical',
          });
        }
      }

      // 2. Check if newbie knows veteran's reconstruction secret
      const isGuide = /dẫn đường|sẹo|cựu binh/i.test(boundary.npcName);
      if (!isGuide) {
        const secretLeaks = ['bản phục chế', 'người nhân bản', 'đội cũ của anh đã chết hết'];
        for (const secret of secretLeaks) {
          if (lowerProse.includes(secret) && lowerProse.includes(npcNameLower)) {
            issues.push({
              npcId,
              npcName: boundary.npcName,
              leakedConcept: secret,
              reason: `Tân binh/NPC "${boundary.npcName}" biết bí mật cấm kỵ về thân phận phục chế của cựu binh.`,
              severity: 'critical',
            });
          }
        }
      }

      // 3. Check if separated NPC acts as if they are co-present
      if (boundary.coPresenceStatus === 'separated_nearby' || boundary.coPresenceStatus === 'different_location') {
        const directActionPatterns = [
          `${npcNameLower} vỗ vai`,
          `${npcNameLower} đỡ lấy`,
          `${npcNameLower} đứng ngay bên cạnh`,
          `${npcNameLower} lập tức đưa tay`,
        ];
        for (const pattern of directActionPatterns) {
          if (lowerProse.includes(pattern)) {
            issues.push({
              npcId,
              npcName: boundary.npcName,
              leakedConcept: pattern,
              reason: `NPC "${boundary.npcName}" đang ở trạng thái tách đội nhưng lại có hành động tương tác vật lý trực tiếp trong cảnh.`,
              severity: 'warning',
            });
          }
        }
      }
    }

    return issues;
  }

  /**
   * Formats the character information boundary into prompt instructions for the Narrative Writer.
   */
  public static formatPromptDirective(matrix: CharacterMatrix): string {
    const lines: string[] = [
      '[BIÊN GIỚI TRI THỨC NPC (CHARACTER INFORMATION BOUNDARY) - BẮT BUỘC TUÂN THỦ]:',
      '- NGUYÊN TẮC: NPC không phải cỗ máy biết hết (Không Omniscient). NPC chỉ phản ứng dựa trên những gì họ tận mắt thấy, tận tai nghe tại vị trí của họ.',
      '- THÔNG TIN BẢO MẬT CỦA NGƯỜI CHƠI (NPC KHÔNG ĐƯỢC BIẾT):',
      ...matrix.confidentialPlayerKnowledge.map((fact) => `  * ${fact}`),
      '- BIÊN GIỚI TRI THỨC TỪNG NPC TRONG CẢNH:',
    ];

    for (const boundary of Object.values(matrix.npcs)) {
      lines.push(
        `  • [${boundary.npcName}] (${boundary.coPresenceStatus}): ${boundary.informationHorizon}`,
      );
      if (boundary.forbiddenKnowledge.length > 0) {
        lines.push(`    - Cấm biết: ${boundary.forbiddenKnowledge.slice(0, 2).join('; ')}`);
      }
    }

    return lines.join('\n');
  }
}
