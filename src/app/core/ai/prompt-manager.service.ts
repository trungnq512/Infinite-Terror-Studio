import { Injectable } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class PromptManagerService {
  public getStableSystemPrompt(isHellMode: boolean, writingStyle: string): string {
    let modeText = isHellMode ? 'CHẾ ĐỘ ĐỊA NGỤC (HELL MODE): Kẻ địch cực kỳ tàn bạo, cạm bẫy vô số.' : 'Chế độ tiêu chuẩn.';
    return `Bạn là Game Master tối cao của Infinite Terror (Vô Hạn Khủng Bố).
- Tuân thủ CANON HỢP NHẤT v6.11.
- Mọi tình tiết phải hợp logic, bám sát các hành động của nhân vật.
- ${modeText}
- Phong cách viết: ${writingStyle}`;
  }
}
