/**
 * Utility for parsing and formatting Skills and Items in Infinite Terror Studio.
 * Handles:
 * 1. Structuring raw Item and Skill strings (categorization, source, usage).
 * 2. Scanning story narratives for regex patterns/keywords to extract discovered items and skills automatically.
 */

import { isAssetOrCurrencyItem } from './side-plot-consolidator.util.js';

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
  activationType?: 'active' | 'passive';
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
  public static parseTalentsToSkills(
    humanTalents: string,
    stats?: Record<string, number>
  ): Array<FormattedSkill> {
    if (!humanTalents) return [];
    
    // Calculate average stat to determine baseline proficiency tier
    let avgStat = 18; // Default normal human baseline if stats unknown
    if (stats && typeof stats === 'object') {
      const vals = Object.values(stats).filter(v => typeof v === 'number') as number[];
      if (vals.length > 0) {
        avgStat = vals.reduce((a, b) => a + b, 0) / vals.length;
      }
    }
    
    // Determine tier:
    // - basic (<22): Able to... / Basic / Khả năng...
    // - proficient (22-28): Might / Proficient / Thành thạo...
    // - master (>=29): Master / Bậc thầy / Thượng thừa...
    const tier = avgStat >= 29 ? 'master' : (avgStat >= 22 ? 'proficient' : 'basic');
    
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
        
        let coolTitle = '';
        let description = '';
        
        if (
          lower.includes('vũ khí nóng') || 
          lower.includes('vũ khí lạnh') || 
          lower.includes('sử dụng súng') || 
          lower.includes('bắn súng') || 
          lower.includes('xạ kích') ||
          lower.includes('kiếm thuật') ||
          lower.includes('dao găm')
        ) {
          if (tier === 'basic') {
            coolTitle = 'Khả Năng Sử Dụng Súng / Basic Marksmanship';
            description = 'Có khả năng thao tác, sử dụng và ngắm bắn các loại súng hoặc vũ khí cá nhân ở mức cơ bản.';
          } else if (tier === 'proficient') {
            coolTitle = 'Thành Thạo Xạ Kích / Proficient Marksman';
            description = 'Thành thạo kỹ thuật ngắm bắn, phản xạ dã chiến và làm chủ đa dạng vũ khí nóng/vũ khí lạnh.';
          } else {
            coolTitle = 'Bậc Thầy Khí Giới / Master of Arms';
            description = 'Khả năng sử dụng điêu luyện và phản xạ đỉnh cao với tất cả các loại vũ khí nóng và vũ khí lạnh, tối ưu hóa uy lực sát thương dứt điểm.';
          }
        } else if (
          lower.includes('mùi hương') || 
          lower.includes('màu sắc') || 
          lower.includes('ngửi') || 
          lower.includes('khứu giác')
        ) {
          if (tier === 'basic') {
            coolTitle = 'Giác Quan Nhạy Mùi / Basic Olfactory Sense';
            description = 'Khứu giác nhạy bén hơn mức bình thường, nhận biết nhanh các loại mùi lạ hoặc chất hóa học cơ bản.';
          } else if (tier === 'proficient') {
            coolTitle = 'Khứu Giác Tinh Tế / Proficient Olfaction';
            description = 'Phân biệt chi tiết các luồng mùi hương, hỗ trợ nhận biết nguy hiểm và truy vết mục tiêu dã chiến.';
          } else {
            coolTitle = 'Khứu Giác Đồng Cảm / Synesthetic Olfaction';
            description = 'Khả năng nhạy cảm khứu giác vượt trội, cho phép nhận thức mùi hương như các dải màu sắc trực quan, dễ dàng truy vết và phát hiện chất độc.';
          }
        } else if (
          lower.includes('cận chiến') || 
          lower.includes('võ thuật') || 
          lower.includes('đấm') || 
          lower.includes('đá') || 
          lower.includes('võ sĩ')
        ) {
          if (tier === 'basic') {
            coolTitle = 'Kỹ Năng Cận Chiến / Basic Hand-to-Hand';
            description = 'Biết các thế tự vệ cơ bản, di chuyển né tránh và ra đòn phản công khi đối đầu trực diện.';
          } else if (tier === 'proficient') {
            coolTitle = 'Thành Thạo Võ Thuật / Proficient Martial Artist';
            description = 'Thành thạo kỹ chiến thuật cận chiến, phản công nhanh hiểm hóc và giảm thiểu sát thương vật lý khi bị tấn công tay không.';
          } else {
            coolTitle = 'Đấu Sĩ Thượng Thừa / Master of Combat & Martial Arts';
            description = 'Làm chủ mọi trường phái cận chiến, phản xạ xuất thần và hóa giải đòn đánh của kẻ địch với uy lực tối đa.';
          }
        } else if (
          lower.includes('sơ cứu') || 
          lower.includes('y tế') || 
          lower.includes('băng bó') || 
          lower.includes('thuốc') ||
          lower.includes('bác sĩ')
        ) {
          if (tier === 'basic') {
            coolTitle = 'Kỹ Năng Sơ Cứu / Basic First Aid';
            description = 'Biết băng bó vết thương khẩn cấp, rửa vết thương và thực hiện các thao tác y tế dã chiến đơn giản.';
          } else if (tier === 'proficient') {
            coolTitle = 'Thành Thạo Y Tế / Proficient Medic';
            description = 'Am hiểu y học sinh tồn, sơ cứu vết thương khẩn cấp nhanh chóng và tăng tỷ lệ phục hồi thể lực.';
          } else {
            coolTitle = 'Y Sĩ Dã Chiến Thượng Thừa / Master Combat Medic';
            description = 'Am hiểu sâu sắc về y học sinh tồn, phẫu thuật dã chiến cực nhanh và xử lý hoàn hảo các ca chấn thương hiểm nghèo.';
          }
        } else if (
          lower.includes('bơi lội') || 
          lower.includes('bơi') || 
          lower.includes('lặn')
        ) {
          if (tier === 'basic') {
            coolTitle = 'Khả Năng Bơi Lội / Basic Swimming';
            description = 'Biết bơi và duy trì nín thở ngắn trong các môi trường nước dã chiến.';
          } else if (tier === 'proficient') {
            coolTitle = 'Bơi Lội Thành Thạo / Proficient Swimmer';
            description = 'Bơi lội dẻo dai, di chuyển linh hoạt và nín thở ổn định dưới nước.';
          } else {
            coolTitle = 'Kình Ngư Sinh Tồn / Survival Swimmer (Master)';
            description = 'Phổi dung tích lớn và cơ bắp thích nghi nước sâu, cho phép lặn lâu nín thở vượt trội và di chuyển linh hoạt dưới nước.';
          }
        } else if (
          lower.includes('chạy') || 
          lower.includes('thể lực') || 
          lower.includes('điền kinh') || 
          lower.includes('dai sức') || 
          lower.includes('bền bỉ')
        ) {
          if (tier === 'basic') {
            coolTitle = 'Giữ Sức Thể Lực / Basic Endurance';
            description = 'Có khả năng duy trì thể lực ổn định trong các hoạt động vận động vừa phải.';
          } else if (tier === 'proficient') {
            coolTitle = 'Thành Thạo Dẻo Dai / Proficient Stamina';
            description = 'Hệ tim mạch dẻo dai, giúp tiết kiệm thể lực khi chạy bền hoặc đối mặt vận động nặng kéo dài.';
          } else {
            coolTitle = 'Sức Bền Vô Hạn / Endless Stamina (Master)';
            description = 'Hệ tim mạch và cơ xương dẻo dai phi thường, duy trì thể lực đỉnh cao liên tục mà không hề suy giảm.';
          }
        } else if (
          lower.includes('bình tĩnh') || 
          lower.includes('tâm lý') || 
          lower.includes('thần kinh') || 
          lower.includes('căng thẳng')
        ) {
          if (tier === 'basic') {
            coolTitle = 'Giữ Bình Tĩnh / Basic Composure';
            description = 'Biết kiềm chế hoảng loạn cơ bản và giữ đầu óc tỉnh táo trước áp lực bất ngờ.';
          } else if (tier === 'proficient') {
            coolTitle = 'Ý Chí Vững Vàng / Steady Focus';
            description = 'Tinh thần vững vàng, duy trì sự tập trung cao độ và ít bị ảnh hưởng bởi áp lực sợ hãi.';
          } else {
            coolTitle = 'Ý Chí Thép / Cold-Blooded Focus (Master)';
            description = 'Tinh thần vững như bàn thạch, miễn nhiễm với các hiệu ứng hoảng loạn tâm lý và giữ tập trung tuyệt đối dưới áp lực cực độ.';
          }
        } else if (
          lower.includes('lập trình') || 
          lower.includes('máy tính') || 
          lower.includes('hack') || 
          lower.includes('công nghệ')
        ) {
          if (tier === 'basic') {
            coolTitle = 'Hiểu Biết Công Nghệ / Basic Tech Knowledge';
            description = 'Biết sử dụng phần mềm, nhập liệu và thao tác máy tính cơ bản.';
          } else if (tier === 'proficient') {
            coolTitle = 'Thành Thạo Công Nghệ / Proficient Tech User';
            description = 'Am hiểu hệ thống máy tính, lập trình và xử lý dữ liệu dã chiến.';
          } else {
            coolTitle = 'Chuyên Gia Công Nghệ / Master Tech Specialist';
            description = 'Am hiểu và làm chủ các hệ thống máy tính, giải mã công nghệ cao và xâm nhập dữ liệu mật thần tốc.';
          }
        } else if (
          lower.includes('trí nhớ') || 
          lower.includes('sơ đồ') || 
          lower.includes('ghi nhớ') || 
          lower.includes('nhớ')
        ) {
          if (tier === 'basic') {
            coolTitle = 'Khả Năng Ghi Nhớ / Basic Memory';
            description = 'Biết ghi nhớ sơ đồ không gian và mốc địa hình cơ bản.';
          } else if (tier === 'proficient') {
            coolTitle = 'Ghi Nhớ Tốt / Proficient Memory';
            description = 'Khả năng tái hiện sơ đồ không gian và manh mối chính xác trong tâm trí.';
          } else {
            coolTitle = 'Trí Nhớ Siêu Phàm / Master Eidetic Memory';
            description = 'Khả năng ghi nhớ hình ảnh và cấu trúc không gian tuyệt đối, tái hiện bản đồ và manh mối hoàn hảo.';
          }
        } else if (
          lower.includes('lý luận') || 
          lower.includes('logic') || 
          lower.includes('phân tích') || 
          lower.includes('suy luận')
        ) {
          if (tier === 'basic') {
            coolTitle = 'Tư Duy Phân Tích / Basic Analytical Mind';
            description = 'Khả năng suy luận logic cơ bản và đánh giá tình hình thực tế.';
          } else if (tier === 'proficient') {
            coolTitle = 'Tư Duy Sắc Báo / Proficient Analytical Mind';
            description = 'Tư duy logic nhanh nhạy, phân tích các manh mối mơ hồ và phán đoán chính xác.';
          } else {
            coolTitle = 'Tư Duy Khai Sáng / Master Analytical Mind';
            description = 'Bộ não xử lý logic tốc độ cao, giải mã hoàn hảo các câu đố hiểm hóc của môi trường.';
          }
        } else if (
          lower.includes('bẻ khóa') || 
          lower.includes('sửa khóa') || 
          lower.includes('mở khóa')
        ) {
          if (tier === 'basic') {
            coolTitle = 'Kỹ Năng Mở Khóa / Basic Lockpicking';
            description = 'Biết thao tác bẻ các loại khóa cơ đơn giản bằng công cụ thô sơ.';
          } else if (tier === 'proficient') {
            coolTitle = 'Thành Thạo Mở Khóa / Proficient Locksmith';
            description = 'Bẻ khóa cơ và mở các cơ chế khóa phức tạp nhanh chóng.';
          } else {
            coolTitle = 'Chuyên Gia Đột Nhập / Master Locksmith';
            description = 'Đôi tay cực kỳ khéo léo, bẻ khóa cơ và vô hiệu hóa mọi cơ chế khóa phức tạp không tiếng động.';
          }
        } else if (
          lower.includes('tàng hình') || 
          lower.includes('ẩn nấp') || 
          lower.includes('ẩn mình') || 
          lower.includes('trốn')
        ) {
          if (tier === 'basic') {
            coolTitle = 'Khả Năng Ẩn Nấp / Basic Stealth';
            description = 'Biết lợi dụng góc tối và vật cản để di chuyển nhẹ nhàng, hạn chế tiếng động.';
          } else if (tier === 'proficient') {
            coolTitle = 'Ẩn Nấp Khéo Léo / Proficient Stealth';
            description = 'Khéo léo che giấu hành tung, lẩn tránh ánh nhìn và di chuyển không tiếng động.';
          } else {
            coolTitle = 'Bóng Ma Ẩn Nấp / Stealth Master';
            description = 'Di chuyển hoàn toàn vô thanh, tận dụng tối đa bóng tối và vật cản để biến mất khỏi tầm mắt kẻ thù.';
          }
        } else if (
          lower.includes('bay') || 
          lower.includes('bay lượn')
        ) {
          coolTitle = tier === 'master' ? 'Thượng Đế Chi Dực / Wings of Ascension' : 'Khả Năng Bay / Aerial Maneuver';
          description = 'Khả năng giữ thăng bằng trên không, nhảy cao và giảm thiểu sát thương khi rơi.';
        } else if (
          lower.includes('phản xạ') || 
          lower.includes('nhạy bén') || 
          lower.includes('giác quan')
        ) {
          if (tier === 'basic') {
            coolTitle = 'Phản Xạ Cơ Bản / Basic Reflexes';
            description = 'Phản xạ nhanh nhạy trước biến cố bất ngờ.';
          } else if (tier === 'proficient') {
            coolTitle = 'Phản Xạ Nhạy Bến / Proficient Reflexes';
            description = 'Khả năng phản xạ dã chiến nhạy bén, né tránh nguy hiểm kịp thời.';
          } else {
            coolTitle = 'Phản Xạ Thần Kinh / Reflex Overdrive (Master)';
            description = 'Hệ thần kinh nhạy bén vượt giới hạn người thường, nhận biết mối đe dọa trước khi chúng diễn ra.';
          }
        } else {
          const capitalized = part.charAt(0).toUpperCase() + part.slice(1);
          if (tier === 'basic') {
            coolTitle = capitalized.length > 40 ? 'Năng Lực Cơ Bản / Basic Ability' : `Khả Năng ${capitalized} / Able to ${capitalized}`;
            description = `Có khả năng và kinh nghiệm cơ bản về: ${part.charAt(0).toLowerCase() + part.slice(1)}.`;
          } else if (tier === 'proficient') {
            coolTitle = capitalized.length > 40 ? 'Tài Năng Thành Thạo / Proficient Talent' : `Thành Thạo ${capitalized} / Proficient ${capitalized}`;
            description = `Thành thạo thao tác thực chiến và ứng dụng khéo léo về: ${part.charAt(0).toLowerCase() + part.slice(1)}.`;
          } else {
            coolTitle = capitalized.length > 40 ? 'Năng Lực Đột Biến / Unique Gift' : `Bậc Thầy ${capitalized} / Master ${capitalized}`;
            description = `Kỹ năng tinh anh thượng thừa, làm chủ hoàn hảo về: ${part.charAt(0).toLowerCase() + part.slice(1)}.`;
          }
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
          tags: ['parsed-skill', category],
          activationType: category === 'active' ? 'active' : 'passive'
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
      tags: ['parsed-skill', category],
      activationType: category === 'active' ? 'active' : 'passive'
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
    const itemRegexes = [
      /(?:nhặt được|tìm thấy|thu hoạch|nhặt lấy|chế tạo|sở hữu thêm|đút vào túi quần|nhận được)\s+([a-z0-9A-ZÀÁÂÃÈÉÊÌÍÒÓÔÕÙÚĂĐĨŨƠàáâãèéêìíòóôõùúăđĩũơƯĂÂĐÊÔƠƯưăâđêôơư\s\-]{3,35})(?=[.,;:!?\s]|$)/gi,
      /(?:vật phẩm|trang bị|vật dụng)[:\-]\s*([a-z0-9A-ZÀÁÂÃÈÉÊÌÍÒÓÔÕÙÚĂĐĨŨƠàáâãèéêìíòóôõùúăđĩũơƯĂÂĐÊÔƠƯưăâđêôơư\s\-]{3,35})(?=[.,;:!?\s]|$)/gi
    ];

    // Regex patterns for skills
    const skillRegexes = [
      /(?:học được|khai mở|thức tỉnh|kích hoạt thiên phú|đột phá|học hỏi)\s+(?:kỹ năng|chiêu thức|thiên phú)?\s*([a-z0-9A-ZÀÁÂÃÈÉÊÌÍÒÓÔÕÙÚĂĐĨŨƠàáâãèéêìíòóôõùúăđĩũơƯĂÂĐÊÔƠƯưăâđêôơư\s\-]{3,35})(?=[.,;:!?\s]|$)/gi,
      /(?:kỹ năng|thiên phú|bí thuật)[:\-]\s*([a-z0-9A-ZÀÁÂÃÈÉÊÌÍÒÓÔÕÙÚĂĐĨŨƠàáâãèéêìíòóôõùúăđĩũơƯĂÂĐÊÔƠƯưăâđêôơư\s\-]{3,35})(?=[.,;:!?\s]|$)/gi
    ];

    const exclusions = new Set([
      'một', 'hai', 'ba', 'bản đồ', 'lối đi', 'chiếc', 'cánh cửa', 'bí mật', 'vết thương', 
      'nguy hiểm', 'bóng tối', 'gian phòng', 'hành lang', 'bức thư', 'kế hoạch', 'quyết định',
      'phương án', 'lời khuyên', 'thông tin', 'manh mối', 'vật', 'đồ', 'đồ đạc', 'người đàn ông',
      'thanh niên', 'người phụ nữ', 'tiếng hét', 'âm thanh', 'ánh sáng', 'vật lạ',
      'ánh', 'ánh mắt', 'ánh lửa', 'ánh nhìn', 'bóng', 'tiếng', 'bước', 'sự', 'cái', 'con',
      'người', 'nhà', 'phòng', 'khu', 'kho', 'độ', 'điểm', 'giây', 'phút', 'giờ', 'ngày', 'đêm',
      'mức', 'mục', 'mốc', 'lớp', 'bậc', 'cấp', 'khoảng', 'phần', 'nửa', 'đầu', 'đuôi', 'bên',
      'phía', 'trong', 'ngoài', 'trên', 'dưới', 'trước', 'sau', 'giữa', 'cùng', 'này', 'kia',
      'đó', 'ấy', 'nào', 'sao', 'gì', 'ai', 'đâu', 'lúc', 'khi', 'thời', 'nơi', 'chỗ', 'đám',
      'vết', 'luồng', 'tia', 'sợi', 'làn', 'mùi', 'vị', 'sắc', 'hơi', 'khí', 'khói', 'bụi',
      'đất', 'đá', 'lá', 'cỏ', 'cát', 'gỗ', 'máu', 'thịt', 'xương', 'da', 'tóc', 'răng', 'móng'
    ]);

    for (const entry of narratives) {
      const text = entry.narrative || '';
      if (!text) continue;

      const npcSubjectRegex = /(?:trương kiệt|chiêm lam|sở hiên|tân binh|người dẫn đường|người lạ|quái vật|kẻ địch|hắn|gã|y|nàng|cậu ta|họ|đồng đội|tên|bọn|kẻ|npc|quái)\b/i;

      for (const regex of itemRegexes) {
        regex.lastIndex = 0;
        let match;
        while ((match = regex.exec(text)) !== null) {
          if (match[1]) {
            const rawName = match[1].trim();
            const clean = this.cleanName(rawName);
            const lower = clean.toLowerCase();

            // Check if sentence prefix indicates an NPC subject performed the action
            const sentenceStart = Math.max(0, text.lastIndexOf('.', match.index));
            const sentencePrefix = text.substring(sentenceStart, match.index);
            if (npcSubjectRegex.test(sentencePrefix)) {
              continue;
            }

            // Exclude items explicitly marked as belonging to an NPC
            if (lower.includes('của trương kiệt') || lower.includes('của chiêm lam') || lower.includes('của sở hiên') || lower.includes('của tân binh') || lower.includes('của npc') || lower.includes('của kẻ địch')) {
              continue;
            }

            if (clean.length > 2 && clean.length < 30 && !exclusions.has(lower) && !isAssetOrCurrencyItem(lower) && !existingLowers.has(lower) && !newlyExtracted.some(x => x.name.toLowerCase() === lower)) {
              newlyExtracted.push(this.formatItem(clean, `Phát hiện tự động từ câu chuyện: "${clean}"`));
            }
          }
        }
      }

      for (const regex of skillRegexes) {
        regex.lastIndex = 0;
        let match;
        while ((match = regex.exec(text)) !== null) {
          if (match[1]) {
            const rawName = match[1].trim();
            const clean = this.cleanName(rawName);
            const lower = clean.toLowerCase();

            // Check if sentence prefix indicates an NPC subject performed the action
            const sentenceStart = Math.max(0, text.lastIndexOf('.', match.index));
            const sentencePrefix = text.substring(sentenceStart, match.index);
            if (npcSubjectRegex.test(sentencePrefix)) {
              continue;
            }

            // Exclude skills belonging to NPCs
            if (lower.includes('của trương kiệt') || lower.includes('của chiêm lam') || lower.includes('của sở hiên') || lower.includes('của tân binh') || lower.includes('của npc') || lower.includes('của kẻ địch')) {
              continue;
            }

            if (clean.length > 2 && clean.length < 30 && !exclusions.has(lower) && !existingLowers.has(lower) && !newlyExtracted.some(x => x.name.toLowerCase() === lower)) {
              newlyExtracted.push(this.formatSkill(clean, `Kỹ năng được phát hiện từ bối cảnh chiến đấu hoặc huấn luyện.`));
            }
          }
        }
      }
    }
    return newlyExtracted;
  }

  /**
   * Calculates Max Stamina based on character attributes and skill bonuses.
   * Formula: (cellVitality * 4) + (muscleStrength * 2) + (mentalForce * 1) + skillBonus
   */
  public static calculateMaxStamina(
    attributes: { cellVitality: number; muscleStrength: number; mentalForce: number },
    skills: Array<any>
  ): number {
    let skillBonus = 0;
    skills.forEach(s => {
      const name = s.name || s.title || '';
      const lowerTitle = String(name).toLowerCase();
      if (lowerTitle.includes('master') || lowerTitle.includes('bậc thầy') || lowerTitle.includes('thượng thừa')) {
        skillBonus += 30;
      } else if (lowerTitle.includes('proficient') || lowerTitle.includes('thành thạo')) {
        skillBonus += 15;
      } else if (lowerTitle.includes('basic') || lowerTitle.includes('cơ bản') || lowerTitle.includes('khả năng') || lowerTitle.includes('sức bền sinh học') || lowerTitle.includes('biological endurance')) {
        skillBonus += 5;
      }
    });

    const cv = attributes.cellVitality || 20;
    const ms = attributes.muscleStrength || 20;
    const mf = attributes.mentalForce || 20;

    return (cv * 4) + (ms * 2) + (mf * 1) + skillBonus;
  }

  /**
   * Calculates stamina decay or recovery based on action intensity, character efficiency, and familiarity.
   * Returns a delta (positive for recovery, negative for decay).
   */
  public static calculateStaminaDelta(
    intensity: number, // 0 to 100
    attributes: { cellVitality: number; muscleStrength: number; immunity: number },
    isResting: boolean = false,
    isHabituatedOrSkilled: boolean = false
  ): number {
    const cv = attributes.cellVitality || 20;
    const ms = attributes.muscleStrength || 20;
    const im = attributes.immunity || 20;

    if (isResting) {
      const efficiency = (cv + im) / 40;
      // Map intensity 0-100 to base recovery 5-35
      const baseRecovery = 5 + (intensity * 0.3); 
      return Math.round(baseRecovery * Math.max(0.5, efficiency));
    } else {
      const efficiency = (cv + ms) / 40;
      // Light loads (intensity < 10) have minimal or 0 decay
      if (intensity <= 5) return 0;
      if (intensity <= 15) return isHabituatedOrSkilled ? -1 : -2;

      // Map intensity 0-100 to base decay 2-25
      const baseDecay = 2 + (intensity * 0.23); 
      const habituationMultiplier = isHabituatedOrSkilled ? 0.6 : 1.0;
      return -Math.max(1, Math.round((baseDecay * habituationMultiplier) / Math.max(0.5, efficiency)));
    }
  }
}
