export interface ThreatEvaluation {
  threatLevel: string; // F, E, D, C, B, A, S, SS, SSS
  hellModeProbability: number; // 0.0 - 1.0
  factors: {
    mortalityRisk: number; // 1-10
    supernaturalPresence: number; // 1-10
    warfare: number; // 1-10
    apocalypticCollapse: number; // 1-10
    psychologicalTerror: number; // 1-10
    enemyHordeSize: number; // 1-10
    bossEntityPower: number; // 1-10
    worldScope: number; // 1-10
    protectionGoals: number; // 1-10
    boundaryConstraints: number; // 1-10
    squadQuality: number; // 1-10
  };
  totalScore: number;
}

export class DifficultyEngineService {
  /**
   * Calculates the threat level of a scenario based on 11 core variables,
   * applying defined formulas for Hell Mode probabilities.
   */
  public static evaluateScenario(scenario: any, newbiesCount: number, isHellMode: boolean): ThreatEvaluation {
    const worldName = (scenario.worldName || '').toLowerCase();
    
    // Heuristic analysis based on world context
    const isZombie = worldName.includes('resident evil') || worldName.includes('zombie') || worldName.includes('dead') || worldName.includes('walking');
    const isAlien = worldName.includes('alien') || worldName.includes('predator') || worldName.includes('prometheus');
    const isSupernatural = worldName.includes('grudge') || worldName.includes('ring') || worldName.includes('conjuring') || worldName.includes('ghost');
    const isWar = worldName.includes('war') || worldName.includes('battle') || worldName.includes('saving private');
    const isApocalyptic = worldName.includes('mad max') || worldName.includes('fallout') || worldName.includes('terminator');
    
    const rand = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;
    
    const baseDifficulty = isHellMode ? 7 : 3;

    // 1. Nguy cơ tử vong (Mortality risk)
    let mortalityRisk = Math.min(10, baseDifficulty + rand(1, 3));
    // 2. Quỷ dị / Hiện tượng dị thường (Supernatural presence)
    let supernaturalPresence = isSupernatural ? rand(8, 10) : (isHellMode ? rand(4, 7) : rand(1, 3));
    // 3. Chiến tranh / Môi trường chiến trường (Warfare)
    let warfare = isWar ? rand(8, 10) : rand(1, 4);
    // 4. Thế cục tận thế chắc chắn (Apocalyptic collapse)
    let apocalypticCollapse = isApocalyptic || isZombie ? rand(7, 10) : rand(1, 4);
    // 5. Áp lực tâm lý / Khủng hoảng tinh thần (Psychological terror)
    let psychologicalTerror = isSupernatural || isHellMode ? rand(7, 10) : rand(3, 6);
    // 6. Số lượng kẻ thù / Bầy đàn (Enemy horde size)
    let enemyHordeSize = isZombie || isAlien || isWar ? rand(8, 10) : rand(2, 5);
    // 7. Sinh vật / Phản diện hùng mạnh (Boss/entity power)
    let bossEntityPower = isAlien || isHellMode ? rand(8, 10) : rand(5, 8);
    // 8. Độ lớn thế giới / Bản đồ hành động (World scope)
    let worldScope = rand(3, 8);
    // 9. Nhiệm vụ bảo vệ / Hộ tống (Protection goals)
    let protectionGoals = rand(2, 8);
    // 10. Phạm vi hành động / Giới hạn di chuyển (Boundary constraints)
    let boundaryConstraints = rand(4, 9);
    // 11. Chất lượng của đội (Squad quality)
    // More newbies usually means lower squad quality, unless Hell Mode triggers special units
    let squadQuality = isHellMode ? rand(5, 9) : Math.max(1, 10 - Math.floor(newbiesCount / 2));

    if (isHellMode) {
      // Force higher baseline for Hell Mode
      mortalityRisk = Math.max(mortalityRisk, 8);
      bossEntityPower = Math.max(bossEntityPower, 9); // +300% AI/Reflex boost
      enemyHordeSize = Math.max(enemyHordeSize, 7); // 70% hazard rate
      apocalypticCollapse = Math.max(apocalypticCollapse, 6);
    }

    const factors = {
      mortalityRisk,
      supernaturalPresence,
      warfare,
      apocalypticCollapse,
      psychologicalTerror,
      enemyHordeSize,
      bossEntityPower,
      worldScope,
      protectionGoals,
      boundaryConstraints,
      squadQuality
    };

    let totalScore = 0;
    for (const val of Object.values(factors)) {
      totalScore += val;
    }

    // Determine Threat Level based on total score (Max 110)
    let threatLevel = 'F';
    if (totalScore >= 100) threatLevel = 'SSS';
    else if (totalScore >= 92) threatLevel = 'SS';
    else if (totalScore >= 84) threatLevel = 'S';
    else if (totalScore >= 75) threatLevel = 'A';
    else if (totalScore >= 65) threatLevel = 'B';
    else if (totalScore >= 55) threatLevel = 'C';
    else if (totalScore >= 45) threatLevel = 'D';
    else if (totalScore >= 35) threatLevel = 'E';

    // Calculate Hell Mode Probability if not explicitly enabled
    // Formula: (Total Score / Max Score) ^ 2, boosted by specific high-risk factors
    let hellModeProbability = isHellMode ? 1.0 : 0.0;
    if (!isHellMode) {
      const baseProb = Math.pow((totalScore / 110.0), 2);
      // High mortality or supernatural presence increases hell mode chance
      const hazardMultiplier = (mortalityRisk + supernaturalPresence + bossEntityPower) / 30.0;
      hellModeProbability = Math.min(0.99, baseProb * (0.5 + 0.5 * hazardMultiplier));
    }

    return {
      threatLevel,
      hellModeProbability,
      factors,
      totalScore
    };
  }
}
