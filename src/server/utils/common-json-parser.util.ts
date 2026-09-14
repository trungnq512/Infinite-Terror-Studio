export class CommonJsonParser {
  /**
   * Cleans JS comments (// ... and /* ... *\/) while preserving URLs like http:// or https:// inside quotes.
   */
  private static stripComments(jsonStr: string): string {
    let inString = false;
    let escapeNext = false;
    let result = '';

    for (let i = 0; i < jsonStr.length; i++) {
      const char = jsonStr[i];
      const nextChar = jsonStr[i + 1];

      if (escapeNext) {
        result += char;
        escapeNext = false;
        continue;
      }

      if (char === '\\' && inString) {
        result += char;
        escapeNext = true;
        continue;
      }

      if (char === '"') {
        inString = !inString;
        result += char;
        continue;
      }

      if (!inString) {
        // Check single line comment //
        if (char === '/' && nextChar === '/') {
          i += 2;
          while (i < jsonStr.length && jsonStr[i] !== '\n' && jsonStr[i] !== '\r') {
            i++;
          }
          if (i < jsonStr.length) {
            result += jsonStr[i];
          }
          continue;
        }

        // Check multi line comment /* */
        if (char === '/' && nextChar === '*') {
          i += 2;
          while (i < jsonStr.length && !(jsonStr[i] === '*' && jsonStr[i + 1] === '/')) {
            i++;
          }
          i++;
          continue;
        }
      }

      result += char;
    }

    return result;
  }

  /**
   * Determines if a quote inside a JSON string candidate is structurally closing a key or string value.
   */
  private static isStructuralQuoteEnd(rest: string): boolean {
    const s = rest.trimStart();
    if (!s) return true; // EOF
    if (s.startsWith(':')) return true; // Closing a property key
    if (/^[\}\]]/.test(s)) return true; // Closing object/array
    if (/^,\s*[\}\]]/.test(s)) return true; // Comma before closing brace/bracket
    if (/^,\s*"[a-zA-Z0-9_\-]+\"\s*:/.test(s)) return true; // Comma before next property key
    if (/^,\s*["\{\[\d\t\r\n\f true|false|null]/.test(s)) return true; // Comma before next array element
    return false;
  }

  /**
   * Fixes unescaped newlines, tabs, control characters, and unescaped quotes inside JSON strings.
   */
  private static fixStringLiterals(jsonStr: string): string {
    let inString = false;
    let escapeNext = false;
    let result = '';

    for (let i = 0; i < jsonStr.length; i++) {
      const char = jsonStr[i];

      if (escapeNext) {
        result += char;
        escapeNext = false;
        continue;
      }

      if (char === '\\' && inString) {
        result += char;
        escapeNext = true;
        continue;
      }

      if (char === '"') {
        if (!inString) {
          inString = true;
          result += char;
        } else {
          const isClosing = this.isStructuralQuoteEnd(jsonStr.substring(i + 1));
          if (isClosing) {
            inString = false;
            result += char;
          } else {
            result += '\\"';
          }
        }
        continue;
      }

      if (inString) {
        if (char === '\n') {
          result += '\\n';
        } else if (char === '\r') {
          result += '\\r';
        } else if (char === '\t') {
          result += '\\t';
        } else if (char.charCodeAt(0) < 32) {
          result += '\\u' + char.charCodeAt(0).toString(16).padStart(4, '0');
        } else {
          result += char;
        }
      } else {
        result += char;
      }
    }

    return result;
  }

  /**
   * Attempts to repair truncated JSON by balancing quotes, braces, and brackets.
   */
  private static autoCloseTruncatedJson(jsonStr: string): string {
    let inString = false;
    let escapeNext = false;
    const stack: string[] = [];

    for (let i = 0; i < jsonStr.length; i++) {
      const char = jsonStr[i];

      if (escapeNext) {
        escapeNext = false;
        continue;
      }

      if (char === '\\' && inString) {
        escapeNext = true;
        continue;
      }

      if (char === '"') {
        inString = !inString;
        continue;
      }

      if (!inString) {
        if (char === '{' || char === '[') {
          stack.push(char);
        } else if (char === '}') {
          if (stack.length > 0 && stack[stack.length - 1] === '{') stack.pop();
        } else if (char === ']') {
          if (stack.length > 0 && stack[stack.length - 1] === '[') stack.pop();
        }
      }
    }

    let repaired = jsonStr;
    if (inString) {
      repaired += '"';
    }

    // Fix trailing comma
    repaired = repaired.replace(/,\s*$/, '');

    // Fix trailing colon (key with no value)
    if (/:\s*$/.test(repaired)) {
      repaired += '""';
    }

    // Fix trailing key with no colon or value in object context
    if (/,\s*"[^"]*"\s*$/.test(repaired)) {
      repaired += ': ""';
    }

    // Strip trailing commas again if any
    repaired = repaired.replace(/,\s*$/, '');

    while (stack.length > 0) {
      const open = stack.pop();
      if (open === '{') repaired += '}';
      else if (open === '[') repaired += ']';
    }

    return repaired;
  }

  /**
   * Scans text for structurally balanced JSON object `{ ... }` or array `[ ... ]` blocks.
   * Properly accounts for string literals, escaped characters, and nested braces.
   * If topLevelOnly is true, skips jumping into nested sub-blocks to prevent extracting inner fragments.
   */
  private static extractBalancedBlocks(text: string, topLevelOnly = false): string[] {
    const blocks: string[] = [];

    for (let i = 0; i < text.length; i++) {
      if (text[i] === '{' || text[i] === '[') {
        const startChar = text[i];
        const endChar = startChar === '{' ? '}' : ']';
        let depth = 0;
        let inString = false;
        let escape = false;

        for (let j = i; j < text.length; j++) {
          const char = text[j];

          if (escape) {
            escape = false;
            continue;
          }

          if (char === '\\' && inString) {
            escape = true;
            continue;
          }

          if (char === '"') {
            inString = !inString;
            continue;
          }

          if (!inString) {
            if (char === startChar) {
              depth++;
            } else if (char === endChar) {
              depth--;
              if (depth === 0) {
                blocks.push(text.substring(i, j + 1));
                if (topLevelOnly) {
                  i = j; // skip inner nested blocks
                }
                break;
              }
            }
          }
        }
      }
    }

    return blocks;
  }

  /**
   * Multi-stage repair and parse attempt for a single JSON string candidate.
   */
  private static repairAndParse(rawStr: string): any {
    if (!rawStr || typeof rawStr !== 'string') return null;
    const text = rawStr.trim();
    if (!text) return null;

    // Stage 1: Try direct parse
    try {
      return JSON.parse(text);
    } catch (e) {}

    // Stage 2: Strip comments & trailing commas
    try {
      let cleaned = this.stripComments(text);
      cleaned = cleaned.replace(/,\s*([\}\]])/g, '$1').trim();
      return JSON.parse(cleaned);
    } catch (e) {}

    // Stage 3: Fix string literals (unescaped newlines, internal quotes)
    try {
      let cleaned = this.stripComments(text);
      cleaned = cleaned.replace(/,\s*([\}\]])/g, '$1').trim();
      cleaned = this.fixStringLiterals(cleaned);
      return JSON.parse(cleaned);
    } catch (e) {}

    // Stage 4: Convert single-quoted keys/strings to double quotes
    try {
      let cleaned = this.stripComments(text);
      cleaned = cleaned.replace(/,\s*([\}\]])/g, '$1').trim();
      cleaned = this.fixStringLiterals(cleaned);
      cleaned = cleaned.replace(/'([^'\\]*(?:\\.[^'\\]*)*)'/g, '"$1"');
      return JSON.parse(cleaned);
    } catch (e) {}

    // Stage 5: Truncated JSON auto-closing
    try {
      let cleaned = this.stripComments(text);
      cleaned = this.fixStringLiterals(cleaned);
      cleaned = this.autoCloseTruncatedJson(cleaned);
      cleaned = cleaned.replace(/,\s*([\}\]])/g, '$1').trim();
      return JSON.parse(cleaned);
    } catch (e) {}

    return null;
  }

  /**
   * Parses JSON strictly without using synthetic dummy fallbacks.
   * Logs all input and parsed outputs to console.
   * Throws an Error if JSON cannot be parsed.
   */
  public static parse<T = any>(text: any, options?: { contextName?: string }): T {
    const ctx = options?.contextName ? ` [${options.contextName}]` : '';

    if (text !== null && typeof text === 'object') {
      console.log(`[CommonJsonParser${ctx}] Input is already an object:`, Object.keys(text));
      return text as T;
    }

    if (!text || typeof text !== 'string') {
      console.error(`[CommonJsonParser${ctx}] Empty or non-string input provided.`);
      throw new Error(`[CommonJsonParser${ctx}] Cannot parse empty or non-string input.`);
    }

    let raw = text.trim();
    console.log(`[CommonJsonParser${ctx}] Received raw response to parse (length ${raw.length}):\n${raw}`);

    // 1. Strip reasoning/thinking tags (<think>...</think>, <reasoning>...</reasoning>, <thought>...</thought>)
    raw = raw.replace(/<think>[\s\S]*?<\/think>/gi, '');
    raw = raw.replace(/<reasoning>[\s\S]*?<\/reasoning>/gi, '');
    raw = raw.replace(/<thought>[\s\S]*?<\/thought>/gi, '');
    raw = raw.trim();

    // 2. Direct parse attempt
    const directResult = this.repairAndParse(raw);
    if (directResult !== null && typeof directResult === 'object') {
      console.log(`[CommonJsonParser${ctx}] Successfully parsed JSON (direct/repair):`, Object.keys(directResult));
      return directResult as T;
    }

    // 3. Find markdown code blocks (```json ... ``` or ``` ... ```)
    const codeBlockRegex = /```(?:json)?\s*([\s\S]*?)\s*```/gi;
    const matches: string[] = [];
    let match: RegExpExecArray | null;

    while ((match = codeBlockRegex.exec(raw)) !== null) {
      if (match[1] && match[1].trim()) {
        matches.push(match[1].trim());
      }
    }

    const jsonBlocks = matches.filter(b => b.includes('{') || b.includes('['));
    const candidateBlocks = jsonBlocks.length > 0 ? jsonBlocks : matches;

    for (const block of candidateBlocks) {
      const parsed = this.repairAndParse(block);
      if (parsed !== null && typeof parsed === 'object') {
        console.log(`[CommonJsonParser${ctx}] Successfully parsed JSON from markdown block:`, Object.keys(parsed));
        return parsed as T;
      }
    }

    // 4. Complete top-level object: Extract from FIRST '{' to LAST '}'
    const firstBrace = raw.indexOf('{');
    const lastBrace = raw.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      const braceSub = raw.substring(firstBrace, lastBrace + 1);
      const parsedBraceSub = this.repairAndParse(braceSub);
      if (parsedBraceSub !== null && typeof parsedBraceSub === 'object') {
        console.log(`[CommonJsonParser${ctx}] Successfully parsed JSON from first '{' to last '}':`, Object.keys(parsedBraceSub));
        return parsedBraceSub as T;
      }
    }

    // 5. Complete top-level array: Extract from FIRST '[' to LAST ']'
    const firstBracket = raw.indexOf('[');
    const lastBracket = raw.lastIndexOf(']');
    if (firstBracket !== -1 && lastBracket > firstBracket) {
      const bracketSub = raw.substring(firstBracket, lastBracket + 1);
      const parsedBracketSub = this.repairAndParse(bracketSub);
      if (parsedBracketSub !== null && Array.isArray(parsedBracketSub)) {
        console.log(`[CommonJsonParser${ctx}] Successfully parsed JSON array from first '[' to last ']'.`);
        return parsedBracketSub as T;
      }
    }

    // 6. Extract structurally balanced TOP-LEVEL { ... } or [ ... ] blocks
    const topLevelBalancedBlocks = this.extractBalancedBlocks(raw, true);
    // Reverse candidate order so that actual generated JSON (at the end) takes priority over echoed prompt text (at the start)
    for (const block of topLevelBalancedBlocks.reverse()) {
      const parsedBlock = this.repairAndParse(block);
      if (parsedBlock !== null && typeof parsedBlock === 'object') {
        console.log(`[CommonJsonParser${ctx}] Successfully parsed JSON from top-level balanced candidate block:`, Object.keys(parsedBlock));
        return parsedBlock as T;
      }
    }

    // 7. Fallback: all balanced blocks sorted by length descending (outer/larger containers take precedence over tiny inner fragments)
    const allBalancedBlocks = this.extractBalancedBlocks(raw, false);
    allBalancedBlocks.sort((a, b) => b.length - a.length);
    for (const block of allBalancedBlocks) {
      const parsedBlock = this.repairAndParse(block);
      if (parsedBlock !== null && typeof parsedBlock === 'object') {
        console.log(`[CommonJsonParser${ctx}] Successfully parsed JSON from fallback balanced block:`, Object.keys(parsedBlock));
        return parsedBlock as T;
      }
    }

    // 7. Truncated JSON recovery: Substring from FIRST '{' to END of text
    if (firstBrace !== -1) {
      const truncatedObj = raw.substring(firstBrace);
      const parsedTrunc = this.repairAndParse(truncatedObj);
      if (parsedTrunc !== null && typeof parsedTrunc === 'object') {
        console.log(`[CommonJsonParser${ctx}] Successfully parsed JSON from first '{' to end of text:`, Object.keys(parsedTrunc));
        return parsedTrunc as T;
      }
    }

    // 8. Truncated JSON array recovery: Substring from FIRST '[' to END of text
    if (firstBracket !== -1) {
      const truncatedArr = raw.substring(firstBracket);
      const parsedTruncArr = this.repairAndParse(truncatedArr);
      if (parsedTruncArr !== null) {
        console.log(`[CommonJsonParser${ctx}] Successfully parsed JSON array from first '[' to end of text.`);
        return parsedTruncArr as T;
      }
    }

    // 9. Last-resort fallback: Substring from LAST '{' to END of text
    const lastBraceIndex = raw.lastIndexOf('{');
    if (lastBraceIndex !== -1 && lastBraceIndex !== firstBrace) {
      const truncatedObj = raw.substring(lastBraceIndex);
      const parsedTrunc = this.repairAndParse(truncatedObj);
      if (parsedTrunc !== null && typeof parsedTrunc === 'object') {
        console.log(`[CommonJsonParser${ctx}] Successfully parsed JSON from last '{' to end of text:`, Object.keys(parsedTrunc));
        return parsedTrunc as T;
      }
    }

    // STRICT - NO FALLBACK DUMMY OBJECT: Throw clean error if JSON cannot be parsed
    console.error(`[CommonJsonParser Error${ctx}] Failed to parse valid JSON from AI output:\n${raw}`);
    throw new Error(`[CommonJsonParser${ctx}] Could not parse valid JSON from AI response. Raw output excerpt: "${raw.slice(0, 200)}..."`);
  }
}
