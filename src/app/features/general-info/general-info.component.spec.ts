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

  it('Renders the h1 heading "Thông tin chung & Luật vận hành"', () => {
    const fixture = TestBed.createComponent(GeneralInfoComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('h1')?.textContent).toContain('Thông tin chung & Luật vận hành');
  });

  it('Displays the 6 attribute cards (Trí lực, Tinh thần lực, etc.)', () => {
    const fixture = TestBed.createComponent(GeneralInfoComponent);
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent;
    expect(text).toContain('Trí lực');
    expect(text).toContain('Tinh thần lực');
    expect(text).toContain('Phản xạ thần kinh');
    expect(text).toContain('Sức mạnh cơ bắp');
    expect(text).toContain('Tế bào hoạt lực');
    expect(text).toContain('Miễn dịch lực');
  });
});
