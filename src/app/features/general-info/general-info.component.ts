import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { BackButtonComponent } from '../../components/back-button/back-button.component';

@Component({
  selector: 'app-general-info',
  standalone: true,
  imports: [CommonModule, BackButtonComponent],
  template: `
    <div class="max-w-4xl mx-auto p-4 sm:p-6">
      <div class="flex items-center justify-between mb-6 pb-4 border-b border-[var(--border)]">
        <app-back-button to="/" label="Về trang chủ"></app-back-button>
        <h1 class="text-xl sm:text-2xl font-bold font-serif text-[var(--foreground)]">
          Thông tin chung & Luật vận hành
        </h1>
      </div>

      <div class="bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-6 sm:p-8 space-y-6 text-sm sm:text-base leading-relaxed text-[var(--foreground)]">
        <section class="space-y-3">
          <h2 class="text-lg font-bold text-[var(--accent)] font-serif">1. Nguyên tắc cốt lõi của Chủ Thần</h2>
          <ul class="list-disc pl-5 space-y-2 text-[var(--muted)]">
            <li><strong>Không Plot Armor:</strong> Không có nhân vật chính bất tử. Mọi sai lầm chiến thuật, bất cẩn hoặc liều lĩnh đều có hậu quả sinh tử thật sự.</li>
            <li><strong>Ý định vs Kết quả:</strong> Người chơi toàn quyền nêu lời nói, suy nghĩ, ý định và hành động của nhân vật. Kết quả và phản ứng của thế giới do hệ thống mô phỏng.</li>
            <li><strong>Không hồi tố lợi thế:</strong> Các câu chữ như <em>"Thật ra tôi có sẵn..."</em> hoặc tự bịa ra quan hệ, bảo bối, năng lực chưa từng được ghi nhận trong Ledger sẽ bị Preflight Validator từ chối (<code class="text-red-400 font-mono">IV-UNRECORDED-ASSET</code>).</li>
          </ul>
        </section>

        <section class="space-y-3">
          <h2 class="text-lg font-bold text-[var(--accent)] font-serif">2. Sáu tố chất nền tảng</h2>
          <p class="text-[var(--muted)]">
            Chủ Thần định lượng thể trạng con người và sinh vật dựa trên 6 tố chất độc lập:
          </p>
          <div class="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2">
            <div class="p-3 bg-[var(--surface-hover)] border border-[var(--border)] rounded-xl">
              <strong class="block text-[var(--foreground)]">Trí lực</strong>
              <span class="text-xs text-[var(--muted)]">Xử lý thông tin & suy luận</span>
            </div>
            <div class="p-3 bg-[var(--surface-hover)] border border-[var(--border)] rounded-xl">
              <strong class="block text-[var(--foreground)]">Tinh thần lực</strong>
              <span class="text-xs text-[var(--muted)]">Ý chí & kháng ảo giác</span>
            </div>
            <div class="p-3 bg-[var(--surface-hover)] border border-[var(--border)] rounded-xl">
              <strong class="block text-[var(--foreground)]">Phản xạ thần kinh</strong>
              <span class="text-xs text-[var(--muted)]">Tốc độ phản ứng & điều khiển</span>
            </div>
            <div class="p-3 bg-[var(--surface-hover)] border border-[var(--border)] rounded-xl">
              <strong class="block text-[var(--foreground)]">Sức mạnh cơ bắp</strong>
              <span class="text-xs text-[var(--muted)]">Lực phát động & tải vật lý</span>
            </div>
            <div class="p-3 bg-[var(--surface-hover)] border border-[var(--border)] rounded-xl">
              <strong class="block text-[var(--foreground)]">Tế bào hoạt lực</strong>
              <span class="text-xs text-[var(--muted)]">Thể lực & tốc độ phục hồi</span>
            </div>
            <div class="p-3 bg-[var(--surface-hover)] border border-[var(--border)] rounded-xl">
              <strong class="block text-[var(--foreground)]">Miễn dịch lực</strong>
              <span class="text-xs text-[var(--muted)]">Kháng độc, virus & áp lực sinh học</span>
            </div>
          </div>
        </section>

        <section class="space-y-3">
          <h2 class="text-lg font-bold text-[var(--accent)] font-serif">3. Điểm thưởng và Chi tiết phụ tuyến</h2>
          <p class="text-[var(--muted)]">
            Điểm thưởng là tài sản cá nhân do hoàn thành nhiệm vụ hoặc tiêu diệt mục tiêu biến dị đặc thù. Chi tiết phụ tuyến được xếp hạng theo thứ bậc: <strong>F → D → C → B → A → S → SS → SSS</strong>.
          </p>
        </section>

        <section class="space-y-3">
          <h2 class="text-lg font-bold text-[var(--accent)] font-serif">4. Cơ nhân tỏa (Gene Lock)</h2>
          <p class="text-[var(--muted)]">
            Là cơ chế giải phóng giới hạn sinh học, chỉ có thể đánh thức lần đầu trong tình huống cận tử sinh tử chân thật. Gồm 4 tầng và giai đoạn Ánh sáng tâm linh.
          </p>
        </section>
      </div>
    </div>
  `,
})
export class GeneralInfoComponent {}
