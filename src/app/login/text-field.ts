import { Component, computed, input, model, signal } from '@angular/core';

@Component({
  selector: 'app-text-field',
  host: { class: 'block' },
  styles: `
    label {
      display: block;
      font-size: 0.875rem;
      font-weight: 600;
    }

    .row {
      display: flex;
      align-items: center;
      border-bottom: 2px solid var(--tinta);
      transition: box-shadow 160ms;
    }

    .row:has(input:focus) {
      border-color: var(--color-coral);
      box-shadow: 0 2px 0 var(--color-coral);
    }

    .row:has([aria-invalid='true']) {
      border-color: var(--alerta);
    }

    input {
      width: 100%;
      min-width: 0;
      height: 44px;
      background: transparent;
      font-size: 1.0625rem;
      outline: none;
    }

    input::placeholder {
      color: color-mix(in srgb, var(--tinta) 66%, transparent);
    }

    .error {
      margin-top: 6px;
      color: var(--alerta);
      font-size: 0.875rem;
      font-weight: 600;
    }
  `,
  template: `
    <label [attr.for]="fieldId()">{{ label() }}</label>
    <div class="row">
      <input
        #field
        [id]="fieldId()"
        [name]="fieldId()"
        [type]="shownType()"
        [attr.autocomplete]="autocomplete()"
        [attr.maxlength]="maxlength()"
        [placeholder]="placeholder()"
        [readonly]="locked()"
        [attr.autocapitalize]="type() === 'text' ? null : 'none'"
        [attr.spellcheck]="type() === 'text' ? null : 'false'"
        [attr.aria-invalid]="!!error()"
        [attr.aria-describedby]="error() ? fieldId() + '-error' : null"
        [value]="value()"
        (input)="value.set(field.value)"
      />
      @if (type() === 'password') {
        <button
          class="icon-button size-10"
          type="button"
          [attr.aria-label]="visible() ? 'Esconder senha' : 'Mostrar senha'"
          [title]="visible() ? 'Esconder senha' : 'Mostrar senha'"
          (click)="visible.set(!visible())"
        >
          <svg viewBox="0 0 20 20" class="icon" aria-hidden="true">
            <path d="M2 10s3-5.2 8-5.2S18 10 18 10s-3 5.2-8 5.2S2 10 2 10Z" />
            <circle cx="10" cy="10" r="2.3" />
            @if (!visible()) {
              <path d="m3.5 3.5 13 13" />
            }
          </svg>
        </button>
      }
    </div>
    @if (error()) {
      <p class="error" [id]="fieldId() + '-error'">{{ error() }}</p>
    }
  `,
})
export class TextField {
  readonly fieldId = input.required<string>();
  readonly label = input.required<string>();
  readonly type = input<'text' | 'email' | 'password'>('text');
  readonly autocomplete = input<string>('off');
  readonly placeholder = input('');
  readonly maxlength = input<number>();
  readonly error = input<string>();
  readonly locked = input(false);
  readonly value = model('');
  protected readonly visible = signal(false);
  protected readonly shownType = computed(() =>
    this.type() === 'password' && this.visible() ? 'text' : this.type(),
  );
}
