export function validateOccupation(occupation: string): { valid: boolean; reason?: string } {
  const occTrimmed = (occupation || '').trim();
  if (!occTrimmed) {
    return { valid: true };
  }
  if (occTrimmed.length < 2) {
    return { valid: false, reason: 'Nghề nghiệp phải có ít nhất 2 ký tự.' };
  }

  const occLower = occTrimmed.toLowerCase();

  const supernaturalKeywords = [
    'pháp sư', 'phù thủy', 'tu tiên', 'tu sĩ', 'thần tiên', 'thánh nữ', 'thần chết',
    'ma vương', 'quỷ vương', 'ma cà rồng', 'người sói', 'thầy pháp', 'đại đế', 'chủ thần',
    'thần thánh', 'tiên nhân', 'vô địch', 'thầy cúng', 'thần thông', 'nguyệt thần'
  ];

  for (const kw of supernaturalKeywords) {
    if (occLower.includes(kw)) {
      return {
        valid: false,
        reason: `Nghề nghiệp chứa yếu tố siêu nhiên hoặc hư cấu ("${kw}") không thuộc giới hạn con người đời thường.`
      };
    }
  }

  const superheroKeywords = [
    'siêu nhân', 'người nhện', 'spider-man', 'spiderman', 'batman', 'superman',
    'iron man', 'captain america', 'thor', 'cyborg', 'robot', 'người ngoài hành tinh',
    'alien', 'mutant', 'x-man', 'god', 'hệ thống'
  ];

  for (const kw of superheroKeywords) {
    if (occLower.includes(kw)) {
      return {
        valid: false,
        reason: `Nghề nghiệp chứa danh xưng viễn tưởng hoặc siêu anh hùng ("${kw}") không hợp lệ.`
      };
    }
  }

  const godlikeKeywords = [
    'chúa tể', 'sát thủ xuyên không', 'thần chém gió', 'bá chủ', 'đế vương', 'đại vương',
    'trùm vũ trụ', 'vô địch thiên hạ'
  ];

  for (const kw of godlikeKeywords) {
    if (occLower.includes(kw)) {
      return {
        valid: false,
        reason: `Nghề nghiệp chứa danh xưng phi thực tế ("${kw}") không hợp lệ.`
      };
    }
  }

  return { valid: true };
}

export function validateHumanTalents(talents: string): { valid: boolean; reason?: string } {
  const talentTrimmed = (talents || '').trim();
  if (!talentTrimmed) {
    return { valid: true };
  }

  if (talentTrimmed.length > 300) {
    return { valid: false, reason: 'Tài lẻ / Năng khiếu không được vượt quá 300 ký tự.' };
  }

  const talentLower = talentTrimmed.toLowerCase();

  const illegalPowers = [
    'phép thuật', 'ma pháp', 'ma thuật', 'nội lực', 'tu tiên', 'bất tử', 'toàn năng',
    'phun lửa', 'bắn tia', 'laser', 'plasma', 'bay', 'lượn', 'lơ lửng', 'không trung', 'trên trời', 'tàng hình', 'đọc suy nghĩ', 'đọc tâm trí',
    'thôi miên điều khiển', 'di chuyển tức thời', 'xuyên tường', 'điều khiển thời gian',
    'biến hình', 'thấu thị', 'thiên nhãn', 'chữa lành mọi', 'hồi máu', 'pháp bảo', 'hệ thống',
    'siêu năng lực', 'sức mạnh thần', 'bất hoại', 'phân thân', 'huyết thống', 'mangekyou',
    'sharingan', 'death note', 'teleport', 'telekinesis', 'spider-man', 'superman',
    'iron man', 'batman', 'triệu hồi', 'ngoài hành tinh', 'vũ trụ'
  ];

  for (const kw of illegalPowers) {
    if (talentLower.includes(kw)) {
      return {
        valid: false,
        reason: `Tài lẻ chứa năng lực siêu nhiên, ma thuật hoặc sức mạnh phi thực tế ("${kw}") không thuộc giới hạn con người đời thường.`
      };
    }
  }

  return { valid: true };
}

export function validateItem(name: string): { valid: boolean; reason?: string } {
  const itemLower = name.toLowerCase();

  const illegalServerKeywords = [
    'kiếm có linh hồn', 'nhẫn không gian', 'pháp bảo', 'linh đan', 'ma thuật',
    'súng laser', 'súng plasma', 'bình máu', 'ma pháp', 'thần dược', 'gậy phép', 'bí kíp'
  ];

  for (const kw of illegalServerKeywords) {
    if (itemLower.includes(kw)) {
      return {
        valid: false,
        reason: `Vật phẩm chứa từ khóa siêu nhiên "${kw}" không được phép mang theo.`
      };
    }
  }

  const magicalKeywords = [
    'phép thuật', 'ma pháp', 'ma thuật', 'thần thánh', 'vô địch', 'huyền bí', 'bất tử',
    'linh hồn', 'huyết thống', 'tiên đan', 'linh đơn', 'bí kíp', 'pháp bảo', 'bùa hộ mệnh',
    'gậy phép', 'đũa phép', 'chén thánh', 'vương miện', 'đá vô cực', 'nhẫn ma thuật',
    'excalibur', 'mjolnir', 'găng tay vô cực', 'chấn thiên'
  ];

  for (const kw of magicalKeywords) {
    if (itemLower.includes(kw)) {
      return {
        valid: false,
        reason: `Vật phẩm mang thuộc tính siêu nhiên, phép thuật hoặc thần thoại ("${kw}") không hợp lệ.`
      };
    }
  }

  const futuristicKeywords = [
    'laser', 'plasma', 'lightsaber', 'kiếm ánh sáng', 'giáp nano', 'nanotech',
    'cổng dịch chuyển', 'súng điện từ', 'súng năng lượng',
    'omnitrix', 'tesseract', 'gundam', 'iron man', 'death note', 'mangekyou',
    'sharingan', 'vật thể ngoài hành tinh', 'alien tech', 'phi thuyền', 'ufo'
  ];

  for (const kw of futuristicKeywords) {
    if (itemLower.includes(kw)) {
      return {
        valid: false,
        reason: `Vật phẩm thuộc công nghệ viễn tưởng cao cấp hoặc vũ khí năng lượng tương lai ("${kw}") không hợp lệ.`
      };
    }
  }

  const militaryKeywords = [
    'lựu đạn', 'thuốc nổ', 'tnt', 'c4', 'bazooka', 'pháo', 'tên lửa', 'bom', 'súng chống tăng',
    'mìn', 'súng đại liên', 'súng máy', 'vũ khí hạt nhân'
  ];

  for (const kw of militaryKeywords) {
    if (itemLower.includes(kw)) {
      return {
        valid: false,
        reason: `Vật phẩm là vũ khí quân dụng hạng nặng hoặc chất nổ sát thương diện rộng ("${kw}") không được phép.`
      };
    }
  }

  const unrealisticKeywords = [
    'xe tăng', 'máy bay', 'tau chien', 'tàu chiến', 'ô tô', 'xe máy', 'nhà cửa', 'biệt thự'
  ];

  for (const kw of unrealisticKeywords) {
    if (itemLower === kw || itemLower.includes(' ' + kw) || itemLower.includes(kw + ' ')) {
      return {
        valid: false,
        reason: `Không thể mang theo tài sản lớn hoặc phương tiện giao thông hạng nặng ("${kw}") bên mình.`
      };
    }
  }

  return { valid: true };
}
