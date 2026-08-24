export class NarrativeSanitizerUtil {
  private static readonly BANNED_TERMS_PATTERNS = [
    /\b(game|trò chơi|chế độ game|hệ thống UI|UI|Game Master|Người chơi|giao diện|thanh chỉ số)\b/gi,
  ];

  public static sanitizeProse(narrative: string): string {
    if (!narrative) return '';
    let cleaned = narrative;

    // Clean JSON markdown codeblocks if accidentally included
    cleaned = cleaned.replace(/^```json\s*/i, '').replace(/\s*```$/, '').trim();

    // Remove direct questions to player at the end of story
    cleaned = cleaned.replace(/\n\n\s*(Bạn sẽ làm gì\??|Hành động tiếp theo của bạn là gì\??|Bạn chọn làm gì\??)\s*$/i, '');

    return cleaned;
  }
}
