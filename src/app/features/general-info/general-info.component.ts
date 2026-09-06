import { Component, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { BackButtonComponent } from '../../components/back-button/back-button.component';

export interface InfoTab {
  id: string;
  number: string;
  label: string;
  shortLabel: string;
  keywords: string;
}

@Component({
  selector: 'app-general-info',
  standalone: true,
  imports: [CommonModule, RouterLink, BackButtonComponent],
  templateUrl: './general-info.component.html',
  styleUrl: './general-info.component.scss'
})
export class GeneralInfoComponent {
  searchQuery = signal<string>('');
  activeTab = signal<string>('all');

  readonly tabs: InfoTab[] = [
    {
      id: 'all',
      number: '★',
      label: 'Toàn văn Cẩm nang',
      shortLabel: 'Tất cả',
      keywords: 'toàn văn tổng hợp đầy đủ luật cẩm nang',
    },
    {
      id: 'canon',
      number: '01',
      label: 'Bản sắc Thế giới & Canon',
      shortLabel: 'Canon & Thực tại',
      keywords: 'bản sắc thế giới phim canon divergence rẽ nhánh cánh bướm butterfly foreign entity purge bí mật',
    },
    {
      id: 'principles',
      number: '02',
      label: 'Tối cao Nguyên tắc & DM',
      shortLabel: '8 Nguyên tắc DM',
      keywords: 'nguyên tắc tối cao dungeon master dm plot armor sinh tồn nhân quả thất bại cái chết vĩnh viễn',
    },
    {
      id: 'agency',
      number: '03',
      label: 'Quyền hạn & Chu kỳ Hành động',
      shortLabel: 'Quyền hạn & Sai phạm',
      keywords: 'quyền hạn người chơi agency tuyên bố kết quả outcome world building npc control meta sai phạm',
    },
    {
      id: 'attributes',
      number: '04',
      label: 'Chỉ số & Tố chất Sinh tồn',
      shortLabel: '7 Chỉ số Tố chất',
      keywords: 'thể lực fatigue trí lực tinh thần lực phản xạ cơ bắp tế bào miễn dịch thuộc tính',
    },
    {
      id: 'god-system',
      number: '05',
      label: 'Chủ Thần & Không gian Luân Hồi',
      shortLabel: 'Chủ Thần & Trị liệu',
      keywords: 'chủ thần god system không gian luân hồi quảng trường phòng riêng chữa trị healing thương tật',
    },
    {
      id: 'economy',
      number: '06',
      label: 'Kinh tế Điểm thưởng & Chi tiết',
      shortLabel: 'Điểm & Chi tiết',
      keywords: 'kinh tế điểm thưởng reward points chi tiết phụ tuyến side plot rank f d c b a s ss sss quy đổi giá sàn 500000',
    },
    {
      id: 'shop',
      number: '07',
      label: 'Cửa hàng, Cường hóa & Quá tải',
      shortLabel: 'Cường hóa & Quá tải',
      keywords: 'cửa hàng shop cường hóa huyết thống drawback operational cost quá tải overload capacity throughput tolerance năng lượng',
    },
    {
      id: 'genelock',
      number: '08',
      label: 'Cơ Nhân Tỏa (Gene Lock)',
      shortLabel: 'Khóa Gen',
      keywords: 'cơ nhân tỏa gene lock khóa gen tầng 1 2 3 4 5 bản năng sinh tử ánh sáng tâm linh',
    },
    {
      id: 'initialization',
      number: '09',
      label: 'Khởi đầu & Người dẫn nhập',
      shortLabel: 'Tân binh & Dẫn nhập',
      keywords: 'khởi đầu việt nam 2026 câu hỏi yes no người dẫn nhập phục dựng construct đoàn diệt tân binh',
    },
    {
      id: 'guide',
      number: '10',
      label: 'Hướng Dẫn Sử Dụng & Cấu Hình App',
      shortLabel: 'Hướng dẫn sử dụng',
      keywords: 'hướng dẫn sử dụng app google login đăng nhập gemini api key multi project nhiều key khởi tạo thế giới new campaign lưu xuất json dev mode tts giọng đọc',
    },
  ];

  setTab(tabId: string): void {
    this.activeTab.set(tabId);
  }

  onSearch(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.searchQuery.set(input.value);
  }

  clearSearch(): void {
    this.searchQuery.set('');
  }

  isSectionVisible(sectionId: string, sectionKeywords: string): boolean {
    const currentTab = this.activeTab();
    const query = this.searchQuery().trim().toLowerCase();

    // Check tab filter
    if (currentTab !== 'all' && currentTab !== sectionId) {
      return false;
    }

    // Check search query
    if (!query) {
      return true;
    }

    return sectionKeywords.toLowerCase().includes(query) || sectionId.toLowerCase().includes(query);
  }
}
