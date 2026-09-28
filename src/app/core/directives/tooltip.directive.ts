import { Directive, ElementRef, Input, HostListener, Renderer2, OnDestroy, inject } from '@angular/core';

@Directive({
  selector: '[appTooltip],[tooltip]',
  standalone: true
})
export class TooltipDirective implements OnDestroy {
  private el = inject(ElementRef);
  private renderer = inject(Renderer2);

  @Input('appTooltip') tooltipText = '';
  @Input('tooltip') set tooltipAlias(val: string) {
    if (val) {
      this.tooltipText = val;
    }
  }

  private tooltipEl: HTMLElement | null = null;
  private originalTitle: string | null = null;

  @HostListener('mouseenter')
  @HostListener('focusin')
  onMouseEnter() {
    this.show();
  }

  @HostListener('mouseleave')
  @HostListener('focusout')
  onMouseLeave() {
    this.hide();
  }

  private show() {
    // Determine the text to display
    let text = this.tooltipText;
    
    // Suppress native browser title tooltips to avoid conflicts
    const hostNative = this.el.nativeElement;
    if (hostNative.hasAttribute('title')) {
      this.originalTitle = hostNative.getAttribute('title');
      if (!text && this.originalTitle) {
        text = this.originalTitle;
      }
      this.renderer.removeAttribute(hostNative, 'title');
    }

    if (!text && hostNative.hasAttribute('aria-label')) {
      text = hostNative.getAttribute('aria-label') || '';
    }

    // Skip if there's no tooltip content
    if (!text || this.tooltipEl) return;

    // Create custom tooltip element
    this.tooltipEl = this.renderer.createElement('div');
    if (!this.tooltipEl) return;

    this.tooltipEl.textContent = text;
    this.renderer.setAttribute(this.tooltipEl, 'role', 'tooltip');

    // Add style classes corresponding to the Infinite Terror sci-fi UI theme
    const classes = [
      'tooltip-content',
      'fixed', 'z-[9999]', 'px-2.5', 'py-1.5', 'text-[11px]', 'font-mono', 'text-[#34d399]',
      'bg-black/95', 'border', 'border-emerald-500/30', 'rounded-lg', 'shadow-[0_0_15px_rgba(16,185,129,0.15)]',
      'pointer-events-none', 'transition-opacity', 'duration-150', 'opacity-0'
    ];
    classes.forEach(cls => this.renderer.addClass(this.tooltipEl, cls));

    // Append to document body
    this.renderer.appendChild(document.body, this.tooltipEl);

    // Dynamic positioning
    const hostRect = hostNative.getBoundingClientRect();
    const tooltipWidth = this.tooltipEl.offsetWidth;
    const tooltipHeight = this.tooltipEl.offsetHeight;

    let left = hostRect.left + (hostRect.width - tooltipWidth) / 2;
    let top = hostRect.top - tooltipHeight - 8;

    // Handle horizontal viewport bounds
    if (left < 8) {
      left = 8;
    } else if (left + tooltipWidth > window.innerWidth - 8) {
      left = window.innerWidth - tooltipWidth - 8;
    }

    // Handle vertical viewport bounds (flip below element if it overflows the top)
    if (top < 8) {
      top = hostRect.bottom + 8;
    }

    this.renderer.setStyle(this.tooltipEl, 'left', `${left}px`);
    this.renderer.setStyle(this.tooltipEl, 'top', `${top}px`);

    // Fade-in animation
    requestAnimationFrame(() => {
      if (this.tooltipEl) {
        this.renderer.removeClass(this.tooltipEl, 'opacity-0');
        this.renderer.addClass(this.tooltipEl, 'opacity-100');
      }
    });
  }

  private hide() {
    // Restore the title attribute if we suppressed it
    const hostNative = this.el.nativeElement;
    if (this.originalTitle !== null) {
      this.renderer.setAttribute(hostNative, 'title', this.originalTitle);
      this.originalTitle = null;
    }

    if (!this.tooltipEl) return;

    const elToRemove = this.tooltipEl;
    this.tooltipEl = null;

    this.renderer.removeClass(elToRemove, 'opacity-100');
    this.renderer.addClass(elToRemove, 'opacity-0');

    // Graceful fadeout transition cleanup
    setTimeout(() => {
      if (elToRemove.parentNode) {
        this.renderer.removeChild(document.body, elToRemove);
      }
    }, 150);
  }

  ngOnDestroy() {
    // Always clean up to prevent memory or DOM leaks
    const hostNative = this.el.nativeElement;
    if (this.originalTitle !== null && hostNative) {
      this.renderer.setAttribute(hostNative, 'title', this.originalTitle);
    }
    if (this.tooltipEl && this.tooltipEl.parentNode) {
      this.renderer.removeChild(document.body, this.tooltipEl);
    }
  }
}
