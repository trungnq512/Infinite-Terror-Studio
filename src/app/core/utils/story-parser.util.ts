/**
 * Utility for parsing and formatting Skills and Items in Infinite Terror Studio.
 * Handles:
 * 1. Structuring raw Item and Skill strings (categorization, source, usage).
 * 2. Scanning story narratives for regex patterns/keywords to extract discovered items and skills automatically.
 */

export interface FormattedItem {
  name: string;
  title: string;
  description: string;
  source: string;
  usageInstructions: string;
  kind: 'item';
  tags: string[];
}

export interface FormattedSkill {
  name: string;
  title: string;
  description: string;
  category: 'active' | 'passive' | 'buff_debuff';
  kind: 'skill';
  tags: string[];
}

export class StoryParserUtil {
  /**
   * Cleans a raw name matched by regex
   */
  public static cleanName(name: string): string {
    if (!name) return '';
    let cleaned = name.trim();
    // Remove leading/trailing quotes, dots, commas, parentheses
    cleaned = cleaned.replace(/^["'«“‘\[\(]+|["'»”’\]\)]+$/g, '');
    // Capitalize first letter
    if (cleaned.length > 0) {
      cleaned = cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
    }
    return cleaned.trim();
  }

  /**
   * Dedicated parsing function that processes character 'Talents' (e.g. from humanTalents string)
   * and converts them into structured Skill objects.
   * Analyzes the text and maps it to cool RPG/Infinity styled titles while preserving the whole talent text in description.
   */
  public static parseTalentsToSkills(humanTalents: string): Array<FormattedSkill> {
    if (!humanTalents) return [];
    
    // Split on explicit punctuation: commas, semicolons, or newlines
    const rawParts = humanTalents
      .split(/[,\;\n]/)
      .map(p => p.trim())
      .filter(p => p.length > 0);
      
    const skills: FormattedSkill[] = [];
    const seenNames = new Set<string>();

    for (const part of rawParts) {
      const lower = part.toLowerCase();
      // Skip common filler words
      if (lower === 'không có' || lower === 'không' || lower === 'năng khiếu' || lower === 'sở trường') {
        continue;
      }

      if (!seenNames.has(lower)) {
        seenNames.add(lower);
        
        // Analyze and map to a cool RPG/Infinity-style title
        let coolTitle = '';
        
        if (
          lower.includes('vũ khí nóng') || 
          lower.includes('vũ khí lạnh') || 
          lower.includes('sử dụng súng') || 
          lower.includes('bắn súng') || 
          lower.includes('xạ kích') ||
          lower.includes('kiếm thuật') ||
          lower.includes('dao găm')
        ) {
          coolTitle = 'Bậc Thầy Khí Giới / Master of Arms';
        } else if (
          lower.includes('mùi hương') || 
          lower.includes('màu sắc') || 
          lower.includes('ngửi') || 
          lower.includes('khứu giác')
        ) {
          coolTitle = 'Khứu Giác Đồng Cảm / Synesthetic Olfaction';
        } else if (
          lower.includes('cận chiến') || 
          lower.includes('võ thuật') || 
          lower.includes('đấm') || 
          lower.includes('đá') || 
          lower.includes('võ sĩ')
        ) {
          coolTitle = 'Đấu Sĩ Thượng Thừa / Master of Combat & Martial Arts';
        } else if (
          lower.includes('sơ cứu') || 
          lower.includes('y tế') || 
          lower.includes('băng bó') || 
          lower.includes('thuốc') ||
          lower.includes('bác sĩ')
        ) {
          coolTitle = 'Y Sĩ Dã Chiến / Combat Medic';
        } else if (
          lower.includes('bơi lội') || 
          lower.includes('bơi') || 
          lower.includes('lặn')
        ) {
          coolTitle = 'Kình Ngư Sinh Tồn / Survival Swimmer';
        } else if (
          lower.includes('chạy') || 
          lower.includes('thể lực') || 
          lower.includes('điền kinh') || 
          lower.includes('dai sức') || 
          lower.includes('bền bỉ')
        ) {
          coolTitle = 'Sức Bền Vô Hạn / Endless Stamina';
        } else if (
          lower.includes('bình tĩnh') || 
          lower.includes('tâm lý') || 
          lower.includes('thần kinh') || 
          lower.includes('căng thẳng')
        ) {
          coolTitle = 'Ý Chí Thép / Cold-Blooded Focus';
        } else if (
          lower.includes('lập trình') || 
          lower.includes('máy tính') || 
          lower.includes('hack') || 
          lower.includes('công nghệ')
        ) {
          coolTitle = 'Chuyên Gia Công Nghệ / Tech Specialist';
        } else if (
          lower.includes('trí nhớ') || 
          lower.includes('sơ đồ') || 
          lower.includes('ghi nhớ') || 
          lower.includes('nhớ')
        ) {
          coolTitle = 'Trí Nhớ Siêu Phàm / Eidetic Memory';
        } else if (
          lower.includes('lý luận') || 
          lower.includes('logic') || 
          lower.includes('phân tích') || 
          lower.includes('suy luận')
        ) {
          coolTitle = 'Tư Duy Khai Sáng / Analytical Mind';
        } else if (
          lower.includes('bẻ khóa') || 
          lower.includes('sửa khóa') || 
          lower.includes('mở khóa')
        ) {
          coolTitle = 'Chuyên Gia Đột Nhập / Master Locksmith';
        } else if (
          lower.includes('tàng hình') || 
          lower.includes('ẩn nấp') || 
          lower.includes('ẩn mình') || 
          lower.includes('trốn')
        ) {
          coolTitle = 'Bóng Ma Ẩn Nấp / Stealth Master';
        } else if (
          lower.includes('bay') || 
          lower.includes('bay lượn')
        ) {
          coolTitle = 'Thượng Đế Chi Dực / Wings of Ascension';
        } else if (
          lower.includes('phản xạ') || 
          lower.includes('nhạy bén') || 
          lower.includes('giác quan')
        ) {
          coolTitle = 'Phản Xạ Thần Kinh / Reflex Overdrive';
        } else {
          // Dynamic generation if no preset matched: capitalize and format beautifully
          coolTitle = part.charAt(0).toUpperCase() + part.slice(1);
          if (coolTitle.length > 40) {
            // If the sentence is very long, make it a descriptive sub-ability
            coolTitle = 'Năng Lực Đột Biến / Unique Gift';
          }
        }
        
        let description = '';
        if (coolTitle === 'Bậc Thầy Khí Giới / Master of Arms') {
          description = 'Khả năng sử dụng điêu luyện và phản xạ đỉnh cao với tất cả các loại vũ khí nóng và vũ khí lạnh, tối ưu hóa uy lực sát thương dứt điểm.';
        } else if (coolTitle === 'Khứu Giác Đồng Cảm / Synesthetic Olfaction') {
          description = 'Khả năng nhạy cảm khứu giác vượt trội, cho phép nhận thức mùi hương như các dải màu sắc trực quan, dễ dàng truy vết và phát hiện chất độc.';
        } else if (coolTitle === 'Đấu Sĩ Thượng Thừa / Master of Combat & Martial Arts') {
          description = 'Thành thạo kỹ chiến thuật cận chiến, phản công nhanh hiểm hóc và giảm thiểu tối đa sát thương vật lý khi bị tấn công tay không.';
        } else if (coolTitle === 'Y Sĩ Dã Chiến / Combat Medic') {
          description = 'Am hiểu sâu sắc về y học sinh tồn, sơ cứu vết thương khẩn cấp cực nhanh và tăng tỷ lệ phục hồi thể lực của bản thân hoặc đồng đội.';
        } else if (coolTitle === 'Kình Ngư Sinh Tồn / Survival Swimmer') {
          description = 'Phổi dung tích lớn và cơ bắp thích nghi nước sâu, cho phép lặn lâu nín thở vượt trội và di chuyển linh hoạt dưới nước.';
        } else if (coolTitle === 'Sức Bền Vô Hạn / Endless Stamina') {
          description = 'Hệ tim mạch và cơ xương dẻo dai phi thường, giúp giảm hao phí thể lực khi vận động nặng, chạy bền hoặc đối mặt khủng hoảng kéo dài.';
        } else if (coolTitle === 'Ý Chí Thép / Cold-Blooded Focus') {
          description = 'Tinh thần vững như bàn thạch, miễn nhiễm với các hiệu ứng hoảng loạn, khủng hoảng tâm lý và giữ trạng thái tập trung tuyệt đối dưới áp lực cực độ.';
        } else if (coolTitle === 'Chuyên Gia Công Nghệ / Tech Specialist') {
          description = 'Am hiểu và làm chủ các hệ thống máy tính, lập trình và giải mã công nghệ cao, xâm nhập dữ liệu mật một cách nhanh chóng.';
        } else if (coolTitle === 'Trí Nhớ Siêu Phàm / Eidetic Memory') {
          description = 'Khả năng ghi nhớ hình ảnh và cấu trúc không gian tuyệt đối, tái hiện bản đồ và manh mối hoàn hảo trong tâm trí.';
        } else if (coolTitle === 'Tư Duy Khai Sáng / Analytical Mind') {
          description = 'Bộ não xử lý logic tốc độ cao, phân tích và suy luận chính xác các manh mối mơ hồ và giải mã các câu đố hiểm hóc của môi trường.';
        } else if (coolTitle === 'Chuyên Gia Đột Nhập / Master Locksmith') {
          description = 'Đôi tay cực kỳ khéo léo, bẻ khóa cơ và mở các cơ chế khóa phức tạp nhanh chóng mà không gây ra tiếng động lớn.';
        } else if (coolTitle === 'Bóng Ma Ẩn Nấp / Stealth Master') {
          description = 'Di chuyển không tiếng động, tận dụng tối đa bóng tối và vật cản để che giấu sự hiện diện khỏi tầm mắt kẻ thù.';
        } else if (coolTitle === 'Thượng Đế Chi Dực / Wings of Ascension') {
          description = 'Khả năng giữ thăng bằng hoàn hảo trên không, nhảy cao và giảm thiểu sát thương khi rơi từ trên cao.';
        } else if (coolTitle === 'Phản Xạ Thần Kinh / Reflex Overdrive') {
          description = 'Hệ thần kinh nhạy bén vượt giới hạn người thường, nhận biết mối đe dọa trước khi chúng diễn ra và né tránh phản xạ tự nhiên.';
        } else {
          description = `Năng lực đặc biệt: ${part.charAt(0).toLowerCase() + part.slice(1)}. Cho phép tối ưu hóa các quyết định tương tác trong tình huống hiểm nghèo bối cảnh tương ứng.`;
        }
        
        // Determine Category (Active, Passive, Buff/Debuff) based on the original part text
        let category: 'active' | 'passive' | 'buff_debuff' = 'passive';
        if (
          lower.includes('chủ động') || 
          lower.includes('kích hoạt') || 
          lower.includes('thi triển') || 
          lower.includes('vận công')
        ) {
          category = 'active';
        } else if (
          lower.includes('trạng thái') || 
          lower.includes('hiệu ứng') || 
          lower.includes('bị thương') || 
          lower.includes('trúng độc') || 
          lower.includes('chấn thương') ||
          lower.includes('suy yếu') || 
          lower.includes('chảy máu') || 
          lower.includes('buff') || 
          lower.includes('debuff')
        ) {
          category = 'buff_debuff';
        }

        skills.push({
          name: coolTitle,
          title: coolTitle,
          description,
          category,
          kind: 'skill',
          tags: ['parsed-skill', category]
        });
      }
    }

    // Fallback if no skills parsed
    if (skills.length === 0) {
      skills.push({
        name: 'Ý chí kiên định',
        title: 'Ý chí kiên định',
        description: 'Khả năng giữ bình tĩnh trước áp lực và nỗi sợ hãi tột cùng.',
        category: 'passive',
        kind: 'skill',
        tags: ['parsed-skill', 'passive']
      });
    }

    return skills;
  }

  /**
   * Intelligently categorizes and formats a skill
   */
  public static formatSkill(name: string, rawDesc?: string): FormattedSkill {
    const cleanName = this.cleanName(name);
    const desc = (rawDesc || '').trim();
    
    // Determine Category
    let category: 'active' | 'passive' | 'buff_debuff' = 'passive';
    const lowerName = cleanName.toLowerCase();
    const lowerDesc = desc.toLowerCase();

    const isBuffDebuff = 
      lowerName.includes('trạng thái') || 
      lowerName.includes('hiệu ứng') || 
      lowerName.includes('bị thương') || 
      lowerName.includes('trúng độc') || 
      lowerName.includes('chấn thương') ||
      lowerDesc.includes('tạm thời') || 
      lowerDesc.includes('suy yếu') || 
      lowerDesc.includes('chảy máu') || 
      lowerDesc.includes('buff') || 
      lowerDesc.includes('debuff');

    const isActive = 
      lowerName.includes('chủ động') || 
      lowerName.includes('kích hoạt') || 
      lowerName.includes('thi triển') || 
      lowerName.includes('vận công') ||
      lowerDesc.includes('kích hoạt để') || 
      lowerDesc.includes('thi triển') || 
      lowerDesc.includes('sử dụng chủ động') || 
      lowerDesc.includes('chủ động kích hoạt');

    if (isBuffDebuff) {
      category = 'buff_debuff';
    } else if (isActive) {
      category = 'active';
    } else {
      category = 'passive';
    }

    // Prepare default descriptions if empty or enrich them
    let finalDesc = desc;
    if (!finalDesc) {
      if (lowerName.includes('bắn súng') || lowerName.includes('súng')) {
        finalDesc = 'Khả năng xạ kích chính xác, giảm thiểu độ giật của súng và tăng khả năng phản xạ khi ngắm bắn.';
      } else if (lowerName.includes('khóa gen') || lowerName.includes('gene')) {
        finalDesc = 'Trạng thái giải phóng tiềm năng sinh học của tế bào cơ thể, gia tăng vượt trội mọi chỉ số thuộc tính cơ bản trong thời gian ngắn.';
        category = 'active';
      } else if (lowerName.includes('võ thuật') || lowerName.includes('cận chiến') || lowerName.includes('đấm')) {
        finalDesc = 'Kỹ năng chiến đấu tay không chuyên nghiệp, thành thạo các thế thủ, né tránh và phản công hiểm hóc.';
      } else if (lowerName.includes('giác quan') || lowerName.includes('nhạy bén') || lowerName.includes('linh cảm')) {
        finalDesc = 'Giác quan thứ sáu nhạy bén, cảm nhận được nguy hiểm cận kề hoặc các thực thể vô hình trước khi chúng tấn công.';
      } else {
        finalDesc = `Kỹ năng thiên phú đặc biệt hỗ trợ sinh tồn: ${cleanName}.`;
      }
    }

    return {
      name: cleanName,
      title: cleanName,
      description: finalDesc,
      category,
      kind: 'skill',
      tags: ['parsed-skill', category]
    };
  }

  /**
   * Intelligently enriches and formats an item with source and usage instructions
   */
  public static formatItem(name: string, rawDesc?: string): FormattedItem {
    const cleanName = this.cleanName(name);
    const desc = (rawDesc || '').trim();

    let finalDesc = desc;
    let source = '';
    let usageInstructions = '';

    // Intelligently parse fields if they exist in raw description
    const sourceMatch = desc.match(/(?:nguồn gốc|source|tìm thấy ở)[:\-]\s*([^.\n]+)/i);
    const usageMatch = desc.match(/(?:hướng dẫn|công dụng|cách dùng|sử dụng|usage)[:\-]\s*([^.\n]+)/i);

    if (sourceMatch) {
      source = sourceMatch[1].trim();
      finalDesc = finalDesc.replace(sourceMatch[0], '');
    }
    if (usageMatch) {
      usageInstructions = usageMatch[1].trim();
      finalDesc = finalDesc.replace(usageMatch[0], '');
    }

    // Clean up descriptive text
    finalDesc = finalDesc.replace(/Vật dụng mang theo ban đầu[:\-]\s*/gi, '').trim();
    if (!finalDesc || finalDesc === cleanName) {
      if (cleanName.toLowerCase().includes('đèn pin')) {
        finalDesc = 'Đèn pin chiếu sáng tầm xa, sử dụng pin lithium bền bỉ, hữu dụng trong các góc tối hẹp.';
      } else if (cleanName.toLowerCase().includes('dao') || cleanName.toLowerCase().includes('búa') || cleanName.toLowerCase().includes('rìu')) {
        finalDesc = 'Công cụ/Vũ khí thô sơ có độ bền cao, vừa có thể dùng cắt gọt vật liệu vừa làm vũ khí cận chiến tự vệ.';
      } else if (cleanName.toLowerCase().includes('bật lửa')) {
        finalDesc = 'Bật lửa ga hoặc bật lửa điện chống gió, cung cấp nguồn sáng khẩn cấp và nhóm lửa sinh tồn.';
      } else if (cleanName.toLowerCase().includes('điện thoại')) {
        finalDesc = 'Thiết bị di động thông minh cá nhân. Có thể dùng làm đèn pin khẩn cấp hoặc ghi âm, chụp ảnh manh mối.';
      } else if (cleanName.toLowerCase().includes('súng') || cleanName.toLowerCase().includes('đạn')) {
        finalDesc = 'Vũ khí nóng cầm tay có uy lực sát thương cao, dùng để đẩy lùi các mối đe dọa sinh học tầm trung.';
      } else if (cleanName.toLowerCase().includes('băng gạc') || cleanName.toLowerCase().includes('thuốc') || cleanName.toLowerCase().includes('spray')) {
        finalDesc = 'Dụng cụ y tế khẩn cấp, có tác dụng khử trùng vết thương và cầm máu nhanh chóng.';
      } else {
        finalDesc = `Vật dụng sinh tồn cá nhân hỗ trợ cho các tình huống khẩn cấp: ${cleanName}.`;
      }
    }

    // Infer Source if empty
    if (!source) {
      const lowerName = cleanName.toLowerCase();
      if (lowerName.includes('dao đa năng') || lowerName.includes('bật lửa điện') || lowerName.includes('điện thoại') || lowerName.includes('ví tiền')) {
        source = 'Vật dụng mang theo ban đầu khi nhập cảnh';
      } else if (lowerName.includes('chìa khóa') || lowerName.includes('bản đồ') || lowerName.includes('tài liệu') || lowerName.includes('nhật ký')) {
        source = 'Khu vực khám phá cốt truyện / Manh mối bối cảnh';
      } else if (lowerName.includes('băng gạc') || lowerName.includes('thuốc') || lowerName.includes('hộp y tế')) {
        source = 'Tủ thuốc cứu thương hoặc khu vực hậu cần';
      } else if (lowerName.includes('súng') || lowerName.includes('đạn') || lowerName.includes('rìu')) {
        source = 'Cơ giới phòng vệ hoặc chế tạo từ xưởng';
      } else {
        source = 'Tìm kiếm được trong môi trường sinh tồn';
      }
    }

    // Infer Usage Instructions if empty
    if (!usageInstructions) {
      const lowerName = cleanName.toLowerCase();
      if (lowerName.includes('băng gạc') || lowerName.includes('thuốc') || lowerName.includes('spray')) {
        usageInstructions = 'Sử dụng trực tiếp lên vết thương hở để cầm máu và phục hồi thể trạng.';
      } else if (lowerName.includes('đèn pin') || lowerName.includes('bật lửa')) {
        usageInstructions = 'Kích hoạt để xua tan bóng tối hoặc tạo nguồn nhiệt đốt cháy.';
      } else if (lowerName.includes('chìa khóa')) {
        usageInstructions = 'Sử dụng để mở cánh cửa hoặc ổ khóa tương ứng đã phát hiện.';
      } else if (lowerName.includes('súng') || lowerName.includes('rìu') || lowerName.includes('dao')) {
        usageInstructions = 'Trang bị trên tay để tự vệ và tấn công các mối hiểm họa cận kề.';
      } else if (lowerName.includes('điện thoại')) {
        usageInstructions = 'Kích hoạt camera để phóng to tầm nhìn hoặc dùng đèn flash rọi sáng.';
      } else {
        usageInstructions = 'Kích hoạt hoặc sử dụng gián tiếp trong các tình huống tương tác môi trường.';
      }
    }

    return {
      name: cleanName,
      title: cleanName,
      description: finalDesc,
      source,
      usageInstructions,
      kind: 'item',
      tags: ['parsed-item']
    };
  }

  /**
   * Automatically monitors a list of narratives, scans for item/skill keywords using regex,
   * and extracts newly discovered items/skills that are not yet in the codex list.
   */
  public static monitorAndExtractFromNarratives(
    narratives: Array<{ narrative: string }>,
    existingEntries: Array<{ name: string; kind: string }>
  ): Array<FormattedItem | FormattedSkill> {
    const newlyExtracted: Array<FormattedItem | FormattedSkill> = [];
    const existingLowers = new Set(existingEntries.map(e => e.name.toLowerCase().trim()));

    // Regex patterns for items
    // Examples: "Bạn nhặt được một chiếc [Bật lửa ga]", "tìm thấy [chìa khóa Spencer]", "chế tạo [Dao găm điện]"
    const itemRegexes = [
      /(?:nhặt được|tìm thấy|thu hoạch|nhặt lấy|chế tạo|sở hữu thêm|đút vào túi quần|nhận được)\s+([a-z0-9A-ZÀÁÂÃÈÉÊÌÍÒÓÔÕÙÚĂĐĨŨƠàáâãèéêìíòóôõùúăđĩũơƯĂÂĐÊÔƠƯưăâđêôơư\s\-]{3,35})(?=[.,;:!?\s]|$)/gi,
      /(?:vật phẩm|trang bị|vật dụng)[:\-]\s*([a-z0-9A-ZÀÁÂÃÈÉÊÌÍÒÓÔÕÙÚĂĐĨŨƠàáâãèéêìíòóôõùúăđĩũơƯĂÂĐÊÔƠƯưăâđêôơư\s\-]{3,35})(?=[.,;:!?\s]|$)/gi
    ];

    // Regex patterns for skills
    // Examples: "học được kỹ năng [Bắn súng tầm xa]", "khai mở [Khóa gen cấp 1]", "kích hoạt thiên phú [Ngoại lực siêu phàm]"
    const skillRegexes = [
      /(?:học được|khai mở|thức tỉnh|kích hoạt thiên phú|đột phá|học hỏi)\s+(?:kỹ năng|chiêu thức|thiên phú)?\s*([a-z0-9A-ZÀÁÂÃÈÉÊÌÍÒÓÔÕÙÚĂĐĨŨƠàáâãèéêìíòóôõùúăđĩũơƯĂÂĐÊÔƠƯưăâđêôơư\s\-]{3,35})(?=[.,;:!?\s]|$)/gi,
      /(?:kỹ năng|thiên phú|bí thuật)[:\-]\s*([a-z0-9A-ZÀÁÂÃÈÉÊÌÍÒÓÔÕÙÚĂĐĨŨƠàáâãèéêìíòóôõùúăđĩũơƯĂÂĐÊÔƠƯưăâđêôơư\s\-]{3,35})(?=[.,;:!?\s]|$)/gi
    ];

    // List of words to exclude to prevent false positives from regex
    const exclusions = new Set([
      'một', 'hai', 'ba', 'bản đồ', 'lối đi', 'chiếc', 'cánh cửa', 'bí mật', 'vết thương', 
      'nguy hiểm', 'bóng tối', 'gian phòng', 'hành lang', 'bức thư', 'kế hoạch', 'quyết định',
      'phương án', 'lời khuyên', 'thông tin', 'manh mối', 'vật', 'đồ', 'đồ đạc', 'người đàn ông',
      'thanh niên', 'người phụ nữ', 'tiếng hét', 'âm thanh', 'ánh sáng', 'vật lạ'
    ]);

    for (const entry of narratives) {
      const text = entry.narrative || '';
      if (!text) continue;

      // Extract Items
      for (const regex of itemRegexes) {
        regex.lastIndex = 0;
        let match;
        while ((match = regex.exec(text)) !== null) {
          if (match[1]) {
            const rawName = match[1].trim();
            const clean = this.cleanName(rawName);
            const lower = clean.toLowerCase();
            if (
              clean.length > 2 && 
              clean.length < 30 &&
              !exclusions.has(lower) && 
              !existingLowers.has(lower) &&
              !newlyExtracted.some(x => x.name.toLowerCase() === lower)
            ) {
              newlyExtracted.push(this.formatItem(clean, `Phát hiện tự động từ câu chuyện: "${clean}"`));
            }
          }
        }
      }

      // Extract Skills
      for (const regex of skillRegexes) {
        regex.lastIndex = 0;
        let match;
        while ((match = regex.exec(text)) !== null) {
          if (match[1]) {
            const rawName = match[1].trim();
            const clean = this.cleanName(rawName);
            const lower = clean.toLowerCase();
            if (
              clean.length > 2 && 
              clean.length < 30 &&
              !exclusions.has(lower) && 
              !existingLowers.has(lower) &&
              !newlyExtracted.some(x => x.name.toLowerCase() === lower)
            ) {
              newlyExtracted.push(this.formatSkill(clean, `Kỹ năng được phát hiện từ bối cảnh chiến đấu hoặc huấn luyện.`));
            }
          }
        }
      }
    }

    return newlyExtracted;
  }
}
