import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  effect,
  input,
  viewChild,
} from '@angular/core';

export interface LogLine {
  id: number;
  text: string;
}

/** Registro de combate. El contenedor es aria-live para que los lectores de pantalla anuncien cada acción. */
@Component({
  selector: 'app-battle-log',
  templateUrl: './battle-log.html',
  styleUrl: './battle-log.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BattleLog {
  readonly lines = input<readonly LogLine[]>([]);

  private readonly list = viewChild.required<ElementRef<HTMLOListElement>>('list');

  constructor() {
    effect(() => {
      this.lines();
      const element = this.list().nativeElement;
      element.scrollTop = element.scrollHeight;
    });
  }
}
