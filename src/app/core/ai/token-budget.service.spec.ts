import { TestBed } from '@angular/core/testing';
import { TokenBudgetService } from './token-budget.service';

describe('TokenBudgetService', () => {
  let service: TokenBudgetService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [TokenBudgetService],
    });
    service = TestBed.inject(TokenBudgetService);
  });

  it('should estimate token count accurately using ~4 chars per token heuristic', () => {
    const text = 'Một hai ba bốn năm sáu bảy tám';
    const tokens = service.estimateTokens(text);
    expect(tokens).toBeGreaterThan(0);
    expect(service.estimateTokens('')).toBe(0);
  });

  it('should return correct budget profile for Gemini 2.5 Flash', () => {
    const budget = service.getBudgetProfile('gemini-2.5-flash');
    expect(budget.maxInputBudget).toBe(6000);
    expect(budget.maxOutputTokens).toBe(1500);
    expect(budget.systemFixedTokens).toBe(450);
  });

  it('should trim text to exact token limit', () => {
    const longText = 'Đây là một câu văn rất dài nhằm mục đích kiểm tra khả năng cắt gọt token của hệ thống ngữ cảnh AI Studio.';
    const trimmed = service.trimToTokenLimit(longText, 5);
    expect(service.estimateTokens(trimmed)).toBeLessThanOrEqual(5);
    expect(trimmed.endsWith('...')).toBe(true);
  });

  it('should generate balanced budget report', () => {
    const report = service.generateBudgetReport(
      'gemini-2.5-flash',
      {
        system: 300,
        state: 400,
        lore: 500,
        memory: 200,
        recentTurns: 600,
        playerAction: 50,
      }
    );

    expect(report.estimatedTotalTokens).toBe(2050);
    expect(report.sections.length).toBe(6);
    expect(report.sections.find((s) => s.name === 'system')?.estimatedTokens).toBe(300);
  });
});
