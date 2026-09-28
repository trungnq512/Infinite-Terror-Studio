export interface NpcSocialState {
  npcId: string;
  name: string;
  trustScore: number; // 0 to 100
  alliance: string;   // e.g. 'Squad Player', 'Local Resistance', 'Neutral Observer', 'Hostile Faction'
  secrets: string[];
  rumors: string[];
  recentActionNote?: string;
}

export interface StoryBeatGoal {
  beatType: 'BEAT_DESPERATE_SURVIVAL' | 'BEAT_UNEXPECTED_BETRAYAL' | 'BEAT_MYSTERIOUS_LORE_DISCOVERY' | 'BEAT_TACTICAL_SACRIFICE' | 'BEAT_SQUAD_BONDING';
  title: string;
  narrativeGoal: string;
  suggestedConflict: string;
}

export interface HybridSimulationPackage {
  npcSocialNetwork: NpcSocialState[];
  selectedStoryBeat: StoryBeatGoal;
  squadTensionIndex: number; // 0 to 100
}

/**
 * Hybrid Simulation Model combining Neighborly (NPC social graph, rumors, secrets)
 * and StoryAssembler (dynamic goal-based narrative beat selection).
 */
export class HybridStorySimulationService {

  /**
   * Simulates dynamic NPC social dynamics and selects dramatic story goals based on campaign state.
   */
  public static simulateTurn(context: {
    campaign: any;
    playerAction?: string;
    turnSeq?: number;
  }): HybridSimulationPackage {
    const camp = context.campaign;
    const roster = camp?.officialRoster || camp?.roster || [];
    const stamina = camp?.stamina?.current ?? 100;
    const isLowStamina = stamina < 50;

    // 1. Simulate Neighborly NPC Social Dynamics
    const npcSocialNetwork: NpcSocialState[] = [];
    let totalTension = 0;

    if (Array.isArray(roster) && roster.length > 0) {
      roster.forEach((member: any, idx: number) => {
        if (!member || member.isPlayer) return;

        const name = member.name || member.publicProfile?.name || member.guideVisibleDescription || `Đồng đội #${idx + 1}`;
        const trust = member.trustScore ?? Math.max(30, 80 - idx * 10);
        const secretList = member.secrets || [
          `Đang giấu thông tin về nguồn gốc vết thương cũ`,
          `Bí mật nghi ngờ quyết định của trưởng đội`
        ];
        const rumorList = member.rumors || [
          `Có người đồn rằng cựu binh từng thấy tài liệu tuyệt mật của Chủ Thần`,
          `Có quái vật đột biến ẩn nấp phía trên trần nhà`
        ];

        let actionNote = 'Giữ thái độ cảnh giác cao độ và quan sát xung quanh.';
        if (trust < 50) {
          actionNote = 'Tỏ ra nghi ngờ các thành viên khác, thu thập vũ khí phòng thân.';
          totalTension += 25;
        } else if (isLowStamina) {
          actionNote = 'Lo lắng về thể lực kiệt sức của đồng đội, đề xuất nghỉ ngơi.';
          totalTension += 15;
        } else {
          actionNote = 'Luôn sẵn sàng hỗ trợ và cảnh giới cho tiểu đội.';
          totalTension += 5;
        }

        npcSocialNetwork.push({
          npcId: member.id || `npc-${idx}`,
          name,
          trustScore: trust,
          alliance: member.alliance || 'Tiểu Đội Sinh Tồn',
          secrets: secretList,
          rumors: rumorList,
          recentActionNote: actionNote
        });
      });
    }

    const squadTensionIndex = Math.min(100, Math.max(10, totalTension + (isLowStamina ? 30 : 10)));

    // 2. Simulate StoryAssembler Dynamic Narrative Beat Selection
    let selectedStoryBeat: StoryBeatGoal;

    if (squadTensionIndex > 60) {
      selectedStoryBeat = {
        beatType: 'BEAT_UNEXPECTED_BETRAYAL',
        title: 'Mâu Thuẫn Nghi Sờ & Sức Ép Nội Bộ',
        narrativeGoal: 'Bộc lộ căng thẳng tâm lý giữa các thành viên, nghi ngờ thông tin giấu kín.',
        suggestedConflict: 'Một NPC bất ngờ chất vấn quyết định di chuyển hoặc yêu cầu kiểm tra túi đồ.'
      };
    } else if (isLowStamina) {
      selectedStoryBeat = {
        beatType: 'BEAT_DESPERATE_SURVIVAL',
        title: 'Sinh Tồn Trong Tình Thế Kiệt Sức',
        narrativeGoal: 'Nhấn mạnh nỗi đau thể xác, cơn mệt mỏi đè nặng và hiểm họa bất ngờ bủa vằn.',
        suggestedConflict: 'Nhân vật chính đối mặt với chướng ngại vật đòi hỏi tiêu tốn thể lực lớn.'
      };
    } else if ((context.turnSeq || 1) % 3 === 0) {
      selectedStoryBeat = {
        beatType: 'BEAT_MYSTERIOUS_LORE_DISCOVERY',
        title: 'Khám Phá Bí Mật Cốt Truyện',
        narrativeGoal: 'Hé lộ manh mối về thế giới phim hoặc tàn tích do Chủ Thần để lại.',
        suggestedConflict: 'Phát hiện một nhật ký, tài liệu bị đốt dở hoặc vết tích đột biến lạ.'
      };
    } else {
      selectedStoryBeat = {
        beatType: 'BEAT_SQUAD_BONDING',
        title: 'Gắn Kết & Phối Hợp Tác Chiến',
        narrativeGoal: 'Thể hiện sự tin tưởng, trao đổi vật phẩm và bảo vệ lẫn nhau giữa các thành viên.',
        suggestedConflict: 'Phối hợp di chuyển qua khu vực trống trải có nguy cơ bị đe dọa.'
      };
    }

    return {
      npcSocialNetwork,
      selectedStoryBeat,
      squadTensionIndex
    };
  }

  /**
   * Builds prompt directive block for Hybrid Story Simulation context.
   */
  public static buildHybridDirective(sim: HybridSimulationPackage): string {
    const npcLines = sim.npcSocialNetwork.map(n => 
      `- NPC: ${n.name} (Độ tin cậy: ${n.trustScore}%) | Hành động ngầm: "${n.recentActionNote}" | Tin đồn đang giữ: "${n.rumors[0] || 'Không có'}"`
    ).join('\n');

    return `[MÔ PHỎNG LAI NEIGHBORLY & STORYASSEMBLER (HYBRID STORY SIMULATION DIRECTIVE)]:
Hệ thống mô phỏng xã hội NPC (Neighborly) và bộ chọn mục tiêu kịch bản động (StoryAssembler) đã tính toán trạng thái kịch bản sau:

1. MẠNG LƯỚI QUAN HỆ & TIN ĐỒN NPC (NEIGHBORLY SOCIAL GRAPH):
Chỉ số căng thẳng tiểu đội (Squad Tension Index): ${sim.squadTensionIndex}/100
${npcLines || '- Không có NPC đồng đội phụ trợ.'}

2. MỤC TIÊU MẢNH TRUYỆN DỰNG KỊCH BẢN (STORYASSEMBLER BEAT GOAL):
- Loại kịch bản (Beat Type): ${sim.selectedStoryBeat.beatType}
- Tiêu đề cao trào: "${sim.selectedStoryBeat.title}"
- Mục tiêu viết (Narrative Goal): ${sim.selectedStoryBeat.narrativeGoal}
- Mẫu mâu thuẫn đề xuất: ${sim.selectedStoryBeat.suggestedConflict}

QUY TẮC BẮT BUỘC CHO AI:
- Bắt buộc lồng ghép diễn biến tâm lý NPC và mâu thuẫn/gắn kết dựa đúng trên Mô phỏng Lai ở trên.
- Đảm bảo diễn biến kịch bản phản ánh đúng Beat Goal được chọn, tạo bài viết giàu tính văn học và kịch tính sinh tồn.`;
  }
}
