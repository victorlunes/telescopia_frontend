import { Component, ElementRef, input, viewChild } from '@angular/core';

/** The telescope. `searching` makes it sweep the sky, used while something loads. */
@Component({
  selector: 'app-mascot',
  host: {
    class: 'block',
    '[class.is-searching]': 'searching()',
    '[class.is-happy]': 'happy()',
    '[class.is-shy]': 'shy()',
  },
  styles: `
    .art {
      position: relative;
      top: -25%;
      left: -25%;
      width: 150%;
      max-width: none;
      height: 150%;
      overflow: visible;
    }

    .tube {
      transform-origin: 100px 112px;
    }

    .sweep,
    .body {
      transform-origin: 100px 112px;
    }

    :host(.is-searching) .sweep {
      animation: sweep 1.5s ease-in-out infinite alternate;
    }

    :host(.is-happy) .body {
      transform-origin: 100px 206px;
      animation: hop 620ms cubic-bezier(0.3, 0.7, 0.3, 1);
    }

    .eyes {
      transform-origin: 100px 42px;
      animation: blink 5.5s infinite;
    }

    :host-context(.is-covered) .eyes {
      animation-play-state: paused;
    }

    :host(.is-shy) .eyes {
      animation: none;
      transform: scaleY(0.14);
    }

    @keyframes sweep {
      from {
        transform: rotate(-26deg);
      }
      to {
        transform: rotate(26deg);
      }
    }

    @keyframes hop {
      25% {
        transform: scale(1.06, 0.9);
      }
      55% {
        transform: translateY(-20px) scale(0.97, 1.04);
      }
      85% {
        transform: scale(1.03, 0.96);
      }
    }

    @keyframes blink {
      0%,
      95%,
      100% {
        transform: scaleY(1);
      }
      97.5% {
        transform: scaleY(0.1);
      }
    }
  `,
  template: `
    <svg class="art" viewBox="-50 -50 300 300" aria-hidden="true">
      <g
        class="body"
        stroke="var(--traco)"
        stroke-width="5"
        stroke-linejoin="round"
        stroke-linecap="round"
      >
        <path d="M100 122 58 206M100 122l42 84M100 122v84" stroke-width="9" fill="none" />
        <g #tube class="tube">
          <g class="sweep">
            <path d="M88 150h24v20H88z" fill="#3560ae" />
            <path d="M82 162h36v12H82z" fill="#12204f" />
            <path d="M78 74h44v78H78z" fill="#f27a57" />
            <path d="M70 12h60v66H70z" fill="#faf2e3" />
            <path d="M64 4h72v16H64z" fill="#f27a57" />
            <path d="M73 4c6-9 48-9 54 0z" fill="#a9c1e8" />
            <path d="M78 132h44" />
            <g class="eyes" fill="#12204f" stroke="none">
              <circle cx="88" cy="42" r="4.5" />
              <circle cx="112" cy="42" r="4.5" />
            </g>
            <path d="M93 53c4 5 10 5 14 0" fill="none" stroke-width="4" />
          </g>
        </g>
        <circle cx="100" cy="116" r="11" fill="#12204f" />
        <circle cx="100" cy="116" r="3" fill="#faf2e3" stroke="none" />
      </g>
    </svg>
  `,
})
export class Mascot {
  readonly searching = input(false);
  readonly happy = input(false);
  readonly shy = input(false);
  private readonly tube = viewChild.required<ElementRef<SVGGElement>>('tube');

  aim(degrees: number): void {
    this.tube().nativeElement.style.transform = `rotate(${degrees.toFixed(2)}deg)`;
  }
}
