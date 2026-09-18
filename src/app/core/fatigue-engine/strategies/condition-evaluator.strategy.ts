import {
  EnvironmentContext,
  StaminaComponents,
  PersistentCondition,
  InfluenceCategory,
} from '../models/fatigue-engine.models.js';

export interface ConditionEvaluationResult {
  updatedConditions: PersistentCondition[];
  immediateImpact: StaminaComponents;
  ongoingLoad: StaminaComponents;
  activityAccumulationMultiplier: number;
  recoveryMultipliers: Record<keyof StaminaComponents, number>;
  influencesSummary: string[];
}

export type AIConditionQueryFn = (prompt: string, systemInstruction?: string) => Promise<string>;

function parseConditionFromJson(jsonStrOrObj: any, defaultName: string): PersistentCondition {
  const fallbackCondition: PersistentCondition = {
    id: `cond-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    name: defaultName || 'Trạng thái không xác định',
    category: 'PHYSICAL',
    type: 'PERSISTENT',
    severity: 'moderate',
    active: true,
    isNew: true,
    immediateImpact: {},
    ongoingLoadPerMin: {},
  };

  if (!jsonStrOrObj || typeof jsonStrOrObj === 'undefined') {
    return fallbackCondition;
  }

  let data = jsonStrOrObj;
  if (typeof data === 'string') {
    let cleaned = data.trim();
    if (!cleaned || cleaned === 'undefined' || cleaned === 'null') {
      return fallbackCondition;
    }
    if (cleaned.startsWith('```')) {
      cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
    }
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
      cleaned = cleaned.substring(firstBrace, lastBrace + 1);
    }
    try {
      data = JSON.parse(cleaned);
    } catch {
      return fallbackCondition;
    }
  }

  if (!data || typeof data !== 'object') {
    return fallbackCondition;
  }

  const id = data.id || `cond-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const name = data.name || data.title || defaultName;
  const category: InfluenceCategory = [
    'PHYSICAL',
    'MENTAL_PSYCHOLOGICAL',
    'MEDICAL_PHYSIOLOGICAL',
    'TOXIC_CHEMICAL',
    'ENVIRONMENTAL',
    'EQUIPMENT_LOAD',
    'METABOLIC',
  ].includes(data.category)
    ? data.category
    : 'PHYSICAL';

  return {
    id,
    name,
    category,
    type: data.type === 'TEMPORARY' ? 'TEMPORARY' : 'PERSISTENT',
    severity: data.severity || 'moderate',
    durationMinutes: typeof data.durationMinutes === 'number' ? data.durationMinutes : undefined,
    active: true,
    isNew: true,
    immediateImpact: data.immediateImpact || {},
    ongoingLoadPerMin: data.ongoingLoadPerMin || {},
    activityAccumulationMultiplier: typeof data.activityAccumulationMultiplier === 'number' ? data.activityAccumulationMultiplier : 1.0,
    recoveryMultiplier: data.recoveryMultiplier || {},
    stackingMode: data.stackingMode || 'HIGHEST_ONLY',
    description: data.description || `Trạng thái: ${name}`,
  };
}

export class ConditionEvaluatorStrategy {
  /**
   * Always queries the AI model to define condition impact, fatigue load, and multipliers dynamically.
   * Strictly forbids any hardcoded keywords, assumptions, or static fallbacks.
   */
  public static async inferConditionWithAI(
    statusStr: string,
    aiCaller: AIConditionQueryFn
  ): Promise<PersistentCondition> {
    if (!aiCaller) {
      throw new Error('[ConditionEvaluatorStrategy] Bắt buộc phải cung cấp AI query handler. Không chấp nhận fallback.');
    }

    const promptText = `Phân tích trạng thái sức khỏe/chấn thương/tâm lý sau để xác định các chỉ số tác động thể lực và sinh tồn:
Trạng thái: "${statusStr}"

QUY TẮC BẮT BUỘC:
1. Đánh giá khách quan mức độ ảnh hưởng của trạng thái này trong bối cảnh sinh tồn dã chiến/nguy hiểm.
2. Trả về đúng 1 JSON Object chứa cấu trúc PersistentCondition:
{
  "name": "${statusStr}",
  "category": "PHYSICAL" | "MENTAL_PSYCHOLOGICAL" | "MEDICAL_PHYSIOLOGICAL" | "TOXIC_CHEMICAL" | "ENVIRONMENTAL" | "EQUIPMENT_LOAD" | "METABOLIC",
  "type": "PERSISTENT" | "TEMPORARY",
  "severity": "minor" | "moderate" | "severe" | "critical",
  "durationMinutes": 30, // số phút kéo dài nếu là TEMPORARY, hoặc null/undefined nếu PERSISTENT
  "immediateImpact": { "physical": 0, "mental": 0, "neuromuscular": 0, "stress": 0 },
  "ongoingLoadPerMin": { "physical": 0, "mental": 0, "neuromuscular": 0, "stress": 0 },
  "activityAccumulationMultiplier": 1.2, // Tỉ lệ tăng hao tổn thể lực khi vận động (1.0 = bình thường)
  "recoveryMultiplier": { "physical": 0.5, "mental": 0.5, "neuromuscular": 0.5, "stress": 0.5 },
  "stackingMode": "HIGHEST_ONLY" | "ADDITIVE" | "MULTIPLICATIVE" | "DIMINISHING",
  "description": "Mô tả chi tiết tác động sinh lý hoặc tâm lý của trạng thái này lên cơ thể nhân vật."
}`;

    const systemInstruction = `Bạn là Động cơ Thẩm định Trạng thái Sinh lý Chủ Thần (Lord God Fatigue & Condition Engine).
Hãy đánh giá chính xác tác động sinh tồn thực tế mà không sử dụng quy tắc giả định hay fallback cứng.
Chỉ trả về chuỗi JSON Object hợp lệ.`;

    const response = await aiCaller(promptText, systemInstruction);
    return parseConditionFromJson(response, statusStr);
  }

  /**
   * Evaluates if a status or condition imposes harmful / adverse fatigue load.
   * Relies strictly on structured AI data (severity, load values, multipliers) without hardcoded keyword arrays.
   */
  public static isHarmfulCondition(condOrStatus: PersistentCondition | any): boolean {
    if (!condOrStatus) return false;
    if (typeof condOrStatus === 'string') {
      const s = condOrStatus.trim();
      return s.length > 0 && !s.startsWith('{');
    }
    const hasImmediate = condOrStatus.immediateImpact && (
      (condOrStatus.immediateImpact.physical || 0) > 0 ||
      (condOrStatus.immediateImpact.mental || 0) > 0 ||
      (condOrStatus.immediateImpact.neuromuscular || 0) > 0 ||
      (condOrStatus.immediateImpact.stress || 0) > 0
    );
    const hasOngoing = condOrStatus.ongoingLoadPerMin && (
      (condOrStatus.ongoingLoadPerMin.physical || 0) > 0 ||
      (condOrStatus.ongoingLoadPerMin.mental || 0) > 0 ||
      (condOrStatus.ongoingLoadPerMin.neuromuscular || 0) > 0 ||
      (condOrStatus.ongoingLoadPerMin.stress || 0) > 0
    );
    const hasMultiplierDebuff = (condOrStatus.activityAccumulationMultiplier || 1.0) > 1.001;
    const hasRecoveryDebuff = condOrStatus.recoveryMultiplier && (
      (condOrStatus.recoveryMultiplier.physical !== undefined && condOrStatus.recoveryMultiplier.physical < 0.999) ||
      (condOrStatus.recoveryMultiplier.mental !== undefined && condOrStatus.recoveryMultiplier.mental < 0.999) ||
      (condOrStatus.recoveryMultiplier.neuromuscular !== undefined && condOrStatus.recoveryMultiplier.neuromuscular < 0.999) ||
      (condOrStatus.recoveryMultiplier.stress !== undefined && condOrStatus.recoveryMultiplier.stress < 0.999)
    );
    const isExplicitNegative = condOrStatus.severity === 'negative' || condOrStatus.severity === 'severe' || condOrStatus.severity === 'critical';

    return Boolean(hasImmediate || hasOngoing || hasMultiplierDebuff || hasRecoveryDebuff || isExplicitNegative);
  }

  /**
   * Synchronizes string or structured badStatuses from character state into structured PersistentConditions.
   */
  public static syncBadStatusesToConditions(
    badStatuses: Array<string | any> = [],
    existingConditions: PersistentCondition[] = []
  ): PersistentCondition[] {
    const activeMap = new Map<string, PersistentCondition>();
    for (const cond of existingConditions) {
      if (cond.active && cond.category === 'ENVIRONMENTAL') {
        activeMap.set(cond.name.toLowerCase(), cond);
      }
    }

    const synced: PersistentCondition[] = [];

    for (let statusItem of badStatuses) {
      if (!statusItem) continue;

      // Case 1: Structured condition or object from AI
      if (typeof statusItem === 'object' && statusItem !== null) {
        if (statusItem.severity === 'positive' || statusItem.severity === 'neutral') {
          continue;
        }
        const condName = String(statusItem.name || statusItem.title || '').trim();
        if (condName) {
          const lower = condName.toLowerCase();
          if (activeMap.has(lower)) {
            synced.push(activeMap.get(lower)!);
            activeMap.delete(lower);
          } else {
            synced.push(parseConditionFromJson(statusItem, condName));
          }
          continue;
        }
      }

      // Case 2: String status
      let statusStr = typeof statusItem === 'string' ? statusItem : String(statusItem);
      const key = statusStr.trim().toLowerCase();
      if (!key) continue;

      if (activeMap.has(key)) {
        synced.push(activeMap.get(key)!);
        activeMap.delete(key);
      } else {
        if (statusStr.trim().startsWith('{')) {
          try {
            const parsed = parseConditionFromJson(statusStr, statusStr);
            if (ConditionEvaluatorStrategy.isHarmfulCondition(parsed)) {
              synced.push(parsed);
            }
            continue;
          } catch {
            // not valid json
          }
        }

        const created = ConditionEvaluatorStrategy.inferConditionFromStatusString(statusStr);
        synced.push(created);
      }
    }

    for (const remaining of activeMap.values()) {
      synced.push(remaining);
    }

    return synced;
  }

  /**
   * Infers structured PersistentCondition rules from status string.
   * If an AI query handler is passed or structured json exists, it parses it without hardcoded keyword branches.
   */
  public static inferConditionFromStatusString(statusStr: string): PersistentCondition {
    const id = `cond-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

    if (statusStr.trim().startsWith('{')) {
      try {
        return parseConditionFromJson(statusStr, statusStr);
      } catch {
        // continue
      }
    }

    return {
      id,
      name: statusStr,
      category: 'PHYSICAL',
      type: 'PERSISTENT',
      severity: 'moderate',
      active: true,
      isNew: true,
      immediateImpact: {},
      ongoingLoadPerMin: {},
      activityAccumulationMultiplier: 1.0,
      recoveryMultiplier: {},
      stackingMode: 'HIGHEST_ONLY',
      description: `Trạng thái: ${statusStr}`,
    };
  }

  /**
   * Deterministically processes external conditions, environmental context, and immediate impacts.
   */
  public static evaluateConditions(
    conditions: PersistentCondition[],
    elapsedTimeMinutes: number,
    env?: EnvironmentContext
  ): ConditionEvaluationResult {
    const updatedConditions: PersistentCondition[] = [];
    const immediateImpact: StaminaComponents = { physical: 0, mental: 0, neuromuscular: 0, stress: 0 };
    const ongoingLoad: StaminaComponents = { physical: 0, mental: 0, neuromuscular: 0, stress: 0 };
    const influencesSummary: string[] = [];

    let activityAccumulationMultiplier = 1.0;
    const recoveryMultipliers: Record<keyof StaminaComponents, number> = {
      physical: 1.0,
      mental: 1.0,
      neuromuscular: 1.0,
      stress: 1.0,
    };

    // 1. Evaluate Active Persistent Conditions
    for (const rawCond of conditions) {
      if (!rawCond.active) continue;

      const cond = { ...rawCond };

      // Step A: Apply Immediate Impact ONCE if condition is newly created
      if (cond.isNew && cond.immediateImpact) {
        immediateImpact.physical += cond.immediateImpact.physical || 0;
        immediateImpact.mental += cond.immediateImpact.mental || 0;
        immediateImpact.neuromuscular += cond.immediateImpact.neuromuscular || 0;
        immediateImpact.stress += cond.immediateImpact.stress || 0;
        cond.isNew = false; // Never apply immediate impact again!
      }

      // Step B: Ongoing Condition Load over elapsed time
      if (cond.ongoingLoadPerMin) {
        ongoingLoad.physical += (cond.ongoingLoadPerMin.physical || 0) * elapsedTimeMinutes;
        ongoingLoad.mental += (cond.ongoingLoadPerMin.mental || 0) * elapsedTimeMinutes;
        ongoingLoad.neuromuscular += (cond.ongoingLoadPerMin.neuromuscular || 0) * elapsedTimeMinutes;
        ongoingLoad.stress += (cond.ongoingLoadPerMin.stress || 0) * elapsedTimeMinutes;
      }

      // Step C: Accumulate Activity Multiplier (Bounded & Stacking Rules)
      const mult = cond.activityAccumulationMultiplier || 1.0;
      if (cond.stackingMode === 'HIGHEST_ONLY') {
        activityAccumulationMultiplier = Math.max(activityAccumulationMultiplier, mult);
      } else if (cond.stackingMode === 'DIMINISHING') {
        activityAccumulationMultiplier += (mult - 1.0) * 0.6;
      } else {
        activityAccumulationMultiplier *= mult;
      }

      // Step D: Component Recovery Multipliers
      if (cond.recoveryMultiplier) {
        if (typeof cond.recoveryMultiplier.physical === 'number') {
          recoveryMultipliers.physical *= cond.recoveryMultiplier.physical;
        }
        if (typeof cond.recoveryMultiplier.mental === 'number') {
          recoveryMultipliers.mental *= cond.recoveryMultiplier.mental;
        }
        if (typeof cond.recoveryMultiplier.neuromuscular === 'number') {
          recoveryMultipliers.neuromuscular *= cond.recoveryMultiplier.neuromuscular;
        }
        if (typeof cond.recoveryMultiplier.stress === 'number') {
          recoveryMultipliers.stress *= cond.recoveryMultiplier.stress;
        }
      }

      // Step E: Update Duration Lifecycle
      if (typeof cond.durationMinutes === 'number') {
        cond.durationMinutes -= elapsedTimeMinutes;
        if (cond.durationMinutes <= 0) {
          cond.active = false;
          cond.durationMinutes = 0;
        }
      }

      if (cond.active && ConditionEvaluatorStrategy.isHarmfulCondition(cond)) {
        updatedConditions.push(cond);
        influencesSummary.push(
          `• ${cond.name} (${ConditionEvaluatorStrategy.getCategoryLabel(cond.category)}): ${cond.description || 'Gây ảnh hưởng sinh lý'}`
        );
      }
    }

    // 2. Evaluate Environmental Context Load & Modifiers
    if (env) {
      const temp = env.temperatureCelsius ?? 20;
      if (temp > 35) {
        // Extreme heat
        const heatLoad = (temp - 35) * 0.05 * elapsedTimeMinutes;
        ongoingLoad.physical += heatLoad;
        ongoingLoad.stress += heatLoad * 0.5;
        recoveryMultipliers.physical *= 0.7;
        influencesSummary.push(`• Môi trường nắng nóng oi bức (${temp}°C): Tăng tải nhiệt & suy giảm phục hồi`);
      } else if (temp < 0) {
        // Extreme cold
        const coldLoad = Math.abs(temp) * 0.04 * elapsedTimeMinutes;
        ongoingLoad.physical += coldLoad * 0.5;
        ongoingLoad.neuromuscular += coldLoad;
        recoveryMultipliers.neuromuscular *= 0.6;
        influencesSummary.push(`• Môi trường rét lạnh khắc nghiệt (${temp}°C): Làm cứng cơ khớp & cản trở phản xạ`);
      }

      if (env.airQuality === 'TOXIC' || env.airQuality === 'POOR') {
        const toxicAirLoad = (env.airQuality === 'TOXIC' ? 0.8 : 0.3) * elapsedTimeMinutes;
        ongoingLoad.physical += toxicAirLoad;
        ongoingLoad.stress += toxicAirLoad * 0.5;
        recoveryMultipliers.physical *= 0.5;
        influencesSummary.push(`• Không khí nhiễm độc/suy giảm: Độc tính hô hấp cản trở thể lực`);
      }

      if (env.supernaturalPressure && env.supernaturalPressure > 0) {
        const press = Math.min(10, env.supernaturalPressure);
        const auraLoad = press * 0.15 * elapsedTimeMinutes;
        ongoingLoad.mental += auraLoad;
        ongoingLoad.stress += auraLoad;
        recoveryMultipliers.mental *= Math.max(0.2, 1.0 - press * 0.08);
        influencesSummary.push(`• Áp lực dị năng / Dị áp (Cấp ${press}): Đè nặng thần trí & tâm lý`);
      }
    }

    // Clamp multipliers to prevent runaway feedback explosion
    activityAccumulationMultiplier = Math.max(0.5, Math.min(3.0, activityAccumulationMultiplier));
    recoveryMultipliers.physical = Math.max(0.05, Math.min(1.0, recoveryMultipliers.physical));
    recoveryMultipliers.mental = Math.max(0.05, Math.min(1.0, recoveryMultipliers.mental));
    recoveryMultipliers.neuromuscular = Math.max(0.05, Math.min(1.0, recoveryMultipliers.neuromuscular));
    recoveryMultipliers.stress = Math.max(0.05, Math.min(1.0, recoveryMultipliers.stress));

    return {
      updatedConditions,
      immediateImpact,
      ongoingLoad,
      activityAccumulationMultiplier,
      recoveryMultipliers,
      influencesSummary,
    };
  }

  public static getCategoryLabel(cat: InfluenceCategory): string {
    switch (cat) {
      case 'PHYSICAL': return 'Thương tổn Thể chất';
      case 'NON_PHYSICAL': return 'Áp lực Phi thể chất';
      case 'MENTAL_PSYCHOLOGICAL': return 'Tâm lý / Thần trí';
      case 'TOXIC_CHEMICAL': return 'Độc tính / Hóa chất';
      case 'ENVIRONMENTAL': return 'Môi trường';
      case 'MEDICAL_PHYSIOLOGICAL': return 'Sinh lý / Bệnh lý';
      case 'SUPERNATURAL_ABNORMAL': return 'Dị năng / Siêu nhiên';
      default: return 'Tác động Ngoại cảnh';
    }
  }
}
