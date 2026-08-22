import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter, Router, RouterLink } from '@angular/router';
import { BackButtonComponent } from './back-button.component';

describe('BackButtonComponent', () => {
  let router: Router;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BackButtonComponent],
      providers: [provideRouter([])],
    }).compileComponents();

    router = TestBed.inject(Router);
  });

  it("Renders with default props (to='/', label='Quay lại')", () => {
    const fixture = TestBed.createComponent(BackButtonComponent);
    fixture.detectChanges();

    const anchor: HTMLAnchorElement = fixture.nativeElement.querySelector('a');
    const routerLink = fixture.debugElement.query(By.directive(RouterLink)).injector.get(RouterLink);

    expect(anchor.textContent).toContain('Quay lại');
    expect(router.serializeUrl(routerLink.urlTree!)).toBe('/');
  });

  it('Renders with custom to and label inputs', () => {
    const fixture = TestBed.createComponent(BackButtonComponent);
    fixture.componentRef.setInput('to', '/settings');
    fixture.componentRef.setInput('label', 'Về cài đặt');
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Về cài đặt');
  });

  it('The anchor has routerLink pointing to to input', () => {
    const fixture = TestBed.createComponent(BackButtonComponent);
    fixture.componentRef.setInput('to', '/general-info');
    fixture.detectChanges();

    const routerLink = fixture.debugElement.query(By.directive(RouterLink)).injector.get(RouterLink);
    expect(router.serializeUrl(routerLink.urlTree!)).toBe('/general-info');
  });

  it('Displays the label text', () => {
    const fixture = TestBed.createComponent(BackButtonComponent);
    fixture.componentRef.setInput('label', 'Về trang chủ');
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('span:last-child')?.textContent).toContain('Về trang chủ');
  });
});
