export class AIJsonParser {
  public static parse(text: any): any {
    if (!text || typeof text !== 'string') return {};
    const trimmed = text.trim();
    if (!trimmed || trimmed === 'undefined' || trimmed === 'null') return {};

    try {
      return JSON.parse(trimmed);
    } catch (err) {
      // 1. Try to extract from markdown blocks
      const blockMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
      if (blockMatch) {
        try {
          const cleanedBlock = blockMatch[1].replace(/,\s*([\}\]])/g, '$1').trim();
          if (cleanedBlock && cleanedBlock !== 'undefined' && cleanedBlock !== 'null') {
            return JSON.parse(cleanedBlock);
          }
        } catch (e) {}
      }

      // 2. Simple substring extraction (first { to last })
      const firstBrace = trimmed.indexOf('{');
      const lastBrace = trimmed.lastIndexOf('}');
      
      const firstBracket = trimmed.indexOf('[');
      const lastBracket = trimmed.lastIndexOf(']');

      // Try object extraction if {} exists and is the outermost structure
      if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
        if (firstBracket === -1 || firstBrace < firstBracket) {
           try {
            const objStr = trimmed.substring(firstBrace, lastBrace + 1);
            const cleanedObj = objStr.replace(/,\s*([\}\]])/g, '$1').trim();
            if (cleanedObj && cleanedObj !== 'undefined' && cleanedObj !== 'null') {
              return JSON.parse(cleanedObj);
            }
          } catch (e) {}
        }
      }

      // 3. Simple substring extraction for arrays (first [ to last ])
      if (firstBracket !== -1 && lastBracket !== -1 && lastBracket > firstBracket) {
        try {
          const arrStr = trimmed.substring(firstBracket, lastBracket + 1);
          const cleanedArr = arrStr.replace(/,\s*([\}\]])/g, '$1').trim();
          if (cleanedArr && cleanedArr !== 'undefined' && cleanedArr !== 'null') {
            return JSON.parse(cleanedArr);
          }
        } catch (e) {}
      }

      // If everything fails, log the raw text to console for debugging
      console.warn("\n=== AI JSON PARSE WARNING ===");
      console.warn("Raw text that could not be parsed as JSON:", trimmed);
      console.warn("===============================\n");

      return {};
    }
  }
}

