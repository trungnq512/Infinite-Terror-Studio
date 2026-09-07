export function validateOccupation(occupation: string): { valid: boolean; reason?: string } {
  const occTrimmed = (occupation || '').trim();
  if (!occTrimmed) {
    return { valid: true };
  }
  if (occTrimmed.length < 2) {
    return { valid: false, reason: 'Nghề nghiệp phải có ít nhất 2 ký tự.' };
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
  return { valid: true };
}

export function validateItem(name: string): { valid: boolean; reason?: string } {
  const itemLower = (name || '').trim().toLowerCase();
  if (!itemLower) {
    return { valid: true };
  }
  if (itemLower.length < 2) {
    return { valid: false, reason: 'Tên vật phẩm phải có ít nhất 2 ký tự.' };
  }
  return { valid: true };
}
