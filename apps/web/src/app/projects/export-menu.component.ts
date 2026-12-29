import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  inject,
  input,
  signal,
} from '@angular/core';
import { EXPORT_OPTIONS, ProjectExportService, type ExportKind } from './project-export.service';

@Component({
  selector: 'app-export-menu',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      type="button"
      class="btn2"
      aria-haspopup="true"
      [attr.aria-expanded]="open()"
      aria-controls="export-menu"
      (click)="open.set(!open())"
    >
      Export
    </button>
    @if (open()) {
      <div class="menu" id="export-menu" role="group" aria-label="Export">
        @for (option of options; track option.kind) {
          <button type="button" class="item" (click)="run(option.kind)">
            <span class="label">{{ option.label }}</span>
            <span class="sub num">{{ option.extension }}</span>
          </button>
        }
      </div>
    }
  `,
  styles: [
    `
      :host {
        position: relative;
        display: inline-flex;
      }

      .menu {
        position: absolute;
        top: calc(100% + 6px);
        right: 0;
        z-index: 20;
        min-width: 240px;
        padding: 6px;
        display: flex;
        flex-direction: column;
        background: var(--surface);
        border: 1px solid var(--rule);
        border-radius: 12px;
        box-shadow: var(--shadow-pop);
      }

      .item {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 12px;
        padding: 10px 12px;
        border: 0;
        border-radius: 8px;
        background: none;
        font: 500 14px/1.2 var(--font-text);
        color: var(--ink);
        text-align: left;
        cursor: pointer;

        &:hover {
          background: var(--subtle);
        }
      }
    `,
  ],
})
export class ExportMenuComponent {
  private readonly exports = inject(ProjectExportService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly projectId = input.required<string>();
  readonly open = signal(false);
  readonly options = EXPORT_OPTIONS;

  run(kind: ExportKind): void {
    this.open.set(false);
    void this.exports.download(this.projectId(), kind);
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (this.open() && !this.host.nativeElement.contains(event.target as Node)) {
      this.open.set(false);
    }
  }

  @HostListener('keydown.escape')
  onEscape(): void {
    if (this.open()) {
      this.open.set(false);
      this.host.nativeElement.querySelector<HTMLElement>('.btn2')?.focus();
    }
  }
}
