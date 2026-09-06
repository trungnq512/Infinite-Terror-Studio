import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { BackButtonComponent } from '../../components/back-button/back-button.component';

export interface GuideStep {
  id: string;
  stepNumber: string;
  title: string;
  shortLabel: string;
  icon: string;
}

@Component({
  selector: 'app-user-guide',
  standalone: true,
  imports: [CommonModule, RouterLink, BackButtonComponent],
  templateUrl: './user-guide.component.html',
  styleUrl: './user-guide.component.scss'
})
export class UserGuideComponent {
  readonly activeTab = signal<string>('all');
  readonly copiedSnippet = signal<string | null>(null);

  readonly guideSteps: GuideStep[] = [
    {
      id: 'all',
      stepNumber: '★',
      title: 'Tất cả hướng dẫn',
      shortLabel: 'Tổng quan',
      icon: '📚',
    },
    {
      id: 'api-key',
      stepNumber: '01',
      title: 'Đăng nhập Google & Tạo Gemini API Key (Multi-Key)',
      shortLabel: 'Tạo API Key',
      icon: '🔑',
    },
    {
      id: 'new-campaign',
      stepNumber: '02',
      title: 'Khởi tạo thế giới & Thiết lập nhân vật',
      shortLabel: 'Khởi tạo thế giới',
      icon: '🎬',
    },
    {
      id: 'gameplay',
      stepNumber: '03',
      title: 'Quy tắc nhập lệnh, Bảng Quick Panel & Giọng đọc',
      shortLabel: 'Gameplay & Điều khiển',
      icon: '🎮',
    },
    {
      id: 'save-devmode',
      stepNumber: '04',
      title: 'Sao lưu đa thiết bị, Thu hồi lượt & Dev Mode',
      shortLabel: 'Sao lưu & Dev Mode',
      icon: '💾',
    },
  ];

  setTab(tabId: string): void {
    this.activeTab.set(tabId);
  }

  isTabVisible(tabId: string): boolean {
    const current = this.activeTab();
    return current === 'all' || current === tabId;
  }

  copyToClipboard(text: string, snippetId: string): void {
    if (!navigator?.clipboard) return;
    navigator.clipboard.writeText(text).then(() => {
      this.copiedSnippet.set(snippetId);
      setTimeout(() => {
        if (this.copiedSnippet() === snippetId) {
          this.copiedSnippet.set(null);
        }
      }, 2000);
    });
  }
}
