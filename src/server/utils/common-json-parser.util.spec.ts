import { describe, it, expect } from 'vitest';
import { CommonJsonParser } from './common-json-parser.util.js';

describe('CommonJsonParser', () => {
  it('parses pristine JSON object correctly', () => {
    const input = JSON.stringify({ hello: 'world', count: 42 });
    const result = CommonJsonParser.parse(input);
    expect(result).toEqual({ hello: 'world', count: 42 });
  });

  it('parses pristine JSON array correctly', () => {
    const input = JSON.stringify([{ id: 1 }, { id: 2 }]);
    const result = CommonJsonParser.parse(input);
    expect(result).toEqual([{ id: 1 }, { id: 2 }]);
  });

  it('recovers truncated JSON object mid-stream', () => {
    const truncated = '{"npcId": "npc_1", "npcName": "Lý Tiêu Bằng", "dialogueDelta": "Cố gắng lên anh em!';
    const result = CommonJsonParser.parse(truncated);
    expect(result.npcId).toBe('npc_1');
    expect(result.npcName).toBe('Lý Tiêu Bằng');
    expect(result.dialogueDelta).toBe('Cố gắng lên anh em!');
  });

  it('recovers pseudo-JSON with bullets and missing commas', () => {
    const pseudoJson = `
    {
      "npcId": "npc_1"
      - "npcName": "Lý Tiêu Bằng"
      - "dialogueDelta": "Cẩn thận đấy!"
    }
    `;
    const result = CommonJsonParser.parse(pseudoJson);
    expect(result.npcId).toBe('npc_1');
    expect(result.npcName).toBe('Lý Tiêu Bằng');
    expect(result.dialogueDelta).toBe('Cẩn thận đấy!');
  });

  it('recovers pure YAML/bullet-list key-values matching user error scenario', () => {
    const bulletText = `
e ngại nhưng cũng thán phục trước nguồn oán khí Natre đã được Trung thuần hóa."
- dialogueDelta: "Luyện cho chắc vào đấy! Đừng để đến lúc ra trận kết giới lại nứt đấy nhé!"
- combatStrategyAdjustment: "Điều chỉnh nhịp tấn công cận chiến phối hợp cùng rìu/dao để tận dụng sơ hở do kết giới của
    `;
    const result = CommonJsonParser.parse(bulletText, { contextName: 'NpcAutonomousDecisions' });
    expect(Array.isArray(result)).toBe(true);
    expect(result.length).toBeGreaterThan(0);
    expect(result[0].dialogueDelta).toContain('Luyện cho chắc vào đấy');
    expect(result[0].combatStrategyAdjustment).toContain('Điều chỉnh nhịp tấn công');
  });

  it('recovers multi-item YAML list with nested structures', () => {
    const yamlList = `
- npcId: "npc_1"
  npcName: "Lý Tiêu Bằng"
  behaviorState: "TACTICAL_COMBAT"
  motivation: "Yểm trợ đồng đội"
  shopSentimentAnalysis:
    observedShopActivity: "ACTIVE_DEPLOYMENT"
    perceivedThreatScore: 75
- npcId: "npc_2"
  npcName: "Triệu Anh Không"
  behaviorState: "EVADING_DEFENSIVE"
    `;
    const result = CommonJsonParser.parse(yamlList);
    expect(Array.isArray(result)).toBe(true);
    expect(result.length).toBe(2);
    expect(result[0].npcId).toBe('npc_1');
    expect(result[0].shopSentimentAnalysis.observedShopActivity).toBe('ACTIVE_DEPLOYMENT');
    expect(result[0].shopSentimentAnalysis.perceivedThreatScore).toBe(75);
    expect(result[1].npcId).toBe('npc_2');
    expect(result[1].behaviorState).toBe('EVADING_DEFENSIVE');
  });
});
