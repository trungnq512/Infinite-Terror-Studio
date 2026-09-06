import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { UserGuideComponent } from './user-guide.component';

describe('UserGuideComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UserGuideComponent],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('creates the component successfully', () => {
    const fixture = TestBed.createComponent(UserGuideComponent);
    const component = fixture.componentInstance;
    expect(component).toBeTruthy();
  });

  it('renders Step 1 with Gemini API Key instructions and visual guide reference', () => {
    const fixture = TestBed.createComponent(UserGuideComponent);
    fixture.detectChanges();

    const element: HTMLElement = fixture.nativeElement;
    expect(element.textContent).toContain('Đăng Nhập Google & Tạo Gemini API Key Miễn Phí');
    expect(element.textContent).toContain('Multi-Key');
    expect(element.textContent).toContain('aistudio.google.com');

    const img = element.querySelector('img');
    expect(img).toBeTruthy();
    expect(img?.getAttribute('src')).toContain('/assets/images/gemini_key_guide.jpg');
    expect(img?.getAttribute('referrerpolicy')).toBe('no-referrer');
  });

  it('switches tabs and filters sections', () => {
    const fixture = TestBed.createComponent(UserGuideComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.setTab('new-campaign');
    fixture.detectChanges();
    expect(component.activeTab()).toBe('new-campaign');
    expect(component.isTabVisible('new-campaign')).toBe(true);
    expect(component.isTabVisible('api-key')).toBe(false);

    const element: HTMLElement = fixture.nativeElement;
    expect(element.textContent).toContain('Hướng Dẫn Khởi Tạo Thế Giới & Thiết Lập Nhân Vật');
  });
});
