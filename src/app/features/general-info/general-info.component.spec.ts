import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { GeneralInfoComponent } from './general-info.component';

describe('GeneralInfoComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GeneralInfoComponent],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('Renders the h1 heading "Cẩm Nang Chủ Thần & Quy Luật Vận Hành"', () => {
    const fixture = TestBed.createComponent(GeneralInfoComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('h1')?.textContent).toContain('Quy Luật Vận Hành');
  });

  it('Displays the 6 attribute cards (Trí lực, Tinh thần lực, etc.)', () => {
    const fixture = TestBed.createComponent(GeneralInfoComponent);
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent.toLowerCase();
    expect(text).toContain('trí lực');
    expect(text).toContain('tinh thần lực');
    expect(text).toContain('phản xạ thần kinh');
    expect(text).toContain('sức mạnh cơ bắp');
    expect(text).toContain('tế bào hoạt lực');
    expect(text).toContain('miễn dịch lực');
  });

  it('Displays the Section 10 User Manual and API Guide', () => {
    const fixture = TestBed.createComponent(GeneralInfoComponent);
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent;
    expect(text).toContain('Cẩm Nang Hướng Dẫn Sử Dụng & Vận Hành Ứng Dụng');
    expect(text).toContain('Gemini API Key');
    expect(text).toContain('Multi-Key');
  });
});
