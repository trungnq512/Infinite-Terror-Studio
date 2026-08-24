import { Component, input, output, signal, computed, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CampaignSnapshot } from '../../../types';
import { EntityRecognitionLinkingService, EntityAuditSummary } from '../../core/services/entity-recognition-linking.service';
import { HostPreferencesService } from '../../core/services/host-preferences.service';
import { HostApiService } from '../../core/services/host-api.service';
import { EntityExtractionReport, EntityExtractionAuditItem, CanonicalEntity, ExtractedEntityRaw } from '../../core/utils/fuzzy-matcher.util';

@Component({
  selector: 'app-entity-debugger',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="flex flex-col h-[75vh] min-h-[500px] text-sm text-[var(--foreground)]">
      <!-- Top Navigation Tabs & Status -->
      <div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--border)] shrink-0">
        <div class="flex items-center gap-1.5 p-1 bg-[var(--surface-hover)] rounded-xl border border-[var(--border)]">
          <button
            type="button"
            (click)="activeTab.set('audit_log')"
            [ngClass]="{
              'bg-[var(--surface)] shadow-sm font-semibold': activeTab() === 'audit_log'
            }"
            class="px-3 py-1.5 rounded-lg text-xs transition-all cursor-pointer flex items-center gap-1.5"
            id="tab-audit-log"
          >
            <span>📋 Lịch Sử Trích Xuất &amp; Độ Tin Cậy</span>
            <span *ngIf="selectedReport()?.items?.length" class="px-1.5 py-0.2 rounded-full bg-[var(--accent)] text-white text-[10px]">
              {{ selectedReport()?.items?.length }}
            </span>
          </button>

          <button
            type="button"
            (click)="activeTab.set('simulator')"
            [ngClass]="{
              'bg-[var(--surface)] shadow-sm font-semibold': activeTab() === 'simulator'
            }"
            class="px-3 py-1.5 rounded-lg text-xs transition-all cursor-pointer flex items-center gap-1.5"
            id="tab-simulator"
          >
            <span>🔬 Live Simulator &amp; What-If Tester</span>
          </button>

          <button
            type="button"
            (click)="activeTab.set('ledger_health')"
            [ngClass]="{
              'bg-[var(--surface)] shadow-sm font-semibold': activeTab() === 'ledger_health'
            }"
            class="px-3 py-1.5 rounded-lg text-xs transition-all cursor-pointer flex items-center gap-1.5"
            id="tab-ledger-health"
          >
            <span>📊 Tổng Quan Sức Khỏe Codex</span>
          </button>
        </div>

        <div class="flex items-center gap-2">
          <span class="px-2.5 py-1 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-300 font-mono text-xs">
            Ngưỡng tối thiểu: <strong>{{ (threshold() * 100).toFixed(0) }}% ({{ threshold().toFixed(2) }})</strong>
          </span>
          <button
            type="button"
            (click)="copyReportJson()"
            class="px-2.5 py-1 rounded-lg bg-[var(--surface-hover)] border border-[var(--border)] hover:bg-[var(--surface)] text-xs text-[var(--muted)] hover:text-[var(--foreground)] transition-colors cursor-pointer"
            title="Sao chép JSON báo cáo chẩn đoán"
          >
            {{ copyStatus() || '📋 Sao chép JSON' }}
          </button>
        </div>
      </div>

      <!-- TAB 1: AUDIT LOG & CONFIDENCE BREAKDOWN -->
      <div *ngIf="activeTab() === 'audit_log'" class="flex-1 min-h-0 flex flex-col pt-3 gap-3">
        <!-- Turn Selector & Report Meta -->
        <div class="flex flex-wrap items-center justify-between gap-3 p-3 bg-[var(--surface-hover)] rounded-xl border border-[var(--border)] shrink-0">
          <div class="flex items-center gap-2">
            <label class="text-xs text-[var(--muted)] font-medium">Báo cáo lượt:</label>
            <select
              [ngModel]="selectedExtractionId()"
              (ngModelChange)="onSelectReport($event)"
              class="px-2.5 py-1.5 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-xs font-mono text-[var(--foreground)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
              id="select-extraction-turn"
            >
              <option *ngIf="reports().length === 0" value="">(Chưa có dữ liệu lượt chơi)</option>
              <option *ngFor="let r of reports()" [value]="r.extractionId">
                Lượt #{{ r.eventSeq }} — {{ r.items.length }} thực thể ({{ r.timestamp | date:'HH:mm:ss dd/MM' }})
              </option>
            </select>
          </div>

          <div class="flex flex-wrap items-center gap-2 text-xs">
            <span class="px-2 py-0.5 rounded bg-emerald-950/40 border border-emerald-800/40 text-emerald-300">
              ✅ Chấp nhận: <strong>{{ selectedReport()?.acceptedCount || 0 }}</strong>
            </span>
            <span class="px-2 py-0.5 rounded bg-cyan-950/40 border border-cyan-800/40 text-cyan-300">
              🔗 Hợp nhất: <strong>{{ selectedReport()?.mergedCount || 0 }}</strong>
            </span>
            <span class="px-2 py-0.5 rounded bg-rose-950/40 border border-rose-800/40 text-rose-300">
              🚫 Bị loại (&lt; {{ (threshold() * 100).toFixed(0) }}%): <strong>{{ selectedReport()?.ignoredCount || 0 }}</strong>
            </span>
            <span class="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-300">
              Điểm TB: <strong>{{ ((selectedReport()?.averageConfidence || 0) * 100).toFixed(0) }}%</strong>
            </span>
          </div>
        </div>

        <!-- Filter & Search Controls -->
        <div class="flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div class="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              (click)="decisionFilter.set('all')"
              [ngClass]="{
                'bg-[var(--accent)] text-white': decisionFilter() === 'all',
                'bg-[var(--surface-hover)]': decisionFilter() !== 'all'
              }"
              class="px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer"
            >
              Tất cả ({{ allItemsCount() }})
            </button>
            <button
              type="button"
              (click)="decisionFilter.set('ignored_low_confidence')"
              [ngClass]="{
                'bg-rose-600 text-white': decisionFilter() === 'ignored_low_confidence',
                'bg-rose-950/30 text-rose-300': decisionFilter() !== 'ignored_low_confidence'
              }"
              class="px-2.5 py-1 rounded-lg text-xs font-medium border border-rose-800/40 transition-colors cursor-pointer"
            >
              🚫 Bị loại bỏ ({{ ignoredCount() }})
            </button>
            <button
              type="button"
              (click)="decisionFilter.set('accepted_new')"
              [ngClass]="{
                'bg-emerald-600 text-white': decisionFilter() === 'accepted_new',
                'bg-emerald-950/30 text-emerald-300': decisionFilter() !== 'accepted_new'
              }"
              class="px-2.5 py-1 rounded-lg text-xs font-medium border border-emerald-800/40 transition-colors cursor-pointer"
            >
              ✅ Chấp nhận mới ({{ acceptedCount() }})
            </button>
            <button
              type="button"
              (click)="decisionFilter.set('merged')"
              [ngClass]="{
                'bg-cyan-600 text-white': decisionFilter() === 'merged',
                'bg-cyan-950/30 text-cyan-300': decisionFilter() !== 'merged'
              }"
              class="px-2.5 py-1 rounded-lg text-xs font-medium border border-cyan-800/40 transition-colors cursor-pointer"
            >
              🔗 Đã hợp nhất ({{ mergedCount() }})
            </button>
          </div>

          <div class="flex items-center gap-2">
            <input
              type="text"
              [(ngModel)]="searchQuery"
              placeholder="🔍 Tìm theo tên hoặc lý do..."
              class="px-3 py-1.5 rounded-lg bg-[var(--surface-hover)] border border-[var(--border)] text-xs text-[var(--foreground)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)] w-48 sm:w-60"
            />
          </div>
        </div>

        <!-- Entity Cards Grid -->
        <div class="flex-1 min-h-0 overflow-y-auto custom-scrollbar space-y-2.5 pr-1">
          <div *ngIf="filteredItems().length === 0" class="p-8 text-center bg-[var(--surface-hover)] rounded-xl border border-[var(--border)] text-[var(--muted)]">
            <p class="text-sm">Không tìm thấy thực thể nào phù hợp với bộ lọc hiện tại.</p>
            <p class="text-xs mt-1 text-[var(--muted)] opacity-80" *ngIf="reports().length === 0">
              💡 Hãy thực hiện một lượt chơi để engine chạy Pass 2 trích xuất thực thể từ văn bản dẫn truyện.
            </p>
          </div>

          <div
            *ngFor="let item of filteredItems()"
            class="p-3.5 rounded-xl border transition-all"
            [ngClass]="getCardStyle(item)"
          >
            <div class="flex items-start justify-between gap-3">
              <div class="space-y-1 flex-1">
                <div class="flex flex-wrap items-center gap-2">
                  <h4 class="font-bold text-sm text-[var(--foreground)] font-serif">
                    {{ item.name }}
                  </h4>
                  <span class="px-2 py-0.5 rounded text-[10px] font-mono uppercase" [ngClass]="getKindBadge(item.kind)">
                    {{ item.kind }}
                  </span>
                  <span *ngIf="item.isQuestItem" class="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                    ⭐ Đạo cụ nhiệm vụ
                  </span>
                  <span class="px-2 py-0.5 rounded text-[10px] font-medium" [ngClass]="getDecisionBadge(item.decision)">
                    {{ getDecisionLabel(item.decision) }}
                  </span>
                </div>

                <div *ngIf="item.aliases && item.aliases.length > 0" class="text-xs text-[var(--muted)]">
                  <span class="opacity-70">Bí danh:</span>
                  <span class="font-mono ml-1 text-[var(--foreground)]">{{ item.aliases.join(', ') }}</span>
                </div>

                <p *ngIf="item.description" class="text-xs text-[var(--muted)] leading-relaxed">
                  {{ item.description }}
                </p>
              </div>

              <!-- Confidence Meter Block -->
              <div class="flex flex-col items-end shrink-0 w-32">
                <div class="flex items-center gap-1.5 font-mono text-xs font-bold" [ngClass]="getConfidenceColor(item.confidence)">
                  <span>{{ (item.confidence * 100).toFixed(0) }}%</span>
                  <span class="text-[10px] text-[var(--muted)] font-normal">({{ item.confidence.toFixed(2) }})</span>
                </div>

                <!-- Visual Confidence Bar -->
                <div class="w-full bg-[var(--surface-hover)] h-1.5 rounded-full overflow-hidden border border-[var(--border)] mt-1.5">
                  <div
                    class="h-full rounded-full transition-all"
                    [style.width.%]="item.confidence * 100"
                    [ngClass]="getConfidenceBarColor(item.confidence)"
                  ></div>
                </div>

                <span class="text-[9px] font-mono mt-1" [ngClass]="item.confidence >= threshold() ? 'text-emerald-400' : 'text-rose-400'">
                  {{ item.confidence >= threshold() ? '>= Ngưỡng 0.85' : 'Dưới ngưỡng -' + ((threshold() - item.confidence) * 100).toFixed(0) + '%' }}
                </span>
              </div>
            </div>

            <!-- Diagnostics Rationale Details -->
            <div class="mt-2.5 pt-2.5 border-t border-[var(--border)] flex flex-col gap-1.5 text-xs">
              <div *ngIf="item.decision === 'ignored_low_confidence'" class="p-2 rounded-lg bg-rose-950/30 border border-rose-800/40 text-rose-200/90 leading-relaxed">
                <div class="font-semibold text-rose-300 flex items-center gap-1 mb-0.5">
                  <span>💡 Tại sao bị loại bỏ?</span>
                </div>
                <span>{{ item.rejectionReason }}</span>
              </div>

              <div *ngIf="item.decision === 'merged'" class="p-2 rounded-lg bg-cyan-950/30 border border-cyan-800/40 text-cyan-200/90 leading-relaxed">
                <div class="font-semibold text-cyan-300 flex items-center gap-1 mb-0.5">
                  <span>🔗 Lý do hợp nhất vào Canonical Ledger:</span>
                </div>
                <span>{{ item.matchReason }}</span>
                <span *ngIf="item.similarityScore" class="font-mono text-[10px] ml-1 opacity-80">
                  (Độ tương đồng thuật toán: {{ (item.similarityScore * 100).toFixed(0) }}%)
                </span>
              </div>

              <div *ngIf="item.decision === 'accepted_new'" class="p-2 rounded-lg bg-emerald-950/30 border border-emerald-800/40 text-emerald-200/90 leading-relaxed">
                <div class="font-semibold text-emerald-300 flex items-center gap-1 mb-0.5">
                  <span>✅ Trạng thái lưu trữ:</span>
                </div>
                <span>{{ item.matchReason || 'Đã thêm thành công vào Từ điển Codex của chiến dịch.' }}</span>
              </div>

              <div *ngIf="item.significance" class="text-xs text-[var(--muted)] italic">
                <span>Ý nghĩa cốt truyện:</span> "{{ item.significance }}"
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- TAB 2: LIVE SIMULATOR & WHAT-IF TESTER -->
      <div *ngIf="activeTab() === 'simulator'" class="flex-1 min-h-0 flex flex-col pt-3 gap-3">
        <div class="p-3 bg-[var(--surface-hover)] rounded-xl border border-[var(--border)] text-xs text-[var(--muted)] space-y-1 shrink-0">
          <strong class="text-[var(--foreground)]">🔬 Sandbox Thử Nghiệm Trích Xuất &amp; Điều Chỉnh Ngưỡng:</strong>
          <p>Nhập văn bản dẫn truyện cần kiểm tra. Bạn có thể kéo thanh trượt độ tin cậy để xem những danh từ/lore nào sẽ được chấp nhận hoặc bị loại bỏ theo các ngưỡng khác nhau.</p>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-12 gap-4 flex-1 min-h-0">
          <!-- Left: Input & Config -->
          <div class="md:col-span-5 flex flex-col gap-3">
            <div class="space-y-1.5">
              <div class="flex items-center justify-between text-xs text-[var(--muted)]">
                <span>Đoạn văn bản cần trích xuất:</span>
                <button
                  type="button"
                  (click)="loadRecentTurnProse()"
                  class="text-[var(--accent)] hover:underline cursor-pointer"
                >
                  ⚡ Nạp văn bản lượt gần nhất
                </button>
              </div>
              <textarea
                rows="6"
                [(ngModel)]="simText"
                placeholder="Dán văn bản đoạn dẫn truyện hoặc hành động..."
                class="w-full p-3 rounded-xl bg-[var(--surface)] border border-[var(--border)] text-xs text-[var(--foreground)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)] resize-y custom-scrollbar"
              ></textarea>
            </div>

            <!-- Confidence Slider -->
            <div class="p-3 bg-[var(--surface-hover)] rounded-xl border border-[var(--border)] space-y-2">
              <div class="flex items-center justify-between text-xs">
                <span class="font-medium text-[var(--foreground)]">Ngưỡng lọc tin cậy (Threshold):</span>
                <span class="font-mono font-bold text-amber-400">{{ (simThreshold * 100).toFixed(0) }}% ({{ simThreshold.toFixed(2) }})</span>
              </div>
              <input
                type="range"
                min="0.50"
                max="0.99"
                step="0.01"
                [(ngModel)]="simThreshold"
                (ngModelChange)="onSimThresholdChange()"
                class="w-full accent-[var(--accent)] cursor-pointer"
              />
              <div class="flex justify-between text-[10px] text-[var(--muted)] font-mono">
                <span>0.50 (Dễ tính)</span>
                <span>0.85 (Chuẩn mặc định)</span>
                <span>0.95 (Nghiêm ngặt)</span>
              </div>
            </div>

            <button
              type="button"
              (click)="runExtractionSimulation()"
              [disabled]="!simText.trim() || isSimulating()"
              class="w-full py-2.5 rounded-xl bg-[var(--accent)] text-white hover:opacity-90 font-medium text-xs transition-all shadow-sm cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5"
              id="btn-run-simulation"
            >
              <span *ngIf="!isSimulating()">🔬 Chạy Phân Tích Trích Xuất AI</span>
              <span *ngIf="isSimulating()">⏳ Đang phân tích thực thể...</span>
            </button>
          </div>

          <!-- Right: Simulation Results -->
          <div class="md:col-span-7 flex flex-col min-h-0 bg-[var(--surface-hover)] border border-[var(--border)] rounded-xl p-3.5 space-y-3">
            <div class="flex items-center justify-between border-b border-[var(--border)] pb-2 shrink-0">
              <strong class="text-xs uppercase font-mono text-[var(--muted)]">Kết Quả Phân Tích Giả Lập</strong>
              <span *ngIf="simReport()" class="text-xs font-mono text-emerald-400">
                {{ simReport()?.items?.length || 0 }} thực thể được phân loại
              </span>
            </div>

            <div *ngIf="!simReport()" class="flex-1 flex flex-col items-center justify-center p-6 text-center text-xs text-[var(--muted)]">
              <p>Chưa có kết quả phân tích giả lập.</p>
              <p class="mt-1 opacity-70">Nhập văn bản và nhấn "Chạy Phân Tích Trích Xuất AI" để xem chẩn đoán.</p>
            </div>

            <div *ngIf="simReport()" class="flex-1 min-h-0 overflow-y-auto custom-scrollbar space-y-2 pr-1">
              <div
                *ngFor="let item of simReport()?.items"
                class="p-3 rounded-lg border transition-all"
                [ngClass]="getCardStyle(item)"
              >
                <div class="flex items-start justify-between gap-2">
                  <div>
                    <div class="flex items-center gap-1.5">
                      <strong class="text-xs text-[var(--foreground)] font-serif">{{ item.name }}</strong>
                      <span class="px-1.5 py-0.2 rounded text-[9px] font-mono" [ngClass]="getKindBadge(item.kind)">
                        {{ item.kind }}
                      </span>
                      <span class="px-1.5 py-0.2 rounded text-[9px]" [ngClass]="getDecisionBadge(item.decision)">
                        {{ getDecisionLabel(item.decision) }}
                      </span>
                    </div>
                    <p class="text-[11px] text-[var(--muted)] mt-1">{{ item.description }}</p>
                  </div>

                  <div class="text-right shrink-0">
                    <span class="text-xs font-mono font-bold" [ngClass]="getConfidenceColor(item.confidence)">
                      {{ (item.confidence * 100).toFixed(0) }}%
                    </span>
                    <div class="text-[9px] font-mono text-[var(--muted)]">
                      {{ item.confidence >= simThreshold ? '✅ Vượt qua' : '🚫 Bị lọc' }}
                    </div>
                  </div>
                </div>

                <div class="text-[11px] mt-2 pt-1.5 border-t border-[var(--border)]" [ngClass]="item.decision === 'ignored_low_confidence' ? 'text-rose-300' : 'text-emerald-300'">
                  <span>{{ item.rejectionReason || item.matchReason }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- TAB 3: LEDGER HEALTH & GLOBAL STATS -->
      <div *ngIf="activeTab() === 'ledger_health'" class="flex-1 min-h-0 overflow-y-auto custom-scrollbar pt-3 space-y-4 pr-1">
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div class="p-3.5 bg-[var(--surface-hover)] border border-[var(--border)] rounded-xl space-y-1">
            <span class="text-[10px] font-mono uppercase text-[var(--muted)]">Tổng Mục Đang Quản Lý</span>
            <div class="text-2xl font-bold font-serif text-[var(--foreground)]">{{ auditSummary().totalTracked }}</div>
            <span class="text-[10px] text-[var(--muted)]">Từ điển Codex &amp; Nhiệm vụ</span>
          </div>

          <div class="p-3.5 bg-emerald-950/20 border border-emerald-800/30 rounded-xl space-y-1">
            <span class="text-[10px] font-mono uppercase text-emerald-400">Độ Tin Cậy Cao (>= 85%)</span>
            <div class="text-2xl font-bold font-serif text-emerald-300">{{ auditSummary().highConfidenceCount }}</div>
            <span class="text-[10px] text-emerald-400/80">Khắc sâu vào trí nhớ AI</span>
          </div>

          <div class="p-3.5 bg-amber-950/20 border border-amber-800/30 rounded-xl space-y-1">
            <span class="text-[10px] font-mono uppercase text-amber-400">Cận Ngưỡng (70-84%)</span>
            <div class="text-2xl font-bold font-serif text-amber-300">{{ auditSummary().borderlineCount }}</div>
            <span class="text-[10px] text-amber-400/80">Cần xuất hiện thêm để củng cố</span>
          </div>

          <div class="p-3.5 bg-rose-950/20 border border-rose-800/30 rounded-xl space-y-1">
            <span class="text-[10px] font-mono uppercase text-rose-400">Độ Tin Cậy Thấp (&lt; 70%)</span>
            <div class="text-2xl font-bold font-serif text-rose-300">{{ auditSummary().lowConfidenceCount }}</div>
            <span class="text-[10px] text-rose-400/80">Có nguy cơ bị loại bỏ</span>
          </div>
        </div>

        <!-- Breakdown by Kind -->
        <div class="p-4 bg-[var(--surface-hover)] border border-[var(--border)] rounded-xl space-y-3">
          <strong class="text-xs uppercase font-mono text-[var(--muted)]">Phân Bổ Thực Thể Theo Chủng Loại</strong>
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div *ngFor="let k of objectKeys(auditSummary().byKind)" class="p-2.5 rounded-lg bg-[var(--surface)] border border-[var(--border)] flex items-center justify-between text-xs">
              <span class="font-mono uppercase text-[11px] text-[var(--muted)]">{{ k }}</span>
              <span class="font-bold text-[var(--foreground)]">{{ auditSummary().byKind[k] }}</span>
            </div>
          </div>
        </div>

        <!-- Architectural Diagnostics Rationale Guide -->
        <div class="p-4 bg-[var(--surface-hover)] border border-[var(--border)] rounded-xl space-y-2 text-xs leading-relaxed text-[var(--muted)]">
          <h4 class="font-bold text-sm text-[var(--foreground)] flex items-center gap-1.5">
            <span>💡 Kiến Trúc Nhận Diện &amp; Liên Kết Thực Thể (Entity Recognition &amp; Linking)</span>
          </h4>
          <p>
            Hệ thống sử dụng cơ chế <strong>Two-Pass Generation</strong> (Pass 1 sinh văn bản tiểu thuyết, Pass 2 dùng Structured JSON Output để trích xuất thực thể). Mỗi thực thể được chấm một điểm <code>confidence_score</code> từ 0.0 đến 1.0 bởi mô hình Gemini.
          </p>
          <ul class="list-disc pl-5 space-y-1 mt-1 text-[11px]">
            <li><strong>Ngưỡng 0.85:</strong> Thực thể phải có mức độ rõ ràng, vai trò độc nhất hoặc tác động cốt truyện để được đưa vào Canonical Ledger.</li>
            <li><strong>Tại sao một số lore bị bỏ qua?</strong> Nếu một địa danh, vật phẩm chỉ được nhắc thoáng qua như một thán từ, mô tả trừu tượng ("một bóng đêm", "cái bàn gãy"), mô hình sẽ gán điểm thấp (0.4 - 0.7) để tránh làm ô nhiễm bộ nhớ dài hạn với các mục rác.</li>
            <li><strong>Khử trùng lặp (Fuzzy Deduplication):</strong> Thuật toán Levenshtein và Token Jaccard tự động nhận dạng bí danh (ví dụ: <em>Zheng Zha</em> &harr; <em>Trịnh Xá</em>) để hợp nhất thay vì sinh ra 2 mục trùng lặp.</li>
          </ul>
        </div>
      </div>
    </div>
  `
})
export class EntityDebuggerComponent implements OnInit {
  readonly campaign = input<CampaignSnapshot | null>(null);
  readonly initialReport = input<EntityExtractionReport | null>(null);

  private entityLinking = inject(EntityRecognitionLinkingService);
  private hostApi = inject(HostApiService);
  private prefs = inject(HostPreferencesService);

  readonly activeTab = signal<'audit_log' | 'simulator' | 'ledger_health'>('audit_log');
  readonly selectedExtractionId = signal<string>('');
  readonly decisionFilter = signal<'all' | 'accepted_new' | 'merged' | 'ignored_low_confidence'>('all');
  readonly copyStatus = signal<string | null>(null);

  searchQuery = '';
  simText = '';
  simThreshold = 0.85;
  readonly isSimulating = signal<boolean>(false);
  readonly simReport = signal<EntityExtractionReport | null>(null);

  readonly threshold = computed(() => {
    const rep = this.selectedReport();
    return rep?.minConfidenceThreshold ?? this.entityLinking.MIN_CONFIDENCE_THRESHOLD;
  });

  readonly reports = computed<EntityExtractionReport[]>(() => {
    const camp = this.campaign();
    if (!camp?.id) return [];
    const history = this.entityLinking.getExtractionHistory(camp.id);
    const active = this.entityLinking.activeExtractionReport();
    if (active && !history.some(h => h.extractionId === active.extractionId)) {
      return [active, ...history];
    }
    return history;
  });

  readonly selectedReport = computed<EntityExtractionReport | null>(() => {
    const all = this.reports();
    const id = this.selectedExtractionId();
    if (id) {
      const found = all.find(r => r.extractionId === id);
      if (found) return found;
    }
    return all.length > 0 ? all[0] : null;
  });

  readonly auditSummary = computed<EntityAuditSummary>(() => {
    const camp = this.campaign();
    return this.entityLinking.auditCampaignLedger(camp as CampaignSnapshot);
  });

  readonly allItemsCount = computed(() => this.selectedReport()?.items?.length || 0);
  readonly acceptedCount = computed(() => (this.selectedReport()?.items || []).filter(i => i.decision === 'accepted_new').length);
  readonly mergedCount = computed(() => (this.selectedReport()?.items || []).filter(i => i.decision === 'merged').length);
  readonly ignoredCount = computed(() => (this.selectedReport()?.items || []).filter(i => i.decision === 'ignored_low_confidence' || i.decision === 'ignored_invalid').length);

  readonly filteredItems = computed<EntityExtractionAuditItem[]>(() => {
    const report = this.selectedReport();
    if (!report || !report.items) return [];

    let items = [...report.items];
    const filter = this.decisionFilter();
    if (filter !== 'all') {
      if (filter === 'ignored_low_confidence') {
        items = items.filter(i => i.decision === 'ignored_low_confidence' || i.decision === 'ignored_invalid');
      } else {
        items = items.filter(i => i.decision === filter);
      }
    }

    const q = this.searchQuery.trim().toLowerCase();
    if (q) {
      items = items.filter(i =>
        i.name.toLowerCase().includes(q) ||
        (i.aliases || []).some(a => a.toLowerCase().includes(q)) ||
        (i.description || '').toLowerCase().includes(q) ||
        (i.rejectionReason || '').toLowerCase().includes(q) ||
        (i.matchReason || '').toLowerCase().includes(q) ||
        (i.kind || '').toLowerCase().includes(q)
      );
    }

    return items;
  });

  ngOnInit() {
    const all = this.reports();
    if (all.length > 0) {
      this.selectedExtractionId.set(all[0].extractionId);
    }
  }

  onSelectReport(id: string) {
    this.selectedExtractionId.set(id);
  }

  loadRecentTurnProse() {
    const camp = this.campaign();
    if (!camp?.narratives || camp.narratives.length === 0) return;
    const latest = camp.narratives[camp.narratives.length - 1];
    this.simText = latest.narrative || '';
  }

  async runExtractionSimulation() {
    const text = this.simText.trim();
    if (!text) return;
    const camp = this.campaign();
    const profile = this.prefs.getActiveProfile();
    const apiKey = profile?.apiKey?.trim();

    this.isSimulating.set(true);

    try {
      const existingEntries = (camp?.codexEntries || []).map(e => ({
        id: e.id,
        name: e.name,
        aliases: (e as any).aliases || [],
        kind: e.kind,
        description: e.description,
      }));

      if (apiKey) {
        const res = await this.hostApi.extractEntities(
          text,
          existingEntries,
          apiKey,
          profile?.modelId,
          camp?.eventSeq || 1
        );

        if (res?.extractionReport) {
          // Re-evaluate items with user-selected simThreshold if different
          const items: EntityExtractionAuditItem[] = (res.extractionReport.items || []).map((item: any) => {
            const conf = item.confidence ?? 0.9;
            const isPassing = conf >= this.simThreshold;
            let decision = item.decision;
            let rejectionReason = item.rejectionReason;

            if (!isPassing && decision === 'accepted_new') {
              decision = 'ignored_low_confidence';
              rejectionReason = `Điểm tin cậy (${(conf * 100).toFixed(0)}%) dưới ngưỡng thử nghiệm (${(this.simThreshold * 100).toFixed(0)}%).`;
            }

            return {
              ...item,
              confidence: conf,
              decision,
              rejectionReason,
              thresholdUsed: this.simThreshold,
            };
          });

          this.simReport.set({
            ...res.extractionReport,
            minConfidenceThreshold: this.simThreshold,
            items,
          });
        }
      } else {
        // Fallback local heuristic extraction
        const localCandidates = this.extractLocalHeuristics(text);
        const evalResult = this.entityLinking.evaluateCandidateEntities(
          existingEntries as any,
          localCandidates,
          this.simThreshold,
          camp?.eventSeq || 1
        );
        this.simReport.set(evalResult.report);
      }
    } catch (err: any) {
      console.warn('Simulation extraction failed, using heuristic fallback:', err?.message);
      const existingEntries = (camp?.codexEntries || []) as any;
      const localCandidates = this.extractLocalHeuristics(text);
      const evalResult = this.entityLinking.evaluateCandidateEntities(
        existingEntries,
        localCandidates,
        this.simThreshold,
        camp?.eventSeq || 1
      );
      this.simReport.set(evalResult.report);
    } finally {
      this.isSimulating.set(false);
    }
  }

  onSimThresholdChange() {
    const current = this.simReport();
    if (!current) return;
    const items: EntityExtractionAuditItem[] = current.items.map(item => {
      const conf = item.confidence;
      if (conf < this.simThreshold) {
        return {
          ...item,
          decision: 'ignored_low_confidence',
          rejectionReason: `Điểm tin cậy (${(conf * 100).toFixed(0)}%) dưới ngưỡng thử nghiệm (${(this.simThreshold * 100).toFixed(0)}%).`,
          thresholdUsed: this.simThreshold,
        };
      } else {
        return {
          ...item,
          decision: item.matchedEntityId ? 'merged' : 'accepted_new',
          rejectionReason: undefined,
          thresholdUsed: this.simThreshold,
        };
      }
    });

    this.simReport.set({
      ...current,
      minConfidenceThreshold: this.simThreshold,
      items,
      ignoredCount: items.filter(i => i.decision === 'ignored_low_confidence').length,
      acceptedCount: items.filter(i => i.decision === 'accepted_new').length,
    });
  }

  private extractLocalHeuristics(text: string): ExtractedEntityRaw[] {
    const candidates: ExtractedEntityRaw[] = [];
    const properNouns = text.match(/[A-ZÀÁẢÃẠĂẮẰẲẴẶÂẤẦẨẪẬĐÈÉẺẼẸÊẾỀỂỄỆÌÍỈĨỊÒÓỎÕỌÔỐỒỔỖỘƠỚỜỞỠỢÙÚỦŨỤƯỨỪỬỮỰỲÝỶỸỴ][a-zàáảãạăắằẳẵặâấầẩẫậđèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵ0-9_]+(\s+[A-ZÀÁẢÃẠĂẮẰẲẴẶÂẤẦẨẪẬĐÈÉẺẼẸÊẾỀỂỄỆÌÍỈĨỊÒÓỎÕỌÔỐỒỔỖỘƠỚỜỞỠỢÙÚỦŨỤƯỨỪỬỮỰỲÝỶỸỴ][a-zàáảãạăắằẳẵặâấầẩẫậđèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵ0-9_]+)*/g) || [];

    const uniqueNouns = Array.from(new Set(properNouns)).filter(n => n.length > 3);

    for (const name of uniqueNouns.slice(0, 8)) {
      // Deterministic pseudo score based on length and position
      const pseudoConfidence = Math.min(0.98, Math.max(0.60, (name.length * 0.08) + 0.35));
      candidates.push({
        name,
        type: name.includes('Đao') || name.includes('Kiếm') || name.includes('Súng') || name.includes('Huyết') ? 'item' : 'npc',
        description: `Thực thể phát hiện từ đoạn văn: "${name}"`,
        confidence_score: Math.round(pseudoConfidence * 100) / 100,
        significance: 'Phát hiện tự động qua phân tích cú pháp.',
      });
    }

    return candidates;
  }

  async copyReportJson() {
    const rep = this.selectedReport();
    if (!rep) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(rep, null, 2));
      this.copyStatus.set('✅ Đã sao chép!');
      setTimeout(() => this.copyStatus.set(null), 3000);
    } catch {
      this.copyStatus.set('❌ Lỗi');
      setTimeout(() => this.copyStatus.set(null), 3000);
    }
  }

  getCardStyle(item: EntityExtractionAuditItem): string {
    if (item.decision === 'ignored_low_confidence' || item.decision === 'ignored_invalid') {
      return 'bg-rose-950/20 border-rose-900/40 hover:border-rose-700/60';
    }
    if (item.decision === 'merged') {
      return 'bg-cyan-950/20 border-cyan-900/40 hover:border-cyan-700/60';
    }
    return 'bg-[var(--surface)] border-[var(--border)] hover:border-[var(--accent)]';
  }

  getKindBadge(kind: string): string {
    switch (kind) {
      case 'npc':
        return 'bg-blue-500/20 text-blue-300 border border-blue-500/30';
      case 'item':
        return 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30';
      case 'location':
        return 'bg-amber-500/20 text-amber-300 border border-amber-500/30';
      case 'quest':
        return 'bg-purple-500/20 text-purple-300 border border-purple-500/30';
      case 'skill':
        return 'bg-yellow-500/20 text-yellow-300 border border-yellow-500/30';
      case 'status':
        return 'bg-rose-500/20 text-rose-300 border border-rose-500/30';
      default:
        return 'bg-slate-500/20 text-slate-300 border border-slate-500/30';
    }
  }

  getDecisionBadge(decision: string): string {
    switch (decision) {
      case 'accepted_new':
        return 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30';
      case 'merged':
        return 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30';
      case 'ignored_low_confidence':
        return 'bg-rose-500/20 text-rose-300 border border-rose-500/30';
      case 'ignored_invalid':
        return 'bg-zinc-500/20 text-zinc-300 border border-zinc-500/30';
      default:
        return 'bg-slate-500/20 text-slate-300';
    }
  }

  getDecisionLabel(decision: string): string {
    switch (decision) {
      case 'accepted_new':
        return '✅ Chấp nhận (Mới)';
      case 'merged':
        return '🔗 Hợp nhất (Deduplicated)';
      case 'ignored_low_confidence':
        return '🚫 Bị loại (< Ngưỡng)';
      case 'ignored_invalid':
        return '⚠️ Không hợp lệ';
      default:
        return decision;
    }
  }

  getConfidenceColor(confidence: number): string {
    if (confidence >= 0.85) return 'text-emerald-400';
    if (confidence >= 0.70) return 'text-amber-400';
    return 'text-rose-400';
  }

  getConfidenceBarColor(confidence: number): string {
    if (confidence >= 0.85) return 'bg-emerald-500';
    if (confidence >= 0.70) return 'bg-amber-500';
    return 'bg-rose-500';
  }

  objectKeys(obj: Record<string, any> = {}): string[] {
    return Object.keys(obj);
  }
}
