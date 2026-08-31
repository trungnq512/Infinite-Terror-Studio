const fs = require('fs');
const content = fs.readFileSync('src/server/app-logic.ts', 'utf8');

const anchor = `app.post('/api/submit-turn', async (req, res) => {`;
const newEndpoint = `app.post('/api/dev/audit-state', async (req, res) => {
  try {
    const { campaign, providerId, modelId, apiKey } = req.body;
    const cleanKey = resolveApiKeyRobustly(apiKey, providerId);
    if (!cleanKey) {
      return res.status(400).json({ error: 'Missing API key' });
    }

    const recentNarratives = (campaign.narratives || []).slice(-15).map((n) => n.narrative).join('\\n\\n');
    
    const stateSnapshot = {
      codexEntries: (campaign.codexEntries || []).filter(e => ['item', 'skill', 'status'].includes(e.kind)),
      missions: campaign.missions || [],
      sidebar: campaign.sidebar || {},
      npcs: campaign.npcs || []
    };

    const auditPrompt = \`BẠN LÀ MỘT KIỂM TOÁN VIÊN HỆ THỐNG TRÒ CHƠI.
Nhiệm vụ của bạn là rà soát lại dữ liệu trạng thái hiện tại so với diễn biến cốt truyện thực tế, và trả về bản vá (patch) để sửa lỗi lệch pha.

CỐT TRUYỆN GẦN ĐÂY (Làm chuẩn):
\${recentNarratives}

TRẠNG THÁI HỆ THỐNG HIỆN TẠI (Đang bị nghi ngờ sai lệch, thiếu sót đồ đạc, hoặc sai trạng thái):
\${JSON.stringify(stateSnapshot, null, 2)}

HƯỚNG DẪN:
1. Đối chiếu "CỐT TRUYỆN GẦN ĐÂY" với "TRẠNG THÁI HỆ THỐNG HIỆN TẠI".
2. Kiểm tra xem có vật phẩm (item) nào nhân vật đã nhận/nhặt/chế tạo trong truyện nhưng chưa có trong túi đồ (codexEntries kind='item') không? -> Thêm vào codexDelta.add
3. Kiểm tra xem có vật phẩm nào nhân vật đã ném/cho/sử dụng/mất trong truyện nhưng vẫn còn trong túi đồ không? -> Thêm tên vào sidebarDelta.removedItems
4. Kiểm tra xem có trạng thái (status) hay chấn thương nào đã được chữa khỏi nhưng hệ thống chưa xóa không? -> Thêm tên vào sidebarDelta.removedStatusNames
5. Kiểm tra trạng thái của các Nhiệm vụ (missions) và NPC (npcs).

TRẢ VỀ DUY NHẤT MỘT JSON HỢP LỆ (Không Markdown, Không Lời Dẫn):
{
  "sidebarDelta": {
    "removedItems": ["Tên vật phẩm cần xóa 1"],
    "newStatuses": [{"name": "Trạng thái mới", "description": "...", "severity": "minor"}],
    "removedStatusNames": ["Tên trạng thái cần xóa"],
    "npcUpdates": [{"npcId": "...", "status": "dead", "psychologicalState": "..."}]
  },
  "codexDelta": {
    "add": [{"name": "Tên vật phẩm", "description": "...", "kind": "item", "quantity": 1}]
  },
  "missionDelta": {
    "update": [{"id": "m_side_1", "status": "completed"}],
    "add": []
  }
}\`;

    const startGeminiCall = Date.now();
    const writerResponseText = await callAIProvider({
      providerId,
      modelId,
      apiKey: cleanKey,
      prompt: auditPrompt,
      systemInstruction: "You are a precise game state auditor. Return strictly valid JSON matching the exact schema requested.",
      isJsonMode: true,
      temperature: 0.1,
    });
    
    const turnResult = CommonJsonParser.parse(writerResponseText, { contextName: 'State Audit' });
    
    let updatedCodexEntries = [...(campaign.codexEntries || [])];
    const removedItemNames = (turnResult.sidebarDelta?.removedItems || []).map((s) => String(s).toLowerCase().trim());
    const removedStatusNames = (turnResult.sidebarDelta?.removedStatusNames || []).map((s) => String(s).toLowerCase().trim());
    
    updatedCodexEntries = updatedCodexEntries.filter((entry) => {
      if (entry.kind === 'status') {
        const entryNameLower = (entry.name || '').toLowerCase().trim();
        return !removedStatusNames.some((r) => r && (entryNameLower === r || entryNameLower.includes(r)));
      }
      if (entry.kind === 'item') {
        if (isAssetOrCurrencyItem(entry.name)) return false;
        const entryNameLower = (entry.name || '').toLowerCase().trim();
        return !removedItemNames.some((r) => r && (entryNameLower === r || entryNameLower.includes(r)));
      }
      return true;
    });

    const rawNewCodexEntries = (turnResult.codexDelta?.add || []).map((entry, i) => ({
      id: \`codex-audit-\${Date.now()}-\${i}\`,
      name: entry.name,
      shortName: entry.shortName,
      title: entry.title,
      description: entry.description,
      kind: entry.kind || 'lore',
      quantity: entry.quantity !== undefined ? Number(entry.quantity) : (entry.kind === 'item' ? 1 : undefined),
      tags: ['extracted-simulation'],
      sourceEventSeq: campaign.eventSeq
    }));

    const newItems = rawNewCodexEntries.filter((e) => e.kind === 'item');
    const newNonItems = rawNewCodexEntries.filter((e) => e.kind !== 'item');

    newItems.forEach((newItem) => {
      const existingItem = updatedCodexEntries.find(
        (e) => e.kind === 'item' && e.name.toLowerCase() === newItem.name.toLowerCase()
      );
      if (existingItem) {
        existingItem.quantity = (existingItem.quantity || 1) + (newItem.quantity || 1);
        if (newItem.description && newItem.description.length > (existingItem.description?.length || 0)) {
          existingItem.description = newItem.description;
        }
      } else if (newItem.quantity > 0) {
        updatedCodexEntries.push(newItem);
      }
    });

    updatedCodexEntries = updatedCodexEntries.filter((e) => {
      if (e.kind === 'item') {
        return e.quantity === undefined || e.quantity > 0;
      }
      return true;
    });
    
    updatedCodexEntries = [...updatedCodexEntries, ...newNonItems];

    (turnResult.sidebarDelta?.newStatuses || []).forEach((ns, i) => {
      updatedCodexEntries.push({
        id: \`status-audit-\${Date.now()}-\${i}\`,
        name: ns.name,
        description: ns.description,
        kind: 'status',
        severity: ns.severity || 'minor',
        sourceEventSeq: campaign.eventSeq
      });
    });

    const updatedMissions = [...(campaign.missions || [])].map((m) => {
      const update = (turnResult.missionDelta?.update || []).find((u) => u.id === m.id);
      if (update) {
        return MissionUtil.createMission({
          ...m,
          status: update.status || m.status,
          rewardClaimed: update.rewardClaimed !== undefined ? update.rewardClaimed : m.rewardClaimed
        });
      }
      return MissionUtil.createMission(m);
    });
    
    (turnResult.missionDelta?.add || []).forEach((newM, idx) => {
        updatedMissions.push(MissionUtil.createSideMission({
          id: newM.id || \`mission-audit-side-\${Date.now()}-\${idx + 1}\`,
          title: newM.title,
          description: newM.description || 'Nhiệm vụ phụ.',
          goal: newM.goal,
          reward: newM.reward,
          penalty: newM.failurePenalty || newM.penalty,
          deadline: newM.deadline,
          status: newM.status || 'active',
        }));
    });
    
    let updatedNpcs = [...(campaign.npcs || [])];
    (turnResult.sidebarDelta?.npcUpdates || []).forEach((update) => {
       const npc = updatedNpcs.find(n => n.npcId === update.npcId);
       if (npc) {
         if (update.status) npc.status = update.status;
         if (update.psychologicalState) npc.psychologicalState = update.psychologicalState;
       }
    });

    return res.status(200).json({
      codexEntries: updatedCodexEntries,
      missions: updatedMissions,
      npcs: updatedNpcs,
      rawAuditResponse: turnResult
    });

  } catch (err: any) {
    console.error("State audit failed:", err);
    res.status(500).json({ kind: "error", message: err.message });
  }
});

`;

const replaced = content.replace(anchor, newEndpoint + anchor);
fs.writeFileSync('src/server/app-logic.ts', replaced);
