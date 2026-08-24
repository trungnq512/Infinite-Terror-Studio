export class NarrativeSanitizerUtil {
  private static readonly BANNED_TERMS_PATTERNS = [
    /\b(game|trò chơi|chế độ game|hệ thống UI|UI|Game Master|Người chơi|giao diện|thanh chỉ số)\b/gi,
  ];

  public static sanitizeProse(narrative: string): string {
    if (!narrative) return '';
    let cleaned = narrative;

    // Clean JSON markdown codeblocks if accidentally included
    cleaned = cleaned.replace(/^```json\s*/i, '').replace(/\s*```$/, '').trim();

    // Remove direct questions to player or trailing questions at the end of story
    cleaned = this.removeEndingQuestions(cleaned);

    return cleaned;
  }

  /**
   * Enforces the contract rule: NO questions at the end of the narrative story or response.
   */
  public static removeEndingQuestions(text: string): string {
    if (!text) return '';
    let cleaned = text.trim();

    // Loop to remove trailing lines or sentences that end with a question mark
    let maxPasses = 5;
    while (maxPasses > 0) {
      const initial = cleaned;

      // Remove standalone question paragraphs/lines at the end
      cleaned = cleaned.replace(/\n\s*[^.\n!?]*\?\s*$/i, '').trim();

      // Remove trailing question phrases like "Bạn sẽ làm gì tiếp theo?", "Liệu bạn có...", "Bạn chọn làm gì?" at the end of the narrative
      cleaned = cleaned.replace(/(?:[\.\!\?]\s*|\n|^)(?:Bạn|Nó|Họ|Ai|Liệu|Hành động|Quyết định|Lựa chọn)[^.\n!?]*\?\s*$/i, (match) => {
        // Keep sentence ending if present before the question
        if (match.startsWith('.') || match.startsWith('!')) {
          return match.charAt(0);
        }
        return '';
      }).trim();

      // Remove any trailing question sentence ending with '?'
      cleaned = cleaned.replace(/\s*[^.\n!?]+\?\s*$/i, '').trim();

      if (cleaned === initial) break;
      maxPasses--;
    }

    // Safety check: if there is still a trailing '?', convert it or trim it
    if (cleaned.endsWith('?')) {
      cleaned = cleaned.slice(0, -1).trim();
      if (cleaned && !/[.!]$/.test(cleaned)) {
        cleaned += '.';
      }
    }

    return cleaned;
  }
}
